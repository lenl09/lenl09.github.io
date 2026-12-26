import type { CollectionEntry } from "astro:content";
import { frameDesigns } from "./galleryStyle.ts";

export type Photo = CollectionEntry<"photography">["data"]["photos"][number];
export const ratio = (p:Photo) => p.width / p.height;

// The catalogue uses ISO dates. Keep ties in catalogue order and undated
// photographs at the end in either direction.
export function orderPhotos(photos:Photo[], order:string) {
  if (order!=="oldest" && order!=="newest") return photos;
  return [...photos].sort((a,b)=>{
    if (!a.date || !b.date) return Number(!!b.date)-Number(!!a.date);
    return order==="oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
  });
}

export function printYears(prints:Photo[]) {
  if (!prints.length || prints.some(p=>!p.date)) return "";
  const years = prints.map(p=>p.date!.slice(0,4)).sort();
  const last = years[years.length-1];
  return years[0]===last ? last : years[0]+"–"+last;
}

// A group occupies the position of its first photograph in the filtered gallery.
export function wallsFor(photos:Photo[]) {
  const walls:Photo[][] = [];
  const groups = new Map<string, Photo[]>();
  for (const photo of photos) {
    const existing = photo.group && groups.get(photo.group);
    if (existing) existing.push(photo);
    else {
      const wall = [photo];
      walls.push(wall);
      if (photo.group) groups.set(photo.group,wall);
    }
  }
  return walls;
}

// Hang each row on a common top and bottom line. Use each mount's outer
// aspect ratio so mixed formats fit without cropping a photograph.
export function galleryFrames(photos:Photo[], width:number, gap:number, matRatio:number=frameDesigns.black.mat) {
  const target = Math.max(160, Math.min(355, width * .16 + 44));
  // Score short rows at the height they'll actually use. Otherwise one
  // oversized last print can force the whole collection into a tiny row.
  const maxHeight = target*1.35;
  const spans = photos.map(p=>(ratio(p) + 2*matRatio) / (1+2*matRatio));
  // Balance the rows together so the last print doesn't fill the entire width.
  const cost = [0], breaks:number[] = [];
  for (let end=1; end<=photos.length; end++) {
    let sum = 0;
    cost[end] = Infinity;
    for (let start=end-1; start>=0; start--) {
      sum += spans[start];
      const height = Math.min((width - (end-start-1)*gap) / sum, maxHeight);
      const score = cost[start] + (height-target)**2;
      if (score < cost[end]) {
        cost[end] = score;
        breaks[end] = start;
      }
      if (height < target * .5) break;
    }
  }
  const frames:{left:number; width:number; mat:number}[] = [];
  for (let end=photos.length; end>0; end=breaks[end]) {
    const start = breaks[end];
    const sum = spans.slice(start,end).reduce((n,p)=>n+p,0);
    const available = width-(end-start-1)*gap;
    const height = Math.min(available/sum, maxHeight);
    const mat = height * matRatio / (1+2*matRatio);
    let left = (available-height*sum)/2;
    for (let i=start; i<end; i++) {
      frames[i] = {left, width:height*spans[i], mat};
      left += frames[i].width+gap;
    }
  }
  return frames;
}

// Try different numbers of frames per row. Give every print the same height,
// preserving its aspect ratio and an equal mat on all four sides.
export function hang(photos:Photo[], width:number, height:number, framed:boolean, matRatio:number=frameDesigns.black.mat) {
  const gap = Math.min(width,height) * (framed ? .078 : .052);
  const mat = framed ? matRatio : 0;
  const spans = photos.map(p=>ratio(p)+2*mat);
  let best = 0, columns = 1;
  for (let cols=1; cols<=photos.length; cols++) {
    const rows = Math.ceil(photos.length/cols);
    let size = (height - (rows-1)*gap) / rows / (1+2*mat);
    for (let i=0; i<photos.length; i+=cols) {
      const row = spans.slice(i,i+cols);
      size = Math.min(size,(width - (row.length-1)*gap)/row.reduce((a,b)=>a+b));
    }
    if (size>=best) { best=size; columns=cols; }
  }
  const h = best*(1+2*mat);
  const rows = Math.ceil(photos.length/columns);
  const top = (height - (rows*h + (rows-1)*gap))/2;
  let left = 0;
  return spans.map((span,i)=>{
    if (i%columns===0) {
      const row = spans.slice(i,i+columns);
      left = (width - best*row.reduce((a,b)=>a+b) - (row.length-1)*gap)/2;
    }
    const frame = { left, top:top+Math.floor(i/columns)*(h+gap), width:best*span, height:h, mat:best*mat };
    left += frame.width + gap;
    return frame;
  });
}

// Anchor the small label beside the lower right corner. On a narrow wall
// it hangs just underneath. Opening the label never affects this layout.
export function exhibition(photos:Photo[], width:number, height:number, framed:boolean,
                           cardWidth:number, cardHeight:number, matRatio:number=frameDesigns.black.mat) {
  const gap = Math.min(22,Math.max(9,width*.018));
  // Keep the prints centered and leave the side gutters free for navigation.
  // Compare both hangings by print height, which is uniform within each wall.
  const reserve = cardWidth+gap;
  const beside = hang(photos,Math.max(1,width-2*reserve),height,framed,matRatio);
  // Allow for the frame's cast shadow when the label hangs underneath.
  const belowGap = framed ? Math.max(gap, Math.min(36,height*.055)) : gap;
  const under = height>cardHeight+belowGap ? hang(photos,width,height-cardHeight-belowGap,framed,matRatio) : [];
  const below = under.length>0 && under[0].height>beside[0].height;
  const frames = below ? under : beside;
  if (!below) for (const frame of frames) frame.left += reserve;
  const right = Math.max(...frames.map(b=>b.left+b.width));
  const bottom = Math.max(...frames.map(b=>b.top+b.height));
  return {
    frames,
    left:below ? Math.max(0,right-cardWidth) : right+gap,
    top:below ? bottom+belowGap : Math.max(0,bottom-cardHeight),
  };
}
