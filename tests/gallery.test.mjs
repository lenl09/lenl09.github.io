import test from "node:test";
import assert from "node:assert/strict";
import { exhibition, galleryFrames, hang, orderPhotos, printYears, ratio, wallsFor } from "../src/lib/galleryLayout.ts";
import { frameDesigns, readGalleryStyle } from "../src/lib/galleryStyle.ts";

const landscape = {width:3,height:2};
const portrait = {width:2,height:3};
const fish = Array.from({length:3},()=>({...landscape,group:"Clownfish"}));
const birds = [portrait,landscape,portrait,portrait].map(p=>({...p,group:"Birds"}));

test("date sorting keeps ties stable, leaves missing dates last and preserves gallery order",()=>{
  const first = {date:"2018-01-01"}, tie = {date:"2018-01-01"}, later = {date:"2018-10-02"};
  const newest = {date:"2023-02-01"}, unknown = {}, other = {};
  const photos = [unknown,first,later,other,newest,tie];
  assert.deepEqual(orderPhotos(photos,"newest"),[newest,later,first,tie,unknown,other]);
  assert.deepEqual(orderPhotos(photos,"oldest"),[first,tie,later,newest,unknown,other]);
  assert.deepEqual(orderPhotos(photos,"gallery"),[unknown,first,later,other,newest,tie]);
});

test("wall titles show a year or a range only when capture dates are known",()=>{
  const a = {date:"2019-07-17"}, b = {date:"2018-12-04"}, c = {date:"2019-07-18"};
  assert.equal(printYears([a]),"2019");
  assert.equal(printYears([a,c]),"2019");
  assert.equal(printYears([a,b,c]),"2018–2019");
  assert.equal(printYears([{}]),"");
  assert.equal(printYears([a,{}]),"");
});

test("the first member of each group sets the wall order within a collection",()=>{
  const all = [portrait,...fish.slice(0,1),birds[0],landscape,...fish.slice(1),...birds.slice(1)];
  assert.deepEqual(wallsFor(all),[[portrait],fish,birds,[landscape]]);
  assert.deepEqual(wallsFor(birds),[birds]);
  assert.deepEqual(wallsFor([fish[0],landscape]),[[fish[0]],[landscape]]);
});

test("frames fit, never overlap, and preserve the whole photograph with or without a mat",()=>{
  for (const photos of [fish,birds,[portrait],[landscape]]) {
    for (const [w,h] of [[1400,700],[350,590],[300,150],[625,300],[110,80]]) {
      for (const framed of [true,false]) {
        const boxes = hang(photos,w,h,framed);
        assert.equal(boxes.length,photos.length);
        boxes.forEach(({left,top,width,height,mat},i)=>{
          assert.ok(left>=-1e-6 && top>=-1e-6 && left+width<=w+1e-6 && top+height<=h+1e-6);
          assert.ok(width>0 && height>0);
          assert.equal(mat>0,framed);
          assert.ok(Math.abs((width-2*mat)/(height-2*mat)-ratio(photos[i]))<1e-6);
          for (const b of boxes.slice(0,i)) {
            assert.ok(b.left+b.width<=left || b.top+b.height<=top);
          }
        });
      }
    }
  }
  assert.equal(new Set(hang(fish,1200,550,true).map(b=>b.top)).size,1);
  assert.equal(new Set(hang(fish,340,580,true).map(b=>b.top)).size,3);
});

test("the wall label sits beside or below the photos without entering the navigation gutters",()=>{
  for (const photos of [fish,birds,[portrait],[landscape],[{width:16,height:9}]]) {
    for (const [w,h,cw,ch] of [[1074,432,76,70],[350,560,58,53],[240,330,58,53],[750,180,48,44],[210,60,48,44]]) {
      for (const framed of [true,false]) {
        const {frames,left,top}=exhibition(photos,w,h,framed,cw,ch);
        assert.ok(left>=0 && top>=0 && left+cw<=w+1e-6 && top+ch<=h+1e-6);
        for (const b of frames) {
          assert.ok(b.width>0 && b.height>0);
          assert.ok(b.left+b.width<=left || b.top+b.height<=top);
        }
      }
    }
  }
  const wide=exhibition([portrait],1074,432,false,76,70);
  assert.equal(wide.frames[0].height,432);
  assert.equal(wide.top+70,432);
  const narrow=exhibition([landscape],350,560,false,58,53);
  assert.equal(narrow.left+58,350);
  assert.ok(narrow.top>narrow.frames[0].top+narrow.frames[0].height);
});

