export type Box = { x:number; y:number; width:number; height:number };
export type Direction = "h" | "j" | "k" | "l";
export type Splits = Map<string,number>;
type Tile = Box & { row:number; col:number; rows:number; cols:number };
export const minWidth = 300, minHeight = 200;
export const clamp = (n:number, min:number, max:number) => Math.max(min,Math.min(n,max));

const gutter = (w:number,h:number) => clamp(Math.round(Math.min(w,h)*.014),6,12);

// Each track includes its leading gutter. A shared edge is stored as a fraction
// of the workspace, so resizing the browser preserves the user's proportions.
function tracks(length:number, gap:number, count:number, minimum:number, axis:string, splits:Splits) {
  const span = length-gap;
  const edges = [0];
  for (let i=1; i<count; i++) {
    const ratio = splits.get(axis+count+":"+i) ?? i/count;
    edges.push(clamp(Math.round(span*ratio),edges[i-1]+minimum+gap,span-(count-i)*(minimum+gap)));
  }
  edges.push(span);
  return edges;
}

/** Return as many usable tiles as fit. Short rows share all the available width. */
export function tiles(w:number, h:number, count:number, stacked=false, splits:Splits=new Map()):Tile[] {
  if (!count || !w || !h) return [];
  const gap = gutter(w,h);
  const maxCols = Math.max(1,Math.floor((w-gap)/(minWidth+gap)));
  const maxRows = Math.max(1,Math.floor((h-gap)/(minHeight+gap)));
  const n = Math.min(count,maxCols*maxRows);
  const preferred = n===2 && stacked ? 1 : n===3 ? 3 : Math.ceil(Math.sqrt(n));
  const cols = clamp(preferred,Math.ceil(n/maxRows),maxCols);
  const rows = Math.ceil(n/cols);
  const ys = tracks(h,gap,rows,minHeight,"y",splits);
  const result:Tile[] = [];
  for (let row=0;row<rows;row++) {
    const inRow = Math.ceil((n-result.length)/(rows-row));
    const xs = tracks(w,gap,inRow,minWidth,"x",splits);
    for (let col=0;col<inRow;col++) {
      result.push({
        x:xs[col]+gap, y:ys[row]+gap, width:Math.max(1,xs[col+1]-xs[col]-gap),
        height:Math.max(1,ys[row+1]-ys[row]-gap), row,col,rows,cols:inRow
      });
    }
  }
  return result;
}

/** Only internal edges can change size. Matching rows share a divider. */
export function resizeTile(box:Tile, edge:string, dx:number, dy:number, w:number, h:number, splits:Splits) {
  const gap = gutter(w,h);
  const {x,y,width,height,col,row,cols,rows} = box;
  if (edge.includes("w") && col>0) splits.set("x"+cols+":"+col,(x-gap+dx)/(w-gap));
  if (edge.includes("e") && col+1<cols) splits.set("x"+cols+":"+(col+1),(x+width+dx)/(w-gap));
  if (edge.includes("n") && row>0) splits.set("y"+rows+":"+row,(y-gap+dy)/(h-gap));
  if (edge.includes("s") && row+1<rows) splits.set("y"+rows+":"+(row+1),(y+height+dy)/(h-gap));
}

/** Match the nearest tile on the requested side, including across unequal rows. */
export function neighbor(grid:Tile[], index:number, key:Direction) {
  const from = grid[index];
  if (!from) return -1;
  const horizontal = key==="h" || key==="l";
  const step = key==="h" || key==="k" ? -1 : 1;
  let best = -1, distance = Infinity;
  grid.forEach((box,i)=>{
    if (horizontal ? box.row!==from.row || box.col!==from.col+step : box.row!==from.row+step) return;
    const offset = Math.abs(box.x+box.width/2-from.x-from.width/2);
    if (offset < distance) { best=i; distance=offset; }
  });
  return best;
}
