import { isColor, luminance } from "./palettes.ts";

// Width of the frame and mat together, relative to the photograph's height.
export const frameDesigns = {
  black: { name:"Black", mat:.25, description:"Matte black with a white mat" },
  oak:   { name:"Oak", mat:.25, description:"Natural oak with a white mat" },
  float: { name:"Float", mat:.03, description:"Floating print with a narrow oak rim" },
  salon: { name:"Salon", mat:.275, description:"Black frame with assorted colored mats" },
  slim:  { name:"Slim", mat:.025, description:"Slim black frame without a mat" },
} as const;
export const wallColors = {
  Chalk:"#e6e5e3", Sand:"#d3c6af", Mist:"#a0b0af", Pine:"#284743",
  Claret:"#67333b", "Deep blue":"#07416a", Graphite:"#272830",
};
export const lighting = { soft:"Soft", warm:"Warm", spot:"Spotlight" };

type GalleryStyle = {
  frame:keyof typeof frameDesigns;
  framed:boolean;
  wall:string;
  light:keyof typeof lighting;
  lit:boolean;
};
const initial:GalleryStyle = {frame:"black", framed:true, wall:wallColors.Graphite, light:"spot", lit:true};
const key = "sushiOS.gallery.v2";

export function readGalleryStyle(raw:string|null, legacy=false):GalleryStyle {
  try {
    const value = raw && JSON.parse(raw);
    if (value && typeof value.frame==="string" && Object.hasOwn(frameDesigns,value.frame)
        && typeof value.light==="string" && Object.hasOwn(lighting,value.light)
        && typeof value.framed==="boolean" && typeof value.lit==="boolean" && isColor(value.wall)) {
      // Only replace the old preset. Chalk with Soft can still be chosen and saved.
      if (legacy && value.frame==="black" && value.framed && value.wall===wallColors.Chalk &&
          value.light==="soft" && value.lit) return {...initial};
      return value;
    }
  } catch { /* A malformed preference should never prevent the gallery from opening. */ }
  return {...initial};
}

export function galleryStyle(content:HTMLElement, resize:()=>void, onOpen:()=>void) {
  const find = <T extends HTMLElement=HTMLElement>(selector:string)=>content.querySelector<T>(selector)!;
  const menu = find(".style-panel");
  const wall = find(".photo-wall");
  const trigger = find('[data-tool="style"]');
  const frame = find('[data-tool="frame"]');
  const light = find('[data-tool="light"]');
  const radios = menu.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const custom = find<HTMLInputElement>('input[type="color"]');
  const wallName = find(".wall-name");
  let style = {...initial};
  try {
    const saved = localStorage.getItem(key);
    style = readGalleryStyle(saved ?? localStorage.getItem("sushiOS.gallery.v1"), saved===null);
  } catch { /* Storage is optional. */ }

  function render() {
    content.dataset.frame = style.frame;
    content.dataset.light = style.lit ? style.light : "off";
    wall.classList.toggle("unframed",!style.framed);
    content.classList.toggle("dark-wall",!style.lit || luminance(style.wall)<.19);
    content.style.setProperty("--wall-color",style.wall);
    content.style.setProperty("--mat-ratio",String(frameDesigns[style.frame].mat));
    frame.setAttribute("aria-pressed",String(style.framed));
    light.setAttribute("aria-checked",String(style.lit));
    const values = {
      frame:style.frame,
      light:style.lit ? style.light : "off",
      wall:style.wall,
    };
    for (const input of radios) input.checked = input.value===values[input.name as keyof typeof values];
    const color = Object.entries(wallColors).find(([,hex])=>hex===style.wall);
    wallName.textContent = color?.[0] ?? style.wall.toUpperCase();
    custom.classList.toggle("selected",!color);
    if (custom.value!==style.wall) custom.value = style.wall;
  }

  function update(patch:Partial<GalleryStyle>) {
    const next = {...style,...patch};
    const changedSize = next.frame!==style.frame || next.framed!==style.framed;
    style = next;
    render();
    if (changedSize) resize();
    try { localStorage.setItem(key,JSON.stringify(style)); } catch { /* Keep the live selection. */ }
  }
  function toggle(open:boolean) {
    const returnFocus = menu.contains(document.activeElement);
    // The wall gives the editor its own grid track so the print stays in view.
    if (open) (wall.hidden ? content : wall).append(menu);
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded",String(open));
    if (open) {
      onOpen();
      menu.scrollTop = 0;
      find('input[name="frame"]:checked').focus({preventScroll:true});
    } else if (returnFocus) {
      trigger.focus({preventScroll:true});
    }
  }
  trigger.onclick = ()=>toggle(menu.hidden);
  find('[data-tool="close-style"]').onclick = ()=>toggle(false);
  find('[data-tool="reset-style"]').onclick = ()=>update(initial);
  frame.onclick = ()=>update({framed:!style.framed});
  light.onclick = ()=>update({lit:!style.lit});
  menu.oninput = event=>{
    const {name,value} = event.target as HTMLInputElement;
    if (name==="frame") {
      update({frame:value as GalleryStyle["frame"],framed:wall.hidden ? style.framed : true});
    } else if (name==="light") {
      update(value==="off" ? {lit:false} : {lit:true, light:value as GalleryStyle["light"]});
    } else if (name==="wall") update({wall:value,lit:true});
  };
  // Dismiss without also stepping back a level when the empty wall is clicked.
  content.addEventListener("click",event=>{
    const target = event.target as Element;
    if (menu.hidden || target.closest(".style-panel, .display-tools")) return;
    toggle(false);
    if (!target.closest("button")) event.stopPropagation();
  },true);
  render();
  return {
    get mat() { return frameDesigns[style.frame].mat; },
    get framed() { return style.framed; },
    get open() { return !menu.hidden; },
    toggle,
  };
}
