import { navigate } from "astro:transitions/client";
import { waterfront } from "./waterfront";
import { windows } from "./windows";
import { gallery } from "./gallery";
import { themePicker } from "./themePicker";
import { Shell, galleryApp, parent, pretty, type Result } from "./sushiShell";

export function initTerminal() {
  const panel = document.querySelector<HTMLElement>(".shell-window");
  // Repeated Astro page loads must not bind shortcuts to a second shell and tree.
  if (!panel || panel.hasAttribute("data-terminal-ready")) return;
  const one = <T extends HTMLElement = HTMLElement>(selector:string) => document.querySelector<T>(selector)!;
  const workspace = one(".workspace");
  const screen = one(".shell-window .screen");
  const directory = one("#directory");
  const result = one("#response");
  const input = one<HTMLInputElement>("#shell-input");
  const hint = one(".ghost-text");
  const options = one("#suggestions");
  const templates = Array.from(document.querySelectorAll<HTMLTemplateElement>("template[data-folder]"));
  const sh = new Shell(templates.map(({dataset:d}) => ({
    name:d.folder!, title:d.title!, icon:d.icon!, body:d.body!
  })));
  const readmes = new Map(templates.map(t=>[sh.path("~/"+t.dataset.folder+"/README.md"),t.content]));
  const controller = new AbortController();
  const { signal } = controller;
  const touch = matchMedia("(pointer: coarse)");
  const focus = (keyboard=false) => { if (keyboard || !touch.matches) input.focus({preventScroll:true}); };
  function leave() {
    if (window.history.state?.fromProfile) window.history.back();
    else navigate("/");
  }
  const themes = themePicker(sh);
  const desktop = windows(workspace,signal,focus);
  one(".return-link").onclick = e => {
    if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    leave();
  };
  const clock = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit",hour12:false});
  function tick() { one("time").textContent = clock.format(new Date()); }
  tick();
  const timer = window.setInterval(tick,10000);
  const vp = window.visualViewport;
  if (vp) {
    const fit = () => {
      if (vp.scale !== 1) return;
      workspace.style.maxHeight = vp.height-one(".desktop-bar").offsetHeight+"px";
    };
    vp.addEventListener("resize",fit,{signal});
    fit();
  }
  waterfront(one<HTMLCanvasElement>("#waterfront"),signal);
  document.addEventListener("astro:before-swap",()=>{
    clearInterval(timer);
    controller.abort();
    panel.removeAttribute("data-terminal-ready");
  },{once:true});

  function add<K extends keyof HTMLElementTagNameMap>(host:HTMLElement,tag:K,value="",style="") {
    const el = document.createElement(tag);
    el.textContent = value;
    if (style) el.className = style;
    host.append(el);
    return el;
  }
  function prompt(host:HTMLElement, command:string) {
    const row = add(host,"div","","command-row");
    add(add(row,"strong","len"),"span","@sushiOS");
    add(row,"span",":"+pretty(sh.cwd));
    add(row,"b","$");
    add(row,"code",command);
    return row;
  }
  const home = sh.path("~");
  let root=home, all=false, depth=Infinity;
  let selected = home;
  const expanded = new Set<string>();
  let rows:HTMLButtonElement[] = [];
  function select(path:string, scroll=true) {
    selected = path;
    for (const row of rows) {
      const active = row.dataset.path===selected;
      row.setAttribute("aria-selected",String(active));
      row.tabIndex = active ? 0 : -1;
      if (active) {
        input.setAttribute("aria-activedescendant",row.id);
        if (scroll) row.scrollIntoView({block:"nearest",inline:"nearest"});
      }
    }
  }
  function renderTree(scroll=true) {
    const wasFocused = directory.contains(document.activeElement);
    const position = screen.scrollTop;
    directory.replaceChildren();
    rows = [];
    const target = root===sh.cwd && root!==home ? "" : " "+pretty(root);
    const heading = prompt(directory,"tree"+(all ? " -a" : "")+(Number.isFinite(depth) ? " -L "+depth : "")+target);
    if (root!==home && root!=="/") {
      const up = add(heading,"button","↑ ..","parent-dir");
      up.setAttribute("aria-label","Go up to "+pretty(parent(root)));
      up.dataset.command = root===sh.cwd ? "cd .." : "cd "+pretty(parent(root));
    }
    const tree = add(directory,"div","","file-tree");
    tree.id = "file-tree";
    tree.setAttribute("role","tree");
    tree.setAttribute("aria-label","Directory tree");
    function draw(path:string, guides:boolean[]) {
      const entry = sh.files.get(path)!;
      const meta = entry.folder;
      const children = sh.children(path,all);
      const folder = entry.kind==="dir";
      const branch = children.length>0 && guides.length<depth;
      const open = branch && expanded.has(path);
      const row = add(tree,"button","","tree-row");
      row.dataset.path = path;
      row.id = "entry-"+rows.length;
      rows.push(row);
      row.setAttribute("role","treeitem");
      row.setAttribute("aria-level",String(guides.length+1));
      if (branch) row.setAttribute("aria-expanded",String(open));
      const lines = add(row,"span","","branches");
      lines.setAttribute("aria-hidden","true");
      for (const [i,more] of guides.entries()) {
        add(lines,"i","",i===guides.length-1 ? (more?"fork":"end") : more?"trunk":"");
      }
      const symbol = add(row,"span",branch && !meta ? open?"▾":"▸":entry.kind==="bin"?"$":entry.kind==="app"?"▶":folder?"":"·","tree-symbol");
      symbol.setAttribute("aria-hidden","true");
      if (meta) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
        const use = document.createElementNS(svg.namespaceURI,"use");
        use.setAttribute("href","#"+meta.icon);
        svg.setAttribute("class","line-icon");
        svg.append(use);
        symbol.append(svg);
        row.dataset.icon = meta.icon;
      }
      add(row,"b",path==="/"?"/":entry.name+(folder?"/":""));
      const label = meta?.title ?? (path==="/" ? "root" : path==="/home" ? "~" : path==="/misc" ? "system" : entry.kind==="bin" ? "executable" : entry.kind==="app" ? entry.text : "");
      if (label) add(row,"span",label,"description");
      if (open) children.forEach((child,i)=>draw(child.path,[...guides,i<children.length-1]));
    }
    draw(root,[]);
    directory.hidden = false;
    result.hidden = true;
    one("#browse span").textContent = "browse";
    screen.scrollTop = scroll ? position : 0;
    if (!rows.some(row=>row.dataset.path===selected)) selected=root;
    select(selected,scroll);
    if (wasFocused) rows.find(r=>r.dataset.path===selected)?.focus({preventScroll:true});
  }
  function expand(path:string) {
    expanded.add(path);
    renderTree();
    // When a folder sits on the bottom row, reveal its first few children too.
    const row = rows.find(r=>r.dataset.path===path)!;
    const count = Math.min(3,sh.children(path,all).length);
    const remaining = screen.getBoundingClientRect().bottom-row.getBoundingClientRect().bottom;
    screen.scrollTop += Math.max(0,Math.min(count*row.offsetHeight,screen.clientHeight-row.offsetHeight)-remaining);
  }
  function browse(out?: Result) {
    root = out?.tree ?? sh.cwd;
    all = out?.all ?? false;
    depth = out?.depth ?? Infinity;
    expanded.clear();
    expanded.add(root);
    if (root==="/") expanded.add(home);
    selected = sh.children(root,all)[0]?.path ?? root;
    result.replaceChildren();
    renderTree(false);
  }
  function activate(path:string) {
    const f = sh.files.get(path)!;
    select(path);
    const target = parent(path)===sh.cwd ? f.name : pretty(path);
    if (f.kind==="bin") run("man "+f.name);
    else if (f.kind==="file" || f.kind==="app") run("open "+target);
    else if (path!==root || path!==sh.cwd) run("cd "+target);
    else {
      if (expanded.delete(path)) renderTree();
      else expand(path);
    }
  }
  function moveTree(key:string) {
    const i = rows.findIndex(r=>r.dataset.path===selected);
    const children = sh.children(selected,all);
    let next = i;
    if (key==="ArrowUp") next--;
    if (key==="ArrowDown") {
      if (rows.length===1 && rows[0].getAttribute("aria-expanded")==="false") expand(root);
      next++;
    }
    if (key==="Home") next=0;
    if (key==="End") next=rows.length-1;
    if (key==="ArrowLeft") {
      if (expanded.delete(selected)) return renderTree();
      if (selected===root) {
        if (root!=="/") { root=parent(root); expanded.add(root); renderTree(); }
        return;
      }
      next=rows.findIndex(row=>row.dataset.path===parent(selected));
    }
    if (key==="ArrowRight" && children.length) {
      if (!expanded.has(selected)) return expand(selected);
      if (rows[i+1]?.dataset.path===children[0].path) next++;
    }
    const row = rows[Math.max(0,Math.min(next,rows.length-1))];
    select(row.dataset.path!);
    if (directory.contains(document.activeElement)) row.focus({preventScroll:true});
  }
  function reference(host:HTMLElement) {
    add(host,"p","Click a folder or use the arrow keys and Enter. Run cd .. to go up.");
    add(host,"p","Run man COMMAND for flags and examples.");
    const links = add(host,"div","","commands");
    for (const cmd of sh.commands) {
      const btn = add(links,"button",cmd);
      btn.dataset.command="man "+cmd;
    }
    add(host,"p","Try ls -la, tree /, dim or theme. Run quit to return to the main site.");
    const keys = add(host,"dl","","window-keys");
    const {mod} = desktop;
    for (const [combo,action] of [
      ["Ctrl+B","Then press an arrow to focus or Shift+arrow to move"],
      ["Ctrl+D","Close the focused app or minimize the terminal"],
      [mod+"+H/J/K/L","Focus left, down, up or right"],
      [mod+"+Shift+H/J/K/L","Move the focused tile in that direction"],
      [mod+"+Enter","Maximize or restore"],
      [mod+"+M","Minimize"],
      [mod+"+T","Restore the default layout"],
    ]) {
      add(keys,"dt",combo);
      add(keys,"dd",action);
    }
  }
  let index = 0, cycle=-1, draft="", completions:string[]=[];
  function run(raw:string) {
    const line=raw.trim();
    if (!line) {
      if (!directory.hidden) activate(selected);
      else browse();
      return;
    }
    screen.querySelector("#shell-welcome")?.remove();
    const block=document.createElement("section");
    prompt(block,line);
    const out=sh.run(line);
    index=sh.history.length;
    input.value=draft="";
    suggest();
    if (out.exit) return leave();
    if (out.theme==="picker") return themes.open();
    if (out.theme==="apply") { themes.apply(); return focus(); }
    if (out.dim!==undefined) document.body.classList.toggle("mono",out.dim);
    one("[data-path]").textContent=one(".prompt em").textContent=pretty(sh.cwd);
    if (touch.matches) input.blur();
    if (out.app===galleryApp) return desktop.open(galleryApp,gallery,{
      title:"~/photography/"+galleryApp,icon:"camera",maximized:true
    });
    if (out.tree) browse(out);
    else {
      directory.hidden=true;
      result.hidden=false;
      input.removeAttribute("aria-activedescendant");
      one("#browse span").textContent="history";
      if (out.clear) result.replaceChildren();
      else {
        if (out.help) reference(block);
        const readme = out.file && readmes.get(out.file);
        if (readme) {
          block.append(readme.cloneNode(true));
          add(block,"button","← "+pretty(sh.cwd),"back-to-tree").dataset.command="tree";
        } else if (out.text) add(block,"pre",out.text.trimEnd(),out.error?"error":"");
        result.append(block);
        if (result.childElementCount>50) result.firstElementChild?.remove();
        screen.scrollTop = Math.min(screen.scrollHeight,screen.scrollTop+block.getBoundingClientRect().top-screen.getBoundingClientRect().top-16);
      }
    }
    focus();
  }
  function suggest() {
    cycle=-1;
    const query=input.value;
    completions=sh.complete(query);
    options.replaceChildren();
    options.hidden=!query || !completions.length || completions[0]===query;
    hint.textContent=options.hidden ? "" : completions[0];
    if (options.hidden) return;
    for (const name of completions.slice(0,6)) {
      const btn=add(options,"button",name);
      btn.type="button";
      btn.dataset.command=name;
    }
  }
  function complete(step=1) {
    if (!completions.length) return;
    cycle=cycle<0 ? step>0?0:completions.length-1 : (cycle+step+completions.length)%completions.length;
    input.value=completions[cycle];
    input.setSelectionRange(input.value.length,input.value.length);
    hint.textContent="";
    options.hidden=true;
    input.focus({preventScroll:true});
  }
  function recall(step:number) {
    if (index===sh.history.length) draft=input.value;
    index=Math.max(0,Math.min(index+step,sh.history.length));
    input.value=sh.history[index] ?? draft;
    suggest();
    input.setSelectionRange(input.value.length,input.value.length);
    focus();
  }
  one<HTMLFormElement>(".prompt").onsubmit=e=>{e.preventDefault();run(input.value);};
  panel.onclick=e=>{
    const btn=(e.target as Element).closest("button");
    if (btn?.dataset.path) activate(btn.dataset.path);
    else if (btn?.dataset.command) run(btn.dataset.command);
  };
  one("#complete").onclick=()=>complete();
  one("#browse").onclick=()=>directory.hidden ? recall(-1) : moveTree("ArrowDown");
  one("#enter").onclick=()=>run(input.value);
  input.oninput=()=>{index=sh.history.length;suggest();};
  document.addEventListener("keydown",e=>{
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const key=e.key;
    if (key==="Escape" && e.repeat) { e.preventDefault(); return; }
    if (desktop.activeApp) {
      if (key==="Escape") { e.preventDefault(); desktop.closeApp(); }
      return;
    }
    if (desktop.minimized) {
      if (key==="Escape") {e.preventDefault();desktop.restore();}
      return;
    }
    if (e.ctrlKey) {
      if (e.target!==input) return;
      if (key==="c" && !window.getSelection()?.toString() && input.selectionStart===input.selectionEnd) {
        input.value="";suggest();
      } else if (key==="l") run("clear");
      else if (key==="p" || key==="n") recall(key==="p"?-1:1);
      else return;
      e.preventDefault();
      return;
    }
    if (key==="Escape") {
      e.preventDefault();
      if (input.value) {input.value="";suggest();}
      else if (!result.hidden || root!==sh.cwd) browse();
      focus();
    } else if (e.target===input && key==="Tab" && input.value && completions.length) {
      e.preventDefault();complete(e.shiftKey?-1:1);
    } else if (e.target===input && key==="ArrowRight" && hint.textContent && input.selectionStart===input.value.length) {
      e.preventDefault();complete();
    } else if (!input.value && !directory.hidden && ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(key)) {
      e.preventDefault();moveTree(key);
    } else if (e.target===input && (key==="ArrowUp" || key==="ArrowDown")) {
      e.preventDefault();recall(key==="ArrowUp"?-1:1);
    } else if (key.length===1 && key!==" ") {
      if (!input.value && key==="?") {
        e.preventDefault();
        run(key);
      } else if (e.target!==input) input.focus({preventScroll:true});
    }
  },{signal});
  const app = new URLSearchParams(location.search).get("app");
  if (app==="gallery" || app===galleryApp) {
    run("cd ~/photography");
    run("./"+galleryApp);
  } else {
    browse();
    suggest();
    focus();
  }
  panel.setAttribute("data-terminal-ready","");
}
