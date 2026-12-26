import test from "node:test";
import assert from "node:assert/strict";
import { galleryGestures } from "../src/lib/galleryGestures.ts";

// A fitted 400 × 200 photo centred at (250, 200), with room around the print.
function viewer() {
  const steps = [];
  const surface = new EventTarget();
  surface.setPointerCapture = ()=>{};
  surface.classList = {toggle(){},remove(){}};
  surface.getBoundingClientRect = ()=>({left:0,top:0,width:500,height:400});
  const image = {offsetWidth:400,offsetHeight:200,style:{},getAnimations:()=>[]};
  const setImage = galleryGestures(surface,dir=>steps.push(dir));
  setImage(image);
  let clicks = 0;
  surface.addEventListener("click",()=>clicks++);
  return {
    steps, setImage, image,
    pointer(type,pointerId,clientX,clientY) {
      surface["onpointer"+type]({pointerId,clientX,clientY,button:0,isPrimary:pointerId===1});
    },
    wheel(deltaY,clientX=250,clientY=200) {
      const event = new Event("wheel",{cancelable:true});
      surface.dispatchEvent(Object.assign(event,{deltaY,deltaMode:0,clientX,clientY}));
      return event.defaultPrevented;
    },
    key(key) { surface.onkeydown({key,preventDefault(){}}); },
    click(detail=1) {
      surface.dispatchEvent(Object.assign(new Event("click"),{detail}));
      return clicks;
    },
  };
}

test("wheel zoom anchors the cursor, clamps at 8x, and fits without residual pan",()=>{
  const v = viewer();
  assert.equal(v.wheel(-Math.log(2)/.002,350,150),true);
  assert.equal(v.image.style.transform,"translate(-25%,25%) scale(2)");
  v.wheel(-2000);
  assert.match(v.image.style.transform,/scale\(8\)$/);
  v.wheel(2000);
  assert.equal(v.image.style.transform,"");
  v.setImage(null);
  assert.equal(v.wheel(-100),false);
});

test("pinching about a finger, then lifting it and dragging, keeps the photo open",()=>{
  const v = viewer();
  v.pointer("down",1,200,200);
  v.pointer("down",2,300,200);
  v.pointer("move",2,400,200);
  assert.equal(v.image.style.transform,"translate(12.5%,0%) scale(2)");
  v.pointer("up",1,200,200);
  v.pointer("move",2,300,150);
  assert.equal(v.image.style.transform,"translate(-12.5%,-25%) scale(2)");
  v.pointer("up",2,300,150);
  assert.deepEqual(v.steps,[]);
  assert.equal(v.click(),0);
  v.pointer("down",1,240,200);
  v.pointer("up",1,240,201);
  assert.equal(v.click(),1);
});

test("dragging stops at the image edges, and swiping resumes only after fitting",()=>{
  const v = viewer();
  v.key("+");
  v.pointer("down",1,350,200);
  v.pointer("move",1,10,270);
  v.pointer("up",1,10,270);
  assert.equal(v.image.style.transform,"translate(-12.5%,12.5%) scale(1.25)");
  assert.equal(v.click(),0);
  assert.deepEqual(v.steps,[]);
  v.key("0");
  v.pointer("down",1,350,200);
  v.pointer("move",1,100,200);
  v.pointer("up",1,100,200);
  assert.deepEqual(v.steps,[1]);
  assert.equal(v.click(),0);
  assert.equal(v.click(0),1);
});

test("finishing a pinch at fit or cancelling a touch never triggers a swipe",()=>{
  const v = viewer();
  v.pointer("down",1,200,200);
  v.pointer("down",2,300,200);
  v.pointer("move",1,100,200);
  v.pointer("move",2,200,200);
  assert.equal(v.image.style.transform,"");
  v.pointer("cancel",2,200,200);
  v.pointer("up",1,100,200);
  assert.deepEqual(v.steps,[]);
  assert.equal(v.click(),0);
});
