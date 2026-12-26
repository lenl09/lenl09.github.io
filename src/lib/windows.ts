import { clamp, minWidth, minHeight, neighbor, resizeTile, tiles, type Box, type Direction } from "./tiling";
import { windowShortcut } from "./windowKeys";

type WindowState = {
  name:string;
  panel:HTMLElement;
  launcher:HTMLButtonElement;
  minimized:boolean;
  used:number;
  dispose?:()=>void;
};

/** The standalone shell keeps its waterfront placement. Every opened window joins the grid. */
export function windows(workspace:HTMLElement, signal:AbortSignal, focus:(keyboard?:boolean)=>void) {
  const one = <T extends HTMLElement = HTMLElement>(selector:string) => document.querySelector<T>(selector)!;
  const guide = one("#window-guide");
  const wake = one("#wake");
  const programs = one("#programs");
  const frame = one<HTMLTemplateElement>("#window-frame");
  const mac = /^(Mac|iPhone|iPad)/.test(navigator.platform);
  const mod = mac ? "Option" : "Alt";
  const shell:WindowState = { name:"terminal", panel:one(".shell-window"), launcher:one<HTMLButtonElement>("#restore-shell"), minimized:false, used:0 };
  const apps = new Map<string,WindowState>();
  const splits = new Map<string,number>();
  let order = [shell], shown:WindowState[] = [];
  let grid:ReturnType<typeof tiles> = [];
  let foreground = shell, clock = 0;
  let zoom:WindowState|undefined;
  let stacked = false, dragging = false;
  let soloBox:Box|undefined, soloMax = false;

  function fit(b:Box):Box {
    const w = workspace.clientWidth, h = workspace.clientHeight;
    const width = clamp(b.width,Math.min(minWidth,w),w), height = clamp(b.height,Math.min(minHeight,h),h);
    return {x:clamp(b.x,0,w-width), y:clamp(b.y,0,h-height), width, height};
  }
  function soloRect():Box {
    if (soloBox) return fit(soloBox);
    const w = workspace.clientWidth, h = workspace.clientHeight;
    const gap = Math.min(w*.03,20);
    const t = clamp((w-660)/220,0,1);
    const mix = (phone:number, desktop:number) => phone+(desktop-phone)*t;
    const compactWidth = Math.min(w-gap*2,600);
    const desktopWidth = Math.min(708,Math.max(505,w*.53));
    const compactHeight = clamp(h*.64,424,460)+clamp((w-500)*.45,0,70);
    const height = Math.min(mix(compactHeight,576),h-gap*2);
    return fit({
      x:mix((w-compactWidth)/2,Math.max(gap,Math.min(w*.09,w*.65-desktopWidth))),
      y:mix(gap,(h-height)*.45), width:mix(compactWidth,desktopWidth), height
    });
  }
  function markActive() {
    for (const win of order) {
      const active = win===foreground && !win.minimized;
      win.launcher.classList.toggle("active",active);
      win.launcher.classList.toggle("inactive",win.panel.hidden);
      win.panel.classList.toggle("active",active);
      win.panel.style.zIndex = active ? "2" : "1";
    }
    if (foreground!==shell && !foreground.minimized) {
      foreground.launcher.scrollIntoView({inline:"nearest",block:"nearest"});
    }
  }
  function place(win:WindowState, index:number, animate:boolean) {
    const panel = win.panel;
    panel.hidden = index<0 || (!!zoom && win!==zoom);
    if (panel.hidden) return;
    const tile = grid[index];
    const maximized = zoom===win;
    const box = maximized ? {x:0,y:0,width:workspace.clientWidth,height:workspace.clientHeight}
      : apps.size ? tile : soloRect();
    panel.classList.toggle("moving",animate);
    panel.classList.toggle("expanded",maximized);
    const button = panel.querySelector<HTMLButtonElement>("[data-action=max]")!;
    const label = maximized ? "Restore size" : "Maximize";
    button.title = label+" ("+mod+"+Enter)";
    button.setAttribute("aria-label",label);
    button.setAttribute("aria-pressed",String(maximized));
    const fixed = !apps.size ? "" : (tile.col===0?"w":"")+(tile.row===0?"n":"")+
      (tile.col===tile.cols-1?"e":"")+(tile.row===tile.rows-1?"s":"");
    for (const handle of panel.querySelectorAll<HTMLElement>("[data-edge]")) {
      handle.hidden = [...handle.dataset.edge!].some(edge=>fixed.includes(edge));
    }
    Object.assign(panel.style,{left:box.x+"px",top:box.y+"px",width:box.width+"px",height:box.height+"px"});
  }
  function layout(animate=false) {
    const visible = order.filter(win=>!win.minimized);
    grid = tiles(workspace.clientWidth,workspace.clientHeight,visible.length,stacked,splits);
    // On small screens, keep the focused program and shell reachable. Parked
    // windows keep their state and automatically return when space grows.
    shown = visible;
    if (visible.length>grid.length) {
      const priority = (win:WindowState) => win===foreground ? Infinity : win===shell ? clock+1 : win.used;
      const keep = new Set([...visible].sort((a,b)=>priority(b)-priority(a)).slice(0,grid.length));
      shown = visible.filter(win=>keep.has(win));
    }
    for (const win of order) place(win,shown.indexOf(win),animate);
    wake.hidden = visible.length!==0;
    markActive();
  }
  function raise(win:WindowState) {
    if (foreground===win) return;
    foreground = win;
    win.used = ++clock;
    markActive();
  }
  function activate(win:WindowState, keyboard=false, reflow=false) {
    if (win.minimized) { win.minimized=false; splits.clear(); reflow=true; }
    if (zoom && zoom!==win) { zoom=undefined; reflow=true; }
    foreground = win;
    win.used = ++clock;
    if (reflow || !shown.includes(win)) layout(true);
    else markActive();
    if (win===shell) focus(keyboard);
    else win.panel.focus({preventScroll:true});
  }
  function reset() {
    order = [shell,...apps.values()];
    for (const win of order) win.minimized=false;
    splits.clear();
    stacked=false;
    zoom=undefined;
    if (!apps.size) soloBox=undefined;
    activate(foreground,true,true);
  }
  function open(name:string, render:(content:HTMLElement)=>void | (()=>void),
                options:{title?:string; icon?:string; maximized?:boolean}={}) {
    const existing = apps.get(name);
    if (existing) return activate(existing);
    if (!apps.size) soloMax = zoom===shell;
    const panel = frame.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const title = panel.querySelector<HTMLElement>(".app-title")!;
    title.textContent = options.title ?? "~/"+name;
    if (options.icon) panel.querySelector(".window-bar use")!.setAttribute("href","#"+options.icon);
    title.id = "app-title-"+name;
    panel.setAttribute("aria-labelledby",title.id);
    const content = panel.querySelector<HTMLElement>(".app-content")!;
    const launcher = document.createElement("button");
    launcher.textContent = name;
    launcher.title = "Show "+name;
    const win:WindowState = {name,panel,launcher,minimized:false,used:0};
    bind(win);
    apps.set(name,win);
    order.push(win);
    programs.append(launcher);
    workspace.append(panel);
    splits.clear();
    stacked=false;
    if (options.maximized) zoom=win;
    activate(win,false,true);
    win.dispose = render(content) || undefined;
  }
  function close(win:WindowState, keyboard=false) {
    if (win===shell) return minimize(win,keyboard);
    order.splice(order.indexOf(win),1);
    apps.delete(win.name);
    win.dispose?.();
    win.panel.remove();
    win.launcher.remove();
    splits.clear();
    zoom = !apps.size && soloMax ? shell : undefined;
    const next = shell.minimized ? recent() ?? shell : shell;
    activate(next,keyboard,true);
  }
  function recent() {
    return order.filter(win=>!win.minimized).sort((a,b)=>b.used-a.used)[0];
  }
  function minimize(win:WindowState, keyboard=false) {
    win.minimized=true;
    zoom=undefined;
    splits.clear();
    const next = recent();
    if (next) activate(next,keyboard,true);
    else { layout(); wake.focus(); }
  }
  function maximize(win:WindowState, keyboard=false) {
    zoom = zoom===win ? undefined : win;
    activate(win,keyboard,true);
  }
  function swap(a:WindowState, b:WindowState) {
    const i=order.indexOf(a), j=order.indexOf(b);
    [order[i],order[j]] = [b,a];
  }
  function cycle(step:number) {
    const next = (order.indexOf(foreground)+step+order.length)%order.length;
    activate(order[next],true);
  }
  function direction(key:Direction, move:boolean) {
    const forward = key==="j" || key==="l";
    if (shown.length<2) return cycle(forward?1:-1);
    if (move && shown.length===2) {
      stacked = key==="j" || key==="k";
      if (shown[forward?1:0]!==foreground) swap(shown[0],shown[1]);
      splits.clear();
      zoom=undefined;
      return activate(foreground,true,true);
    }
    const target = shown[neighbor(grid,shown.indexOf(foreground),key)];
    if (!target) return;
    if (!move) return activate(target,true);
    swap(foreground,target);
    zoom=undefined;
    activate(foreground,true,true);
  }
  function dismissGuide() { if (!guide.hidden) guide.hidden = true; }
  document.addEventListener("pointerdown",dismissGuide,{signal});
  window.addEventListener("blur",dismissGuide,{signal});
  document.addEventListener("keydown",e=>{
    if (document.querySelector("dialog[open]") || ["Shift","Control","Alt","Meta","AltGraph"].includes(e.key)) return;
    const action = windowShortcut(e,!guide.hidden,mac);
    if (!action) return dismissGuide();
    e.preventDefault();
    if (e.repeat || dragging) return;
    guide.hidden = action!=="prefix";
    switch (action) {
      case "prefix": case "cancel": return;
      case "other": return cycle(1);
      case "reset": return reset();
      case "close": if (!foreground.minimized) close(foreground,true); return;
      case "minimize": if (!foreground.minimized) minimize(foreground,true); return;
      case "maximize": if (!foreground.minimized) maximize(foreground,true); return;
      default: direction(action,e.shiftKey);
    }
  },{signal});

  function bind(win:WindowState) {
    const panel = win.panel;
    const title = panel.querySelector<HTMLElement>(".window-bar")!;
    win.launcher.onclick = () => activate(win);
    title.ondblclick = event => { if (!(event.target as Element).closest("button")) maximize(win); };
    panel.addEventListener("focusin",()=>raise(win));
    panel.querySelector<HTMLElement>("[data-action=max]")!.onclick = () => maximize(win);
    const closeButton = panel.querySelector<HTMLElement>("[data-action=close]");
    if (closeButton) closeButton.onclick = () => close(win);
    const min = panel.querySelector<HTMLElement>("[data-action=min]")!;
    min.title = "Minimize ("+mod+"+M"+(win===shell?" or Ctrl+D":"")+")";
    min.onclick = () => minimize(win);
    panel.onpointerdown = event => {
      if (dragging) return;
      raise(win);
      const target = event.target as HTMLElement;
      if (event.button!==0 || zoom || target.closest("button")) return;
      const edge = target.closest<HTMLElement>("[data-edge]")?.dataset.edge;
      if (!edge && !title.contains(target)) return;
      event.preventDefault();
      const tile = grid[shown.indexOf(win)];
      const start = apps.size ? tile : soloRect();
      const {clientX,clientY,pointerId} = event;
      const bounds = workspace.getBoundingClientRect();
      let drop:WindowState|undefined;
      panel.setPointerCapture(pointerId);
      dragging = true;
      panel.classList.add("dragging");
      panel.onpointermove = e => {
        if (e.pointerId!==pointerId) return;
        const dx = e.clientX-clientX, dy = e.clientY-clientY;
        const w = workspace.clientWidth, h = workspace.clientHeight;
        if (apps.size && edge) {
          resizeTile(tile,edge,dx,dy,w,h,splits);
          layout();
        } else if (apps.size) {
          panel.classList.remove("moving");
          panel.style.left = clamp(start.x+dx,0,w-start.width)+"px";
          panel.style.top = clamp(start.y+dy,0,h-start.height)+"px";
          const x=e.clientX-bounds.left, y=e.clientY-bounds.top;
          const over = shown[grid.findIndex(b=>x>=b.x && x<b.x+b.width && y>=b.y && y<b.y+b.height)];
          drop?.panel.classList.remove("drop-target");
          drop = over!==win ? over : undefined;
          drop?.panel.classList.add("drop-target");
        } else {
          const right = start.x+start.width, bottom = start.y+start.height;
          const x = edge?.includes("w") ? clamp(start.x+dx,0,right-minWidth) : start.x;
          const y = edge?.includes("n") ? clamp(start.y+dy,0,bottom-minHeight) : start.y;
          const width = edge?.includes("e") ? clamp(start.width+dx,minWidth,w-x) : right-x;
          const height = edge?.includes("s") ? clamp(start.height+dy,minHeight,h-y) : bottom-y;
          soloBox = fit(edge ? {x,y,width,height} : {...start,x:x+dx,y:y+dy});
          place(win,0,false);
        }
      };
      panel.onlostpointercapture = e => {
        if (e.pointerId!==pointerId) return;
        panel.onpointermove = panel.onlostpointercapture = null;
        panel.classList.remove("dragging");
        dragging = false;
        if (drop) {
          drop.panel.classList.remove("drop-target");
          swap(win,drop);
        }
        activate(win,false,true);
      };
    };
  }
  bind(shell);
  wake.onclick = () => activate(shell);
  const observer = new ResizeObserver(()=>{ if (!dragging) layout(); });
  observer.observe(workspace);
  signal.addEventListener("abort",()=>{
    observer.disconnect();
    for (const win of apps.values()) win.dispose?.();
  },{once:true});
  layout();
  return {
    mod, open, closeApp:()=>close(foreground,true), restore:()=>activate(shell),
    get activeApp(){ return foreground!==shell && !foreground.minimized; },
    get minimized(){ return shell.minimized; },
  };
}
