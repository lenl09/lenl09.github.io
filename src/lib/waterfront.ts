/** Original low-resolution Toronto waterfront. Cache scenery, then animate only the small details. */
export function waterfront(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const screen = canvas.getContext("2d")!;
  const scene = document.createElement("canvas");
  const backdrop = scene.getContext("2d")!;
  let c = backdrop;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const round = Math.round;
  let seed = 23;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const n = (limit: number) => Math.floor(rand() * limit);
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), round(w), round(h));
  }
  function line(x: number, y: number, a: number, b: number, color: string, thickness = 1) {
    const length = Math.ceil(Math.max(Math.abs(a-x), Math.abs(b-y))) || 1;
    for (let i = 0; i <= length; i++) {
      rect(x + (a-x)*i/length, y + (b-y)*i/length, thickness, thickness, color);
    }
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    const r = Math.max(1,round(ry));
    for (let row = -r; row <= r; row++) {
      const span = round(rx * Math.sqrt(1 - (row / (r + .3)) ** 2));
      rect(x-span, y+row, span*2+1, 1, color);
    }
  }
  function wash(top: number, bottom: number, stops: string[]) {
    const gradient = c.createLinearGradient(0,top,0,bottom);
    stops.forEach((color,i) => gradient.addColorStop(i / (stops.length-1),color));
    c.fillStyle = gradient;
    c.fillRect(0,0,c.canvas.width,bottom);
  }
  function paint() {
    // Fixed artboard: resizing changes only framing, never the random sequence.
    const w = canvas.width = scene.width = 640;
    const h = canvas.height = scene.height = 360;
    const size = h, base = 0, shore = 236;
    const moonX = 563, moonY = 108, radius = 31;
    const towerX = 484, scale = size / 338;
    const stars: number[][] = [], waves: number[][] = [], petals: number[][] = [];
    c = backdrop;
    wash(base,shore,["#171735","#332960","#675092","#b06b9c","#f38e92","#ffbc8d","#ffcf99"]);
    const glow = c.createRadialGradient(moonX,moonY,radius*.6,moonX,moonY,radius*3.8);
    glow.addColorStop(0,"#ffce9caa"); glow.addColorStop(.4,"#ff9c853b"); glow.addColorStop(1,"#ff9e9400");
    c.fillStyle = glow;
    c.fillRect(0,0,w,shore);
    for (let i=0;i<w*.5;i++) {
      const x=n(w),y=base+n(size*.44);
      rect(x,y,1,1,["#fff3dcaa","#ffa89788","#ffefce55"][n(3)]);
      if (i%8===0) stars.push([x,y,rand()*6]);
    }
    oval(moonX,moonY,radius,radius,"#ffcf9c");
    oval(moonX-1,moonY-1,radius-1,radius-1,"#ffeaba");
    for(let i=0;i<28;i++){
      const dx=n(radius*1.45)-radius*.72,dy=n(radius*1.4)-radius*.7;
      if (dx*dx+dy*dy<radius*radius*.68) oval(moonX+dx,moonY+dy,1+n(4),n(2),"#ffd79e6b");
    }

    // Stair-stepped bands of cloud, lit from below.
    function cloud(x: number, y: number, span: number, ink: string, edge: string) {
      const depth=round(span*.09);
      for(let i=0;i<12;i++){
        const dx=rand();
        const rise=round((1-Math.abs(dx-.5)*2)*depth*rand());
        rect(x+dx*span*.8,y-rise,span*(.1+rand()*.23),rise+1,ink);
      }
      rect(x,y,span,1,edge);
      rect(x+span*.38,y+2,span*.7,1,edge);
      rect(x-span*.08,y+1,span*.2,1,edge);
    }
    for(let i=0;i<w/34;i++){
      const f=rand();
      cloud(n(w)-23,base+size*(.16+.38*f), 25+n(75), f<.36?"#63478388":"#c26b9888", f<.36?"#e48ba68c":"#ffd19f96");
    }
    cloud(moonX-radius*1.3,moonY+radius*.7,radius*2.6,"#ffa69178","#ffcdadcc");
    for(let i=0;i<w/7;i++) rect(n(w),shore-n(size*.25),n(19),1,"#ffe3af5c");

    // The harbour reflects the sky in narrow horizontal bands.
    const lake = c.createLinearGradient(0,shore,0,h);
    ["#ffac86","#b07199","#634d8b","#363566","#151932"].forEach((color,i)=>lake.addColorStop(i/4,color));
    c.fillStyle=lake;
    c.fillRect(0,shore,w,h-shore);

    function building(x: number, bottom: number, bw: number, bh: number, layer: number) {
      const body=["#b26686","#684a78","#332956","#191b3a"][layer];
      const rim=["#ec9093","#98557e","#5d4472","#37305b"][layer];
      const top=bottom-bh;
      rect(x,top,bw,bh,body);
      rect(x+bw*.73,top,Math.max(1,bw*.27),bh,rim);
      if (rand()>.43) rect(x+1,top-2,bw*.6,2,body);
      if (bh>size*.13 && rand()>.35) {
        rect(x+2,top-7,1,7,body);
        rect(x+2,top-7,1,1,"#ff7b77");
      }
      if (layer<1) return;
      const panes = ["#ffbd88","#ffad93","#ffdf95","#a087b0","#9c8dd0"];
      const spacing=layer===1 ? 2 : 3;
      for (let i=1; i<bw-1;i+=spacing) {
        for(let j=2;j<bh-1;j+=3) {
          if(rand()<.31) rect(x+i,top+j,1+n(2),1,panes[n(panes.length)]);
        }
      }
      const reflection = bh*(.35+rand()*.66);
      for (let j=0;j<reflection;j++) {
        const sx=x+n(6)-3;
        rect(sx,shore+j,bw+n(4)-2,1,body+"9c");
        if (rand()<.32) rect(sx+n(bw),shore+j,n(4),1,"#ffca9688");
      }
    }
    for(let layer=0;layer<3;layer++){
      for(let x=-4;x<w;) {
        const bw=round((5+n(9))*scale)+1;
        const skyline= Math.exp(-Math.pow((x-towerX)/(.17*w),2));
        const bh=round(size*(.04+rand()*(.06+skyline*.11)));
        building(x,shore,bw,bh,layer);
        x+=bw+n(2);
      }
    }
    // Distinctive stepped rooflines, tower antenna and observation deck.
    const tower="#241d43";
    const tx=(v:number)=>towerX+round(v*scale);
    const ty=(v:number)=>shore-round(v*scale);
    for (const [x,bw,bh] of [[-42,13,77],[-25,10,65],[24,12,80],[39,10,90],[51,14,65],[102,8,48]]) {
      building(tx(x),shore,round(bw*scale),round(bh*scale),2);
    }
    rect(towerX,ty(165),1,round(166*scale),tower);
    for(let v=120;v<158;v+=6)rect(towerX,ty(v),1,Math.max(1,3*scale),"#ff8766");
    line(tx(-5),shore,towerX,ty(125),tower,2);
    line(tx(6),shore,towerX,ty(125),tower,2);
    for(let v=0;v<120;v++){
      const a=tx(-5+v*.042);
      rect(a,ty(v),towerX-a+2,2,tower);
      rect(towerX+2,ty(v),1,1,"#f59589");
    }
    oval(towerX,ty(133),1.6*scale,2*scale,tower);
    oval(towerX,ty(108),6.8*scale,5*scale,tower);
    oval(towerX,ty(110),7.2*scale,2.5*scale,"#402651");
    rect(tx(-6),ty(110),round(13*scale),1,"#ff927d");
    for(let i=-5;i<7;i+=2)rect(tx(i),ty(107),1,1,"#ffda9b");
    for(let x=0;x<w;){
      const bw=round((7+n(14))*scale)+1;
      building(x,shore,bw,round(size*(.01+.07*rand())),3);
      x+=bw;
    }
    oval(tx(-29),ty(7),21*scale,12*scale,"#f59389");
    oval(tx(-29),ty(6),21*scale,12*scale,tower);
    rect(tx(-51),ty(9),44*scale,9*scale,tower);
    rect(0,shore-2,w,3,"#201d42");
    for(let x=1;x<w;x+=2+n(4)){
      rect(x,shore-2-n(2),1+n(3),1,"#ffca89");
    }
    for(let i=0;i<w*2.7;i++){
      const x=n(w),y=shore+1+n(h-shore-1);
      rect(x,y,1+n(12),1,rand()<.48?"#3226524f":"#fba4bb38");
    }
    for(let i=0;i<210;i++){
      const d=rand();
      const x=moonX+(rand()-.5)*radius*(.85+2*d);
      const y=shore+1+round(d*size*.215);
      rect(x,y,1+n(10),1,rand()<.6?"#ffb68499":"#ffddb88c");
      if (i%4===0) waves.push([x,y,rand()*6]);
    }

    // Overhanging branches with clusters of flowers and windblown petals.
    function bough(x: number,y: number,angle: number,len: number,depth: number) {
      const endX=x+Math.cos(angle)*len,endY=y+Math.sin(angle)*len;
      line(x,y,endX,endY,"#19152f",1+Math.floor(depth*depth*.35));
      if (depth===0) {
        for (let i=0;i<24;i++){
          const a=n(17)-8,b=n(13)-6;
          const tint=["#322042","#492348","#682e54","#874060","#dd7083","#ff9e98"];
          rect(endX+a,endY+b,n(5)+1,1+n(3),tint[Math.min(5,Math.max(0,round(rand()*2+b*.36+1)))]);
        }
      } else {
        bough(endX,endY,angle-.22-rand()*.47,len*.69,depth-1);
        bough(endX,endY,angle+.28+rand()*.38,len*.78,depth-1);
      }
    }
    {
      bough(w+8,round(size*.15),3.34,w*.064,4);
      bough(w+6,round(size*.14),2.43,w*.026,3);
      bough(-7,round(size*.24),-.9,w*.06,4);
      for(let i=0;i<14;i++)petals.push([rand(),rand(),rand()*6]);
    }
    // Composite the rail and cat after the moving reflections and falling petals.
    const foreground = document.createElement("canvas");
    foreground.width = w;
    foreground.height = h;
    c = foreground.getContext("2d")!;
    const rail=base+round(size*.858);
    const night="#0c1026";
    const catX=543;
    const unit=Math.max(1,round(size/217));
    for (let x=catX-42*unit;x<w;x+=round(70*unit)) {
      rect(x,rail,5*unit,h-rail,night);
      rect(x-1,rail-2,5*unit+2,3,"#211931");
    }
    for(let x=catX-42*unit;x>0;x-=70*unit)rect(x,rail,5*unit,h-rail,night);
    rect(0,rail,w,5*unit,night);
    rect(0,rail,w,1,"#b07389");
    rect(0,rail+18*unit,w,2*unit,night);
    for(let i=0;i<w*1.2;i++){
      const x=n(w),length=rand()*size*.16*(.45+Math.abs(x/w-.5));
      if(Math.abs(catX-x)<34*unit) continue;
      line(x,h,x+n(12)-6,h-length,night,1+n(2));
      if(rand()<.14)oval(x,h-length,2,1,rand()<.3?"#9e506d":night);
    }
    // Sushi sits on the rail. Only the tail and the occasional blink move.
    const cat=[
      "   ##         ##  ",
      "   ###       ###  ",
      "   #############  ",
      "   #############  ",
      "  ############### ",
      "  ############### ",
      "  ############### ",
      "  ############### ",
      "   #############  ",
      "    ###########   ",
      "     #########    ",
      "     #########    ",
      "    ###########   ",
      "    ###########   ",
      "   #############  ",
      "   #############  ",
      "  ############### ",
      "  ############### ",
      "  ############### ",
      "  ############### ",
      "   #############  ",
    ];
    cat.forEach((row,j)=>{
      const y=rail+(j-cat.length)*unit;
      rect(catX+(row.indexOf("#")-9)*unit-1,y,unit,unit,"#e69687");
      for(let k=0;k<row.length;k++)if(row[k]==="#")rect(catX+(k-9)*unit,y,unit,unit,night);
    });
    rect(catX-5*unit,rail-11*unit,11*unit,unit,"#d56468");
    rect(catX-3*unit,rail-10*unit,unit*2,unit*2,"#ffb97f");

    c = screen;
    return (seconds:number) => {
      c.drawImage(scene,0,0);
      for (const [x,y,p] of stars) {
        const light=Math.sin(seconds*1.6+p);
        if(light>.7)rect(x,y,1,1,"#fff2d9");
        if(light>.98){rect(x-1,y,3,1,"#ffebcebb");rect(x,y-1,1,3,"#ffe9cbbb");}
      }
      rect(towerX,ty(165),1,1,Math.sin(seconds*3)>.3?"#fff2a7":"#ff715c");
      const streak=(seconds%13)/1.4;
      if(streak<1){
        const x=w*(.82-.21*streak),y=base+size*(.08+.18*streak);
        for(let i=0;i<22;i++)rect(x+i,y-i*.46,1,1,i<3?"#fff7da":i<11?"#ffe1e4aa":"#ffe1e444");
      }
      for (const [x,y,p] of waves) {
        const t=seconds*1.9+p;
        rect(x+3*Math.sin(t),y,4+3*Math.cos(t),1,"#ffe6b588");
      }
      for(const [x,y,p] of petals){
        const a=(y+seconds*.082)%1;
        rect(w*(1-x*.17-.17*a)+6*Math.sin(p+a*17),h*(.08+a*.92),1+round(Math.abs(Math.sin(seconds+p))),1,"#ffacadaf");
      }
      c.drawImage(foreground,0,0);
      if(seconds%6.6<6.38){
        for(const dx of [-4,2])rect(catX+dx*unit,rail-16*unit,unit*2,unit*2,"#ffdea5");
      }
      let lastX=catX+5*unit,lastY=rail-4*unit;
      for(let j=1;j<=19;j++){
        const f=j/19;
        const x=catX+unit*(5+8*Math.sin(f*2.4)+5*f*f*Math.sin(seconds*1.6-f*2));
        const y=rail-4*unit+j*unit;
        line(lastX,lastY,x,y,night,unit*3);
        lastX=x;lastY=y;
      }
    };
  }
  const draw = paint();
  // Interpolate between a portrait crop below the window and the desktop composition.
  function frameScene() {
    const w = document.body.clientWidth, h = document.body.clientHeight;
    const t = Math.min(1,Math.max(0,(w-640)/320));
    const mobileHeight = Math.min(w*.99,Math.max(w*.45,h-460));
    const height = mobileHeight*(1-t) + Math.min(h,w*.76)*t;
    const width = Math.max(w, height*640/360);
    const tower = w*(.48 + .276*t);
    canvas.style.width = width+"px";
    canvas.style.height = height+"px";
    canvas.style.left = Math.min(0, Math.max(w-width, tower-width*484/640))+"px";
  }
  frameScene();
  draw(reduced.matches ? 4 : performance.now()/1000);
  let frame = 0;
  let last = -Infinity;
  function animate(now: number) {
    if(now-last > 75) {
      draw(now/1000);
      last=now;
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (reduced.matches) draw(4);
    else if (!document.hidden) frame = requestAnimationFrame(animate);
  }
  const observer = new ResizeObserver(frameScene);
  observer.observe(document.body);
  reduced.addEventListener("change", sync, {signal});
  document.addEventListener("visibilitychange", sync, {signal});
  signal.addEventListener("abort", () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  }, {once:true});
  sync();
}
