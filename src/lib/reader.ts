import { navigate, supportsViewTransitions } from "astro:transitions/client";

type Glyph = { node: Text; offset: number; char: string; x: number; y: number; line: number; block: Element };
type Mode = "v" | "V" | "";
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

// Work with rendered text in document order. Never wrap, modify or replace page content.
function measure(main: HTMLElement) {
  const glyphs: Glyph[] = [];
  const starts: number[] = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let item = walker.nextNode(); item; item = walker.nextNode()) {
    const node = item as Text;
    const element = node.parentElement!;
    // Closed details can still report rectangles for their unpainted contents.
    const closed = element.closest("details:not([open])");
    if (closed && !closed.querySelector(":scope > summary")?.contains(node)) continue;
    if (element.closest('script,style,svg,dialog,[hidden],[aria-hidden=true],[role=tooltip],textarea,button,select,[contenteditable]')) continue;
    range.selectNodeContents(node);
    if (!range.getClientRects().length || getComputedStyle(element).visibility !== "visible") continue;
    const block = element.closest("h1,h2,h3,h4,h5,h6,p,li,summary,pre,td,blockquote,section,div") ?? element;
    let offset = 0;
    for (const char of node.data) {
      const start = offset;
      offset += char.length;
      range.setStart(node, start);
      range.setEnd(node, offset);
      const rect = range.getClientRects()[0];
      if (!rect?.width || !rect.height || char === "\n") continue;
      const prev = glyphs[glyphs.length - 1];
      const y = rect.y + scrollY + rect.height / 2;
      if (!prev || Math.abs(y - prev.y) > rect.height * .68) starts.push(glyphs.length);
      glyphs.push({ node, offset: start, char, x: rect.x, y, line: starts.length - 1, block });
    }
  }
  return { glyphs, starts };
}