test("every frame design preserves its proportions from the gallery through a group to a close-up",()=>{
  const photos = [portrait,landscape,...fish,...birds,{width:16,height:9}];
  for (const design of Object.values(frameDesigns)) {
    for (const width of [280,351,640,1250]) {
      const frames = galleryFrames(photos,width,10,design.mat);
      assert.equal(frames.length,photos.length);
      const group = exhibition(photos,width,550,true,58,53,design.mat).frames;
      frames.forEach(({width:value,mat},i)=>{
        assert.ok(mat>0 && value>2*mat && value<=width);
        const [single] = exhibition([photos[i]],width,550,true,58,53,design.mat).frames;
        for (const frame of [group[i],single]) {
          assert.ok(Math.abs(mat/value - frame.mat/frame.width)<1e-6);
          const h = frame.height-2*frame.mat;
          assert.ok(Math.abs(frame.mat/h - design.mat)<1e-6);
          assert.ok(Math.abs((frame.width-2*frame.mat)/h - ratio(photos[i]))<1e-6);
        }
      });
    }
  }
});

test("the gallery opens with black frames on graphite under spotlights",()=>{
  const defaults = {frame:"black",framed:true,wall:"#272830",light:"spot",lit:true};
  const chalk = {...defaults,wall:"#e6e5e3",light:"soft"};
  assert.deepEqual(readGalleryStyle(null),defaults);
  assert.deepEqual(readGalleryStyle(JSON.stringify(chalk),true),defaults);
  assert.deepEqual(readGalleryStyle(JSON.stringify(chalk)),chalk);
});

test("saved styles retain the last frame and lighting when both are switched off",()=>{
  const style = {frame:"float",framed:false,wall:"#243852",light:"spot",lit:false};
  assert.deepEqual(readGalleryStyle(JSON.stringify(style)),style);
  assert.deepEqual(readGalleryStyle(JSON.stringify(style),true),style);
  const defaults = readGalleryStyle(null);
  assert.deepEqual(readGalleryStyle("{"),defaults);
  for (const bad of [{frame:"unknown"},{light:"toString"},{wall:"invalid"},{lit:"true"},{framed:null}]) {
    assert.deepEqual(readGalleryStyle(JSON.stringify({...style,...bad})),defaults);
  }
});

test("mixed formats share straight, centred rows with consistent mats and gaps",()=>{
  const photos = [portrait,{width:16,height:9},landscape,portrait,...fish,...birds];
  for (const width of [280,350,640,1100,1450]) {
    const gap = Math.max(17,width*.03);
    const frames = galleryFrames(photos,width,gap);
    let rowStart = 0;
    frames.forEach(({left,width:w,mat},i)=>{
      const previous = frames[i-1];
      if (previous && left <= previous.left) rowStart = i;
      const first = frames[rowStart];
      assert.ok(left>=-1e-6 && left+w<=width+1e-6);
      assert.equal(mat,first.mat);
      const printHeight = (w-2*mat)/ratio(photos[i]);
      assert.ok(Math.abs(printHeight - (first.width-2*first.mat)/ratio(photos[rowStart]))<1e-6);
      if (i>rowStart) assert.ok(Math.abs(left-previous.left-previous.width-gap)<1e-6);
      if (!frames[i+1] || frames[i+1].left<=left) {
        assert.ok(Math.abs(width-left-w-first.left)<1e-6);
      }
    });
  }
});

test("a short collection wraps on phones and hangs in a single row on desktop",()=>{
  const small = galleryFrames(fish,310,17);
  assert.ok(small.every(frame=>frame.width>140));
  const large = galleryFrames(fish,1100,34);
  assert.ok(large.every(frame=>frame.mat===large[0].mat));
  assert.ok(large[0].left < large[1].left && large[1].left < large[2].left);
});
