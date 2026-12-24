import { isTransitionBeforeSwapEvent } from "astro:transitions/client";
import { ramp, type WaveExtension } from "./waveCat";

// One reversible timeline keeps the navigation clear of the moving logo,
// even when the reader scrolls back up halfway through the transition.
export function setupMasthead(
  logo: HTMLElement,
  reducedMotion: MediaQueryList,
  signal: AbortSignal,
  setWave: (extension?: WaveExtension) => void,
) {
  const bar = logo.closest<HTMLElement>(".masthead")!;
  const nav = bar.querySelector("nav")!;
  let target = window.scrollY > 24 ? 1 : 0;
  let progress = target;
  let previous = 0;
  let frame = 0;
  let reach = 0;

  function render() {
    const center = ramp(progress, .22, .85);
    const spread = ramp(progress, .4, 1);
    bar.style.setProperty("--links", String(ramp(progress, 0, .46)));
    bar.style.setProperty("--center", String(center));
    bar.style.setProperty("--spread", String(spread));
    const extra = reach * spread;
    setWave(center ? { left: extra, right: extra, centered: center } : undefined);
  }

  function measure() {
    const width = bar.getBoundingClientRect().width;
    const logoWidth = logo.getBoundingClientRect().width;
    if (!logoWidth) return;
    const shift = (width - logoWidth) / 2;
    const navShift = width - nav.offsetLeft - nav.offsetWidth;
    // The 80-unit logo has a 1.5-unit margin beyond each round wave cap.
    reach = shift * 80 / logoWidth + 1.5;
    bar.style.setProperty("--cat-shift", shift + "px");
    bar.style.setProperty("--nav-shift", navShift + "px");
    document.documentElement.style.setProperty("--masthead-height", bar.offsetHeight + "px");
    render();
  }

  function step(now: number) {
    const delta = Math.max(0, now - previous) / 1000;
    previous = now;
    progress = target ? Math.min(1, progress + delta) : Math.max(0, progress - delta);
    render();
    frame = progress === target ? 0 : requestAnimationFrame(step);
  }

  function onScroll() {
    bar.toggleAttribute("data-scrolled", window.scrollY > 0);
    // A small dead zone prevents repeated triggers during overscroll.
    if (window.scrollY > 24) target = 1;
    else if (window.scrollY <= 4) target = 0;
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (progress !== target) {
        progress = target;
        render();
      }
    } else if (!frame && progress !== target) {
      previous = performance.now();
      frame = requestAnimationFrame(step);
    }
  }

  const size = new ResizeObserver(measure);
  size.observe(bar);
  size.observe(logo);
  size.observe(nav, { box: "border-box" });
  // The persistent nav keeps its own DOM, so copy the incoming page's
  // active link, including the Blog link on individual posts.
  document.addEventListener("astro:before-swap", event => {
    if (!isTransitionBeforeSwapEvent(event)) return;
    const current = event.newDocument.querySelector('.masthead nav a[aria-current="page"]');
    for (const link of nav.querySelectorAll("a")) {
      if (current && link.getAttribute("href") === current.getAttribute("href")) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }, { signal });
  document.addEventListener("astro:after-swap", () => {
    if (!bar.isConnected) return;
    // Astro has restored the destination scroll position and replaced the
    // root styles. Remeasure, then reverse from the current frame if needed.
    measure();
    onScroll();
  }, { signal });
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  reducedMotion.addEventListener("change", onScroll, { signal });
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    size.disconnect();
  });
}