export function initReader(bar: HTMLFormElement) {
  const main = document.getElementById("main")!;
  const cursor = document.getElementById("vim-cursor")!;
  const input = bar.querySelector("input")!;
  const help = bar.querySelector<HTMLElement>(".vim-help")!;
  const note = bar.querySelector("output")!;
  const mode = bar.querySelector("strong")!;
  const position = bar.querySelector<HTMLElement>(".vim-position")!;
  const controller = new AbortController();
  const { signal } = controller;
  let glyphs: Glyph[] = [], starts: number[] = [];
  let at = 0, anchor = 0, column: number | undefined;
  let visual: Mode = "";
  let previous: [number, number, Mode] | undefined;
  let prefix = "", count = "", yank = 0, notice = 0;
  let findKey = "", findChar = "", query = "", direction = 1;
  let focus: HTMLElement | null = null;
  const marks = new Map<string, number>();
  const first = (line: number) => starts[clamp(line, starts.length - 1)];
  const last = (line: number) => (starts[line + 1] ?? glyphs.length) - 1;
  const top = () => (document.querySelector(".masthead")?.getBoundingClientRect().bottom ?? 0) + 8;
  const bottom = () => innerHeight - (bar.hidden ? 0 : bar.offsetHeight) - 12;
  const rowAt = (y: number) => {
    const line = starts.findIndex(i => glyphs[i].y >= y + scrollY);
    return line === -1 ? starts.length - 1 : line;
  };
  function resetKeys() { prefix = count = ""; yank = 0; }
  function status() {
    if (bar.hidden) return;
    mode.textContent = !input.hidden && input.value ? "COMMAND" : visual === "V" ? "V-LINE" : visual ? "VISUAL" : "NORMAL";
    position.textContent = (glyphs.length && !cursor.hidden ? (glyphs[at].line + 1) + "," + (at - first(glyphs[at].line) + 1) : "") +
      " " + (yank ? "y" : "") + count + prefix;
  }
  function message(value: string) {
    clearTimeout(notice);
    note.textContent = value;
    bar.hidden = false;
    status();
    notice = window.setTimeout(() => {
      note.textContent = "";
      if (input.hidden && !visual && help.hidden) bar.hidden = true;
    }, 1800);
  }
  function hideBar() {
    clearTimeout(notice);
    bar.hidden = input.hidden = help.hidden = true;
    note.textContent = "";
    if (focus?.isConnected && bar.contains(document.activeElement)) focus.focus({preventScroll:true});
    focus = null;
    resetKeys();
  }
  function stopVisual() {
    if (visual) {
      previous = [anchor, at, visual];
      visual = "";
      window.getSelection()?.removeAllRanges();
    }
  }
  function clear() {
    stopVisual();
    cursor.hidden = true;
    column = undefined;
    hideBar();
  }
  function invalidate() {
    clear();
    glyphs = [];
    starts = [];
    marks.clear();
    previous = undefined;
  }
  function ensure() {
    if (!glyphs.length) ({ glyphs, starts } = measure(main));
    if (!glyphs.length) return false;
    if (cursor.hidden || (!visual && (glyphs[at].y < scrollY + top() || glyphs[at].y > scrollY + bottom()))) {
      at = first(rowAt(top()));
      column = undefined;
    }
    return true;
  }
  function highlight(a: number, b: number, lines: boolean) {
    const lo = Math.min(a,b), hi = Math.max(a,b);
    const start = glyphs[lines ? first(glyphs[lo].line) : lo];
    const end = glyphs[lines ? last(glyphs[hi].line) : hi];
    const selection = window.getSelection()!;
    selection.setBaseAndExtent(start.node, start.offset, end.node, end.offset + end.char.length);
    return selection;
  }
  function locate() {
    const g = glyphs[at];
    const range = document.createRange();
    range.setStart(g.node, g.offset);
    range.setEnd(g.node, g.offset + g.char.length);
    const rect = range.getBoundingClientRect();
    Object.assign(cursor.style, {left: rect.left + "px", top: rect.top + "px",
      width: Math.max(3,rect.width) + "px", height: rect.height + "px"});
  }
  function show(align = "") {
    if (visual) {
      bar.hidden = false;
      highlight(anchor, at, visual === "V");
    }
    cursor.hidden = false;
    status();
    const y = glyphs[at].y - scrollY, lo = top() + 18, hi = bottom() - 14;
    const target = align === "z" ? (lo+hi)/2 : align === "t" ? lo : align === "b" ? hi : Math.min(hi,Math.max(lo,y));
    if (Math.abs(target-y) > 1) window.scrollBy(0, y-target);
    locate();
  }
  async function copy(a: number, b: number, lines = false) {
    const selection = highlight(a, b, lines);
    const value = selection.toString();
    const saved = visual;
    if (saved) previous = [anchor, at, saved];
    visual = "";
    at = Math.min(a,b);
    resetKeys();
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else if (!document.execCommand("copy")) throw new Error("Copy unavailable");
      if (signal.aborted || selection.toString() !== value) return;
      selection.removeAllRanges();
      message("Copied " + value.length + " characters");
    } catch {
      if (signal.aborted) return;
      message("Text selected. Press Ctrl+C or ⌘C to copy.");
    }
    if (glyphs.length) show();
  }
  function search(dir: number, times = 1) {
    if (!query || !ensure()) return;
    const text = glyphs.map((g,i) => i && g.block !== glyphs[i-1].block ? "\n"+g.char : g.char);
    const positions: number[] = [];
    let source = "";
    text.forEach((part,i) => {
      source += part.toLowerCase();
      while (positions.length < source.length) positions.push(i);
    });
    const matches: number[] = [];
    const needle = query.toLowerCase();
    for (let j = source.indexOf(needle); j >= 0; j = source.indexOf(needle, j+needle.length)) matches.push(positions[j]);
    if (!matches.length) return message("Pattern not found: " + query);
    if (dir < 0) matches.reverse();
    const next = matches.findIndex(i => (i - at)*dir > 0);
    at = matches[(Math.max(0,next)+times-1) % matches.length];
    column = undefined;
    show("z");
  }
  const kind = (i: number, big = false) => {
    const c = glyphs[i]?.char;
    return !c || /\s/.test(c) ? 0 : big || /[\p{L}\p{N}_]/u.test(c) ? 1 : 2;
  };
  function wordEdge(i: number, step: number, big: boolean) {
    while (glyphs[i+step] && glyphs[i].line === glyphs[i+step].line && kind(i,big) === kind(i+step,big)) i += step;
    return i;
  }
  function object(key: string, around: boolean) {
    const big = key === "W";
    let low = wordEdge(at,-1,big), high = wordEdge(at,1,big);
    if (around) {
      while (high < last(glyphs[at].line) && !kind(high+1)) high++;
    }
    if (yank) return copy(low,high);
    anchor = low;
    at = high;
    show();
  }

  function move(key: string, n: number, numbered: boolean) {
    const g = glyphs[at], line = g.line, end = glyphs.length - 1;
    const down = "j+G}".includes(key);
    if (key !== "j" && key !== "k") column = undefined;
    switch (key) {
      case "h": return Math.max(first(line),at-n);
      case "l": return Math.min(last(line),at+n);
      case "j": case "k": {
        column ??= g.x;
        const dest = clamp(line + (down ? n : -n),starts.length-1);
        let i = first(dest);
        while (i < last(dest) && Math.abs(glyphs[i+1].x-column) < Math.abs(glyphs[i].x-column)) i++;
        return i;
      }
      case "+": case "-": return first(line + (down ? n : -n));
      case "0": case "g0": return first(line);
      case "^": case "g^": case "_": {
        let i = first(line+n-1);
        while (i < last(glyphs[i].line) && !kind(i)) i++;
        return i;
      }
      case "$": case "g_": return last(Math.min(starts.length-1,line+n-1));
      case "gg": case "G": return first(numbered ? n-1 : down ? starts.length-1 : 0);
      case "H": return first(rowAt(top())+n-1);
      case "M": return first(rowAt((top()+bottom())/2));
      case "L": return first(rowAt(bottom())-n+(glyphs[end].y <= scrollY+bottom() ? 1 : 0));
      case "w": case "W": case "b": case "B": case "e": case "E": case "ge": case "gE": {
        const big = key === key.toUpperCase() || key === "gE";
        const backwards = key.startsWith("g") || /b/i.test(key);
        const step = backwards ? -1 : 1;
        let i = at;
        for (let k=0; k<n; k++) {
          const skip = /w/i.test(key) || key.startsWith("g");
          if (skip) i = wordEdge(i,step,big);
          i = clamp(i+step,end);
          while (!kind(i) && glyphs[i+step]) i+=step;
          if (!skip) i = wordEdge(i,step,big);
        }
        return i;
      }
      case "{": case "}": case "(": case ")": {
        const step = key === "{" || key === "(" ? -1 : 1;
        for (let i=at+step; i>=0 && i<=end; i+=step) {
          const boundary = !i || glyphs[i].block !== glyphs[i-1].block;
          if ((boundary || ("()".includes(key) && kind(i) && !kind(i-1) && /[.?!]/.test(glyphs[i-2]?.char))) && --n === 0) return i;
        }
        return step > 0 ? end : 0;
      }
      case "%": {
        if (numbered) return first(Math.ceil(starts.length*Math.min(100,n)/100)-1);
        const pairs = "()[]{}";
        let i = at;
        while (i <= last(line) && !pairs.includes(glyphs[i].char)) i++;
        if (i > last(line)) return at;
        const bracket = pairs.indexOf(glyphs[i].char), step = bracket%2 ? -1 : 1;
        let depth = 0;
        for (;glyphs[i]; i+=step) {
          if (glyphs[i].char === pairs[bracket]) depth++;
          if (glyphs[i].char === pairs[bracket+step] && --depth === 0) return i;
        }
        return at;
      }
      case ";": case ",": {
        if (!findKey) return at;
        const step = (findKey === findKey.toUpperCase() ? -1 : 1) * (key === ";" ? 1 : -1);
        const until = /t/i.test(findKey);
        for (let i=at+step; glyphs[i]?.line === line; i+=step) {
          if (glyphs[i].char === findChar && --n === 0) return until ? i-step : i;
        }
        return at;
      }
    }
  }

  function command(key: string) {
    focus = document.activeElement as HTMLElement;
    bar.hidden = input.hidden = false;
    help.hidden = true;
    note.textContent = "";
    input.value = key;
    input.focus({preventScroll:true});
    resetKeys();
    status();
  }
  async function quit() {
    if (supportsViewTransitions) document.documentElement.setAttribute("data-minimize", "");
    else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const page = document.querySelector<HTMLElement>(".site-frame")!;
      const transformOrigin = "50% " + (scrollY + innerHeight / 2) + "px";
      await page.animate([
        {transformOrigin, transform:"none"}, {transformOrigin, transform:"translate(35vw,-40vh) scale(.05)", opacity:0}
      ], {duration:420, easing:"ease-in", fill:"forwards"}).finished;
    }
    await navigate("/terminal/", {state:{fromProfile:true}});
  }
  const pages = new Map([["home","/"], ["research","/projects/"], ["blog","/blog/"], ["cv","/cv/"]]);
  bar.onsubmit = event => {
    event.preventDefault();
    const line = input.value.trim();
    hideBar();
    if (!line) return;
    if (/^[/?]/.test(line)) {
      direction = line[0] === "/" ? 1 : -1;
      query = line.slice(1) || query;
      return search(direction);
    }
    const cmd = line.replace(/^:\s*/, "").toLowerCase();
    if (/^\d+$/.test(cmd) && ensure()) { at = first(Number(cmd)-1); show(); return; }
    if (cmd === "help" || cmd === "h") { bar.hidden = help.hidden = false; status(); return; }
    if (["q","q!","quit","quit!","wq","wq!"].includes(cmd)) { clear(); void quit(); return; }
    const path = pages.get(cmd);
    if (path) { clear(); void navigate(path); return; }
    message("Read-only viewer. Try :help");
  };
  bar.querySelector("button")!.onclick = clear;
  input.oninput = status;
  function keydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey ||
        document.querySelector("dialog[open],:fullscreen")) return;
    const target = e.target as HTMLElement;
    if (target === input) {
      if (e.key === "Escape" || (e.key === "Backspace" && !input.value)) {
        e.preventDefault();
        hideBar();
        if (visual) show();
        return;
      }
      if (input.value || !/^[hjklgGvV]$/.test(e.key)) return;
      input.hidden = true;
      input.blur();
    }
    if (target!==input && (target.isContentEditable || target.closest("textarea,input,select,[role=textbox],[contenteditable]"))) return;
    let key = e.key;
    if (key === "Tab") { clear(); return; }
    if (e.ctrlKey) {
      if (!["u","d","f","b","e","y"].includes(key) || e.shiftKey || !ensure()) return;
      e.preventDefault();
      const lines = key === "e" || key === "y";
      const step = "uby".includes(key) ? -1 : 1;
      const delta = ((lines ? 28 : (bottom()-top()) * ("ud".includes(key) ? .5 : .95)) * step) * (Number(count)||1);
      const y = glyphs[at].y-scrollY;
      window.scrollBy(0,delta);
      if (!lines || y-delta < top() || y-delta > bottom()) at = first(rowAt(y));
      resetKeys();
      return show();
    }
    if (key === "Escape") {
      e.preventDefault();
      if (e.repeat) return;
      if (visual || !bar.hidden || prefix || yank) { stopVisual(); hideBar(); return; }
      return command("");
    }
    if (key.length !== 1 && key !== "Enter") {
      if (cursor.hidden || !key.startsWith("Arrow")) return;
      key = ({ArrowUp:"k",ArrowDown:"j",ArrowLeft:"h",ArrowRight:"l"} as Record<string,string>)[key];
    }
    if (key === "Enter" && (cursor.hidden || target.closest("a,button,summary"))) return;
    if (prefix === "" && !yank && (key === ":" || key === "/" || key === "?")) {
      e.preventDefault();
      command(key);
      return;
    }
    if (!bar.hidden && !visual && (key === "q" || key === "w" && cursor.hidden)) {
      e.preventDefault();
      return command(key);
    }
    if (!prefix && !/^[0-9hjklebwEBWgG^$_HML%{}()zvVyYtTfFm'o*#nN;,+-]$/.test(key) &&
        !((visual || yank) && (key === "a" || key === "i")) && key !== "Enter") {
      resetKeys();
      return;
    }
    if (!ensure()) return;
    e.preventDefault();
    note.textContent = "";
    help.hidden = true;
    if (!prefix && (/^[1-9]$/.test(key) || (count && key === "0"))) {
      count = String(Math.min(9999,Number(count+key)));
      status();
      return;
    }
    const n = Math.min(9999,(Number(count)||1)*(yank||1));
    const pending = prefix;
    prefix = "";
    if (pending === "m") { marks.set(key,at); resetKeys(); return show(); }
    if (pending === "'") {
      at = marks.get(key) ?? at;
      resetKeys();
      return show();
    }
    if (pending === "g" && key === "v" && previous) {
      [anchor,at,visual] = previous;
      resetKeys();
      return show();
    }
    if (pending === "z") { resetKeys(); return show(key); }
    if (pending === "i" || pending === "a") {
      if (key === "w" || key === "W") void object(key,pending === "a");
      resetKeys();
      return;
    }
    if (pending === "g") key = ["j","k","$"].includes(key) ? key : "g"+key;
    else if (pending) { findKey = pending; findChar = key; key = ";"; }
    else if (["g","z","m","'","f","F","t","T"].includes(key) || ((visual || yank) && (key === "a" || key === "i"))) {
      prefix = key;
      return show();
    }
    if (key === "Enter") {
      const link = glyphs[at].node.parentElement?.closest<HTMLElement>("a,summary");
      if (link) { clear(); link.click(); }
      return;
    }
    if (key === "v" || key === "V") {
      if (visual === key) { stopVisual(); hideBar(); }
      else { if (!visual) anchor = at; visual = key; }
    } else if (key === "o" && visual) {
      [anchor,at] = [at,anchor];
    } else if (key === "y" || key === "Y") {
      if (visual) return void copy(anchor,at,visual === "V" || key === "Y");
      if (yank || key === "Y") return void copy(at,first(glyphs[at].line+n-1),true);
      yank = n;
      count = "";
      return show();
    } else if (["*","#","n","N"].includes(key)) {
      if (key === "*" || key === "#") {
        direction = key === "*" ? 1 : -1;
        query = glyphs.slice(wordEdge(at,-1,false),wordEdge(at,1,false)+1).map(g => g.char).join("");
        at = wordEdge(at,-1,false);
      }
      resetKeys();
      return search(key === "N" ? -direction : direction,n);
    } else {
      const dest = move(key,n,!!count || yank > 1);
      if (dest !== undefined) {
        if (yank) {
          const end = /^(w|W|l)$/.test(key) && dest > at ? dest-1 : dest;
          return void copy(at,end,["j","k","G","gg","H","M","L","+","-"].includes(key));
        }
        at = dest;
        if (key === "G" && !count) window.scrollTo(0,document.body.scrollHeight);
        if (key === "gg" && !count) window.scrollTo(0,0);
      }
    }
    resetKeys();
    show();
  }
  document.addEventListener("keydown", keydown, {signal});
  document.addEventListener("pointerdown", e => { if (!bar.contains(e.target as Node)) clear(); }, {signal});
  window.addEventListener("scroll", () => { if (!cursor.hidden) locate(); }, {signal,passive:true});
  let ready = false;
  const observer = new ResizeObserver(() => {
    if (ready) invalidate();
    ready = true;
  });
  main.addEventListener("toggle", invalidate, {capture:true,signal});
  observer.observe(main);
  document.addEventListener("astro:before-swap", () => {
    clear();
    observer.disconnect();
    controller.abort();
  }, {once:true});
}
