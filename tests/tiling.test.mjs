import test from "node:test";
import assert from "node:assert/strict";
import { tiles, neighbor, resizeTile, minWidth, minHeight } from "../src/lib/tiling.ts";

function checkGrid(grid,w,h) {
  const gap=grid[0].x;
  assert.equal(grid[0].y,gap);
  for (const [i,b] of grid.entries()) {
    assert.ok(b.width>=Math.min(minWidth,w-2*gap) && b.height>=Math.min(minHeight,h-2*gap));
    assert.equal(b.col ? grid[i-1].x+grid[i-1].width+gap : gap,b.x);
    if (b.col===b.cols-1) assert.equal(b.x+b.width+gap,w);
    if (b.row===b.rows-1) assert.equal(b.y+b.height+gap,h);
    if (b.row && !b.col) assert.equal(grid[i-1].y+grid[i-1].height+gap,b.y);
    for (const a of grid.slice(0,i)) {
      assert.ok(a.x+a.width+gap<=b.x || a.y+a.height+gap<=b.y);
    }
  }
}

test("full-height halves and thirds, full-width stacks, then quarters",()=>{
  const w=1440,h=1014;
  for (const n of [1,2,3,4]) {
    const grid=tiles(w,h,n);
    checkGrid(grid,w,h);
    assert.equal(grid.length,n);
    assert.equal(grid[0].cols,n===4?2:n);
    assert.equal(grid[0].rows,n===4?2:1);
    for (const b of grid) {
      assert.ok(Math.abs(grid[0].width-b.width)<=1);
      assert.ok(Math.abs(grid[0].height-b.height)<=1);
    }
  }
  const stack=tiles(w,h,2,true);
  checkGrid(stack,w,h);
  assert.equal(stack[0].rows,2);
});

test("odd window counts and narrow viewports leave no holes or overlapping tiles",()=>{
  for (const [w,h] of [[1280,674],[1921,1001],[940,631],[755,510],[390,802],[320,415],[590,285]]) {
    for (let n=1;n<=9;n++) {
      const grid=tiles(w,h,n);
      checkGrid(grid,w,h);
      assert.ok(grid.length<=n);
      if (w>=1280) assert.equal(grid.length,n);
    }
  }
  assert.equal(tiles(390,802,2)[0].rows,2);
  assert.equal(tiles(390,802,8).length,3);
  assert.deepEqual(tiles(1280,674,0),[]);
});

test("dragging an internal corner resizes neighbors and keeps proportions across resizes",()=>{
  const splits=new Map();
  const w=1280,h=810;
  const grid=tiles(w,h,4);
  resizeTile(grid[0],"se",100,75,w,h,splits);
  const changed=tiles(w,h,4,false,splits);
  checkGrid(changed,w,h);
  assert.equal(changed[0].width,grid[0].width+100);
  assert.equal(changed[1].height,grid[1].height+75);
  assert.equal(changed[2].width,changed[0].width);
  assert.equal(changed[3].height,grid[3].height-75);
  const scaled=tiles(1760,1080,4,false,splits);
  checkGrid(scaled,1760,1080);
  assert.ok(Math.abs(scaled[0].width/1760-changed[0].width/w)<.01);
  resizeTile(grid[3],"nw",5000,-5000,w,h,splits);
  checkGrid(tiles(w,h,4,false,splits),w,h);
});

test("directional focus and swapping follow the visible neighbors",()=>{
  const four=tiles(1280,674,4);
  assert.equal(neighbor(four,0,"l"),1);
  assert.equal(neighbor(four,0,"j"),2);
  assert.equal(neighbor(four,3,"k"),1);
  assert.equal(neighbor(four,3,"h"),2);
  assert.equal(neighbor(four,1,"l"),-1);
  const five=tiles(1280,674,5);
  assert.equal(neighbor(five,2,"j"),4);
  assert.equal(neighbor(five,3,"k"),0);
});
