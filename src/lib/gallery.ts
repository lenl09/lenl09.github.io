import { exhibition, galleryFrames, orderPhotos, printYears, ratio, wallsFor, type Photo } from "./galleryLayout";
import { galleryGestures } from "./galleryGestures";
import { galleryStyle } from "./galleryStyle";

const number = (n:number) => String(n).padStart(2,"0");
const imagePath = (photo:Photo, small=false) => "/photography/"+(small?"thumb/":"")+photo.id+".webp";
const dateFormat = new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});

function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement, tag:K, text="") {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function styleMount(node:HTMLElement, box:{left:number; width:number; mat:number}, wallWidth:number) {
  node.style.setProperty("--mat",box.mat+"px");
  // Relative centre across the wall, from -1 on the left to 1 on the right.
  node.style.setProperty("--across",String((2*box.left+box.width)/wallWidth-1));
}

// Align the centre and scale of the destination with the print it came from.
function fromRect(source:DOMRect, end:DOMRect) {
  const dx = source.left-end.left+(source.width-end.width)/2;
  const dy = source.top-end.top+(source.height-end.height)/2;
  return `translate(${dx}px,${dy}px) scale(${source.width/end.width})`;
}

export function gallery(content:HTMLElement) {
  const template = document.querySelector<HTMLTemplateElement>("#photo-gallery")!;
  const photos:Photo[] = JSON.parse(template.dataset.photos!);
  const panel = content.closest<HTMLElement>(".app-window")!;
  const guide = document.querySelector<HTMLElement>("#window-guide")!;
  content.classList.add("gallery");
  content.append(template.content.cloneNode(true));
  const one = (selector:string) => content.querySelector<HTMLElement>(selector)!;
  const tool = (name:string) => one('[data-tool="'+name+'"]') as HTMLButtonElement;
  const overview = one(".photo-overview");
  const displayTools = [tool("light"),tool("style")];
  const sort = tool("sort");
  const filters = one(".photo-filters");
  const sheet = one(".photo-sheet");
  const wall = one(".photo-wall");
  const space = one(".print-space");
  const stand = one(".label-stand");
  const details = tool("details");
  const label = one(".museum-label");
  const zoom = content.querySelector<HTMLDialogElement>(".photo-zoom")!;
  const zoomButton = zoom.querySelector("button")!;
  const setZoomImage = galleryGestures(zoomButton,step);
  galleryGestures(one(".exhibit"),step);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  let collectionPhotos = photos;
  let visible = photos;
  let walls = wallsFor(photos);
  let current = 0;
  // A close-up is a position inside the current wall. Single prints need no extra level.
  let closeUp:number | undefined;
  let prints:Photo[] = [];
  let returnPoint:{tile:HTMLButtonElement; scrollTop:number; width:number; mat:number};
  let pinned = false;
  let thumbnails:HTMLButtonElement[] = [];
  let frames:HTMLButtonElement[] = [];

  const style = galleryStyle(content,()=>wall.hidden ? fitSheet() : fitWall(), dismissDetails);
  const boards = ["linen","slate","charcoal","clay","navy","linen","charcoal","slate"];
  // Assign a salon mat by catalogue position so filters and close-ups keep it.
  function mountPrint(mount:HTMLElement, photo:Photo) {
    mount.classList.add("photo-mount");
    mount.dataset.board = boards[photos.indexOf(photo)%boards.length];
  }

  function fitSheet() {
    if (!sheet.clientWidth) return;
    const gap = parseFloat(getComputedStyle(sheet).columnGap);
    const width = Math.floor(sheet.getBoundingClientRect().width);
    const sizes = galleryFrames(visible,width,gap,style.mat);
    thumbnails.forEach((btn,i)=>{
      // Round down to a layout pixel fraction so the last mount always fits.
      btn.style.width = Math.floor(sizes[i].width*64)/64+"px";
      styleMount(btn,sizes[i],width);
    });
  }

  function fitWall() {
    const width = space.clientWidth, height = space.clientHeight;
    if (!width || !height || !prints.length) return;
    const {frames:bounds,left,top} = exhibition(prints,width,height,
      style.framed,details.offsetWidth,details.offsetHeight,style.mat);
    wall.style.setProperty("--columns",String(bounds.filter(b=>b.top===bounds[0].top).length));
    stand.style.setProperty("--x",space.offsetLeft+left+"px");
    stand.style.setProperty("--y",space.offsetTop+top+"px");
    frames.forEach((frame,i)=>{
      const box = bounds[i];
      Object.assign(frame.style,{
        left:box.left+"px", top:box.top+"px", width:box.width+"px",
        height:box.height+"px"
      });
      styleMount(frame,box,width);
    });
  }
  const observer = new ResizeObserver(()=>{
    if (wall.hidden) fitSheet();
    else fitWall();
  });
  observer.observe(sheet);
  observer.observe(space);
  observer.observe(details);

  function showCollection(btn:HTMLButtonElement, list:Photo[]) {
    for (const filter of filters.children) filter.setAttribute("aria-pressed",String(filter===btn));
    sheet.setAttribute("aria-label",btn.getAttribute("aria-label")!);
    collectionPhotos = list;
    arrange();
  }
  sort.onclick = ()=>{
    if (style.open) style.toggle(false);
    const next = sort.value==="gallery" ? "newest" : sort.value==="newest" ? "oldest" : "gallery";
    const label = {gallery:"Unsorted",newest:"Newest",oldest:"Oldest"}[next];
    sort.value = next;
    one(".photo-sort span").textContent = label;
    sort.setAttribute("aria-label","Sort by date taken, "+label);
    arrange();
  };
  function arrange() {
    visible = orderPhotos(collectionPhotos,sort.value);
    walls = wallsFor(visible);
    sheet.replaceChildren();
    thumbnails = visible.map(photo=>{
      const tile = add(sheet,"button");
      const mount = add(tile,"span");
      mountPrint(mount,photo);
      const img = add(mount,"img");
      img.width = photo.width;
      img.height = photo.height;
      img.loading = "lazy";
      img.alt = photo.caption || photo.title;
      img.src = imagePath(photo,true);
      const group = walls.findIndex(w=>w.includes(photo));
      const count = walls[group].length;
      const year = photo.date?.slice(0,4);
      const text = photo.title+(year ? " · "+year : "")+(count>1 ? " · "+photo.group+" ("+count+" photos)" : "");
      tile.title = text;
      tile.setAttribute("aria-label",text);
      if (count>1) add(mount,"small",String(count)).setAttribute("aria-hidden","true");
      tile.onclick = ()=>{
        // Remember the entry point even if the visitor browses to a different wall.
        returnPoint = {tile, scrollTop:overview.scrollTop, width:overview.clientWidth, mat:style.mat};
        showWall(group,undefined,photo,mount.getBoundingClientRect());
      };
      return tile;
    });
    overview.scrollTop = 0;
    fitSheet();
  }
  function collection(name:string, list:Photo[]) {
    const btn = add(filters,"button",name);
    add(btn,"sup",number(list.length));
    btn.setAttribute("aria-label",name+", "+list.length+" photos");
    btn.onclick = ()=>showCollection(btn,list);
    return btn;
  }
  const all = collection("All photos",photos);
  const albums = new Set(photos.map(p=>p.album).filter(Boolean));
  for (const album of albums) collection(album!,photos.filter(p=>p.album===album));
  const loose = photos.filter(p=>!p.album);
  if (loose.length) collection("Unfiled",loose);
  showCollection(all,photos);

  function showGallery() {
    dismissDetails();
    wall.hidden = true;
    one(".photo-heading .display-tools").append(...displayTools);
    overview.hidden = false;
    fitSheet();
    const {tile,scrollTop,width,mat} = returnPoint;
    overview.scrollTop = scrollTop;
    tile.focus({preventScroll:true});
    if (width!==overview.clientWidth || mat!==style.mat) tile.scrollIntoView({block:"nearest"});
  }

  function fillLabel() {
    label.replaceChildren();
    if (label.hidden) return;
    const photo = prints[0];
    if (prints.length>1) {
      add(label,"h3",photo.group);
      const list = add(label,"ol");
      prints.forEach((p,i)=>{
        const btn = add(add(list,"li"),"button",number(i+1)+"   "+p.title);
        btn.onclick = ()=>enlarge(i);
      });
    } else {
      add(label,"h3",photo.title);
      const when = photo.date && dateFormat.format(new Date(photo.date));
      const place = [photo.location,when].filter(Boolean).join(" · ");
      if (place) add(label,"small",place);
      const specs = [
        ["Camera",photo.camera],["Lens",photo.lens],["Exposure",photo.exposure],
        ["Original",photo.originalSize]
      ].filter(([,value])=>value);
      if (specs.length) {
        const dl = add(label,"dl");
        for (const [key,value] of specs) {
          add(dl,"dt",key);
          add(dl,"dd",value);
        }
      }
    }
    label.scrollTop = 0;
  }

  function showWall(position:number, detail?:number, selected?:Photo, origin?:DOMRect) {
    const fromGallery = wall.hidden;
    current = (position+walls.length)%walls.length;
    closeUp = detail;
    const group = walls[current];
    prints = detail===undefined ? group : [group[detail]];
    const first = prints[0];
    if (fromGallery) {
      overview.hidden = true;
      one(".wall-tools .display-tools").append(...displayTools);
    }
    wall.hidden = false;
    const multiple = prints.length>1;
    tool("group").hidden = detail===undefined;
    if (detail!==undefined) tool("group").querySelector("span")!.textContent = first.group!;
    const positionText = detail!==undefined
      ? number(detail+1)+" / "+number(group.length)
      : multiple && walls.length===1 ? prints.length+" prints"
      : number(current+1)+" / "+number(walls.length);
    const title = multiple ? first.group! : first.title;
    one(".wall-number").textContent = one(".label-number").textContent = positionText;
    const heading = one(".wall-title h2");
    heading.textContent = title;
    const years = printYears(prints);
    if (years) add(heading,"small",years);
    one(".wall-title p").textContent = multiple ? "" : first.caption ?? "";
    tool("previous").hidden = tool("next").hidden = visible.length===1;
    space.replaceChildren();
    frames = prints.map((photo,i)=>{
      const frame = add(space,"button");
      frame.className = "print";
      mountPrint(frame,photo);
      frame.setAttribute("aria-label",multiple ? "Enlarge "+photo.title : photo.title+" · Zoom in");
      if (!multiple) frame.setAttribute("aria-haspopup","dialog");
      const img = add(frame,"img");
      img.alt = photo.caption || photo.title;
      img.draggable = false;
      // Keep the thumbnail in place until the wall-sized image has decoded.
      img.style.backgroundImage = "url("+imagePath(photo,true)+")";
      img.src = imagePath(photo);
      frame.onclick = ()=>multiple ? enlarge(i) : showZoom();
      return frame;
    });
    if (pinned) fillLabel();
    else dismissDetails();
    fitWall();
    if (zoom.open) return showZoom();
    if (!reduceMotion.matches) {
      frames.forEach((frame,i)=>{
        const end = frame.getBoundingClientRect();
        const source = !multiple || prints[i]===selected ? origin : undefined;
        const start = source && end.width ? fromRect(source,end) : "translateY(5px)";
        frame.animate([{transform:start,opacity:source?1:0},{transform:"none",opacity:1}],
          {duration:source?380:250,delay:source?0:35*i,easing:"cubic-bezier(.2,.75,.24,1)",fill:"backwards"});
      });
    }
    if (multiple && selected) frames[prints.indexOf(selected)].focus({preventScroll:true});
    else if (fromGallery || !wall.contains(document.activeElement) || (document.activeElement as HTMLElement).hidden)
      panel.focus({preventScroll:true});
  }

  function enlarge(i:number) {
    showWall(current,i,undefined,frames[i].getBoundingClientRect());
  }

  // The modal uses just the image. Leave the wall and the saved frame setting intact.
  function showZoom() {
    dismissDetails();
    const print = frames[0].querySelector("img")!;
    const img = print.cloneNode() as HTMLImageElement;
    img.style.setProperty("--ratio",String(ratio(prints[0])));
    zoomButton.replaceChildren(img);
    setZoomImage(img);
    zoomButton.setAttribute("aria-label",prints[0].title+" · Zoom out");
    if (zoom.open) return;
    const source = print.getBoundingClientRect();
    zoom.showModal();
    if (reduceMotion.matches) return;
    const start = fromRect(source,img.getBoundingClientRect());
    zoom.animate({backgroundColor:["transparent",getComputedStyle(zoom).backgroundColor]},220);
    img.animate({transform:[start,"none"]},{duration:340,easing:"cubic-bezier(.2,.75,.24,1)"});
  }

  let closing = false;
  function closeZoom() {
    if (closing) return;
    setZoomImage(null);
    if (reduceMotion.matches) return zoom.close();
    closing = true;
    const print = frames[0].querySelector("img")!;
    const img = zoomButton.querySelector("img")!;
    // Start from the current pan and magnification, but measure the destination
    // against the fitted image so it always lands precisely inside its mat.
    const start = getComputedStyle(img).transform;
    img.getAnimations().forEach(animation=>animation.cancel());
    img.style.transform = "";
    const end = fromRect(print.getBoundingClientRect(),img.getBoundingClientRect());
    zoom.animate({backgroundColor:[getComputedStyle(zoom).backgroundColor,"transparent"]},220);
    img.animate({transform:[start,end]},{duration:220,easing:"ease-in-out"}).onfinish = ()=>{
      zoom.close();
      closing = false;
    };
  }
  zoomButton.onclick = closeZoom;
  zoom.oncancel = event=>{
    event.preventDefault();
    closeZoom();
  };
  zoom.onclose = ()=>{
    zoomButton.replaceChildren();
    frames[0].focus({preventScroll:true});
  };

  function step(dir:number) {
    if (closing || visible.length===1) return;
    // A group can span years. Follow the exact grid order in the frameless
    // viewer when sorted by date, retaining the right group for the return trip.
    if (zoom.open && sort.value!=="gallery") {
      const next = visible[(visible.indexOf(prints[0])+dir+visible.length)%visible.length];
      const position = walls.findIndex(group=>group.includes(next));
      const group = walls[position];
      return showWall(position,group.length>1 ? group.indexOf(next) : undefined);
    }
    const count = walls[current].length;
    if (closeUp!==undefined) {
      const next = closeUp+dir;
      if (walls.length===1 || (next>=0 && next<count)) {
        return showWall(current,(next+count)%count);
      }
    } else if (walls.length===1 && count>1) {
      return enlarge(dir>0?0:count-1);
    }
    // In zoom, walk through every print without stopping at a group overview.
    const nextWall = (current+dir+walls.length)%walls.length;
    const size = walls[nextWall].length;
    showWall(nextWall,zoom.open && size>1 ? (dir>0 ? 0 : size-1) : undefined);
  }
  function revealDetails() {
    one(".label-action").textContent = pinned ? "Close ×" : "Pin label";
    if (!label.hidden) return;
    label.hidden = false;
    details.setAttribute("aria-expanded","true");
    fillLabel();
  }
  function dismissDetails() {
    pinned = false;
    if (label.contains(document.activeElement)) details.focus({preventScroll:true});
    label.hidden = true;
    details.setAttribute("aria-expanded","false");
  }
  function toggleDetails() {
    if (pinned) return dismissDetails();
    pinned = true;
    revealDetails();
  }
  stand.onpointerenter = event=>{
    if (event.pointerType==="mouse" && !style.open) revealDetails();
  };
  stand.onpointerleave = ()=>{
    if (!pinned && !label.contains(document.activeElement)) dismissDetails();
  };
  stand.addEventListener("focusout",event=>{
    if (!pinned && !stand.contains(event.relatedTarget as Node) && !stand.matches(":hover")) dismissDetails();
  });
  function backToGroup() {
    showWall(current,undefined,prints[0]);
  }
  function back() {
    if (closeUp!==undefined) backToGroup();
    else showGallery();
  }
  wall.onclick = event=>{
    const target = event.target as Element;
    if (target.closest("button, .label-stand, .style-panel, .wall-number, h2, p")) return;
    dismissDetails();
    back();
  };
  tool("gallery").onclick = showGallery;
  tool("group").onclick = backToGroup;
  tool("previous").onclick = ()=>step(-1);
  tool("next").onclick = ()=>step(1);
  details.onclick = toggleDetails;

  function browseSheet(key:string, target:HTMLElement) {
    const i = thumbnails.indexOf(target as HTMLButtonElement);
    if (target===panel && key==="Enter") return thumbnails[0].click();
    if (filters.contains(target) && key!=="ArrowDown") {
      const next = key==="ArrowRight" ? target.nextElementSibling :
        key==="ArrowLeft" ? target.previousElementSibling : null;
      if (next) (next as HTMLElement).focus();
      return;
    }
    let next = Math.max(i,0);
    if (key==="Home") next = 0;
    else if (key==="End") next = thumbnails.length-1;
    else if (i>=0 && (key==="ArrowRight" || key==="ArrowLeft")) next = i+(key==="ArrowRight"?1:-1);
    else if (i>=0) {
      // Find the nearest centre on the next row, even for mixed portrait and landscape prints.
      const row = target.offsetTop;
      const center = target.offsetLeft+target.offsetWidth/2;
      const dir = key==="ArrowDown" ? 1 : -1;
      let nearest = Infinity;
      for (let j=i+dir; thumbnails[j]; j+=dir) {
        const other = thumbnails[j];
        if (other.offsetTop===row) continue;
        if (next!==i && other.offsetTop!==thumbnails[next].offsetTop) break;
        const distance = Math.abs(other.offsetLeft+other.offsetWidth/2-center);
        if (distance<nearest) { nearest=distance; next=j; }
      }
      if (next===i && dir<0) return one('.photo-filters [aria-pressed="true"]').focus();
    }
    thumbnails[next]?.focus();
  }

  panel.addEventListener("keydown",event=>{
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.isComposing || !guide.hidden) return;
    const key = event.key;
    if (zoom.open) {
      if (key==="ArrowLeft" || key==="ArrowRight") {
        event.preventDefault();
        step(key==="ArrowLeft"?-1:1);
      }
      return;
    }
    const target = event.target as HTMLElement;
    const action = key.toLowerCase();
    if (action==="s" || (action==="f" && !wall.hidden) || action==="l") {
      event.preventDefault();
      if (!event.repeat) tool(({s:"style",f:"frame",l:"light"})[action]).click();
      return;
    }
    if (style.open) {
      if (key==="Escape") {
        event.preventDefault();
        if (!event.repeat) style.toggle(false);
      }
      return;
    }
    if (wall.hidden) {
      if (!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp","Home","End"].includes(key) &&
          !(target===panel && key==="Enter")) return;
      event.preventDefault();
      return browseSheet(key,target);
    }
    if (key==="Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (!label.hidden) dismissDetails();
      else back();
    } else if (key==="ArrowLeft" || key==="ArrowRight") {
      event.preventDefault();
      step(key==="ArrowLeft"?-1:1);
    } else if (action==="g" || action==="i") {
      event.preventDefault();
      if (!event.repeat) (action==="g" ? tool("gallery") : details).click();
    } else if (key==="Enter" && target===panel) {
      event.preventDefault();
      frames[0].click();
    } else if (prints.length>1 && !label.contains(target) && (key==="ArrowUp" || key==="ArrowDown")) {
      event.preventDefault();
      const i = frames.indexOf(target as HTMLButtonElement);
      const dir = key==="ArrowUp"?-1:1;
      frames[i<0 ? 0 : (i+dir+frames.length)%frames.length].focus();
    }
  });

  return ()=>observer.disconnect();
}
