type Point = {clientX:number; clientY:number};
const fit = {scale:1, x:0, y:0};

// Offsets are fractions of the fitted image, so they survive viewport changes.
// Keep the point under the cursor (or pinch midpoint) under it as the scale changes.
function adjust(view:typeof fit, factor:number, from:Point, to:Point, image:HTMLImageElement, surface:HTMLElement) {
  const scale = Math.min(8,Math.max(1,view.scale*factor));
  if (scale===1) return fit;
  const bounds = surface.getBoundingClientRect();
  const change = scale/view.scale;
  const limit = (scale-1)/2;
  function axis(offset:number, before:number, after:number, size:number) {
    const next = offset*change + (after-before*change)/size;
    return Math.max(-limit,Math.min(limit,next));
  }
  const cx = bounds.left+bounds.width/2, cy = bounds.top+bounds.height/2;
  return {
    scale,
    x:axis(view.x,from.clientX-cx,to.clientX-cx,image.offsetWidth),
    y:axis(view.y,from.clientY-cy,to.clientY-cy,image.offsetHeight),
  };
}

function midpoint(a:Point, b:Point) {
  return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2};
}
const distance = (a:Point,b:Point)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);

// The wall and the fitted photograph both support swiping. Only the frameless
// viewer supplies an image for pinch, wheel and drag gestures.
export function galleryGestures(surface:HTMLElement, step:(dir:number)=>void) {
  const pointers = new Map<number,PointerEvent>();
  let image:HTMLImageElement | null = null;
  let view = fit;
  let start:PointerEvent | undefined;
  let suppressClick = false;

  function move(factor:number, from:Point, to=from) {
    if (!image) return;
    // An immediate gesture can interrupt the animation from the wall.
    if (view===fit) image.getAnimations().forEach(animation=>animation.cancel());
    view = adjust(view,factor,from,to,image,surface);
    const {scale,x,y} = view;
    image.style.transform = scale===1 ? "" : `translate(${x*100}%,${y*100}%) scale(${scale})`;
    surface.classList.toggle("magnified",scale>1);
  }

  surface.onpointerdown = event=>{
    if (event.button!==0 || (!image && !event.isPrimary)) return;
    // The wall leaves capture to the individual prints so they remain clickable.
    if (!image) pointers.clear();
    if (!pointers.size) {
      start = event;
      suppressClick = false;
    } else {
      start = undefined;
      suppressClick = true;
    }
    pointers.set(event.pointerId,event);
    if (image) surface.setPointerCapture(event.pointerId);
  };
  surface.onpointermove = event=>{
    const before = pointers.get(event.pointerId);
    if (!before || !image) return;
    if (start && !suppressClick && distance(start,event)<5) return;
    suppressClick = true;
    pointers.set(event.pointerId,event);
    if (pointers.size===2) {
      const [a,b] = pointers.values();
      const other = a===event ? b : a;
      const gap = distance(before,other);
      if (gap>0) move(distance(event,other)/gap,midpoint(before,other),midpoint(event,other));
    } else if (pointers.size===1 && view.scale>1) {
      move(1,before,event);
    }
  };
  surface.onpointerup = event=>{
    if (!pointers.delete(event.pointerId) || !start) return;
    const dx = event.clientX-start.clientX, dy = event.clientY-start.clientY;
    if (image && distance(start,event)>=5) suppressClick = true;
    start = undefined;
    if (view.scale>1 || Math.abs(dx)<45 || Math.abs(dx)<Math.abs(dy)*1.5) return;
    suppressClick = true;
    step(dx<0?1:-1);
  };
  surface.onpointercancel = surface.onlostpointercapture = event=>{
    if (!pointers.delete(event.pointerId)) return;
    start = undefined;
    suppressClick = true;
  };
  surface.addEventListener("click",event=>{
    // Keyboard activations have no pointerdown and still need to work after a drag.
    if (suppressClick && event.detail) event.stopImmediatePropagation();
  },true);

  surface.addEventListener("wheel",event=>{
    if (!image) return;
    event.preventDefault();
    if (pointers.size) {
      start = undefined;
      suppressClick = true;
    }
    const unit = event.deltaMode===1 ? 16 : event.deltaMode===2 ? 240 : 1;
    // Trackpad pinch arrives as smaller Ctrl+wheel deltas.
    move(Math.exp(-event.deltaY*unit*(event.ctrlKey ? .01 : .002)),event);
  },{passive:false});
  surface.onkeydown = event=>{
    if (!image || event.ctrlKey || event.metaKey || event.altKey) return;
    const factor = event.key==="+" || event.key==="=" ? 1.25 : event.key==="-" ? .8 : event.key==="0" ? 0 : null;
    if (factor===null) return;
    event.preventDefault();
    const rect = surface.getBoundingClientRect();
    move(factor,{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
  };

  return (next:HTMLImageElement|null)=>{
    pointers.clear();
    start = undefined;
    image = next;
    view = fit;
    surface.classList.remove("magnified");
  };
}
