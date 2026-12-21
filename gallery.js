'use strict';
const $=s=>document.querySelector(s),space=$('#space'),grid=$('#grid'),toggle=$('#toggle'),
 viewer=$('dialog'),frame=$('#frame'),veil=$('#veil');
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected=null,closing=false;
const rings=[3,7,10,12,13,10,7,3];
const tilt=-.23,offsets=[-171.17,104.69,-20.11,2.16,10.31,-16,195.74,-119.84];
function basis(i){
 let row=0;
 while(i>=rings[row])i-=rings[row++];
 const lon=(offsets[row]+360*i/rings[row])*Math.PI/180;
 const lat=[-78,-55,-33,-10,10,33,55,78][row]*Math.PI/180;
 const c=Math.cos(lon),s=Math.sin(lon),a=Math.cos(lat),b=Math.sin(lat);
 return [[c,0,-s],[-s*b,a,-c*b],[s*a,b,c*a]].map(v=>rotate(v,0,tilt));
}
function card(id,index,host){
 const b=document.createElement('button'),img=new Image();
 b.setAttribute('aria-label',id);
 img.alt=id;img.draggable=false;
 if(host===columns)img.loading='lazy';
 b.append(img);host.append(b);
 b.onclick=()=>openPhoto(b,index);
 return b;
}
// Measure the available width inside the scrollable gallery.
const columns=document.createElement('div');
grid.append(columns);
const lead=[1047,979,1382,1187,1025,1051,1275,1198,1087,1229,980,1452,1164,1039,1251,1494];
const order=lead.map(n=>archive.findIndex(([id])=>+id.slice(4)===n));
for(let i=0;i<54;i++){const j=i*17%54;if(!order.includes(j))order.push(j)}
for(let i=54;i<archive.length;i++)order.splice((i-54)*6+2,0,i);
const photos=order.map((index,i)=>{
 const [id,w,h]=archive[index],b=card(id,index,space),g=card(id,index,columns);
 g.style.aspectRatio=w+" / "+h;
 g.firstChild.src='small/'+id+'.webp';
 b.firstChild.src=g.firstChild.src;
 return {id,b,g,index,slot:i,ratio:w/h,axes:basis(i)};
});
// Position each image after the shortest column's last bottom edge.
function masonry(width,gap){
 const count=clamp(Math.floor((width+gap)/(185+gap)),1,6);
 const col=(width-gap*(count-1))/count;
 const bottoms=Array(count).fill(0);
 for(const {g,ratio} of photos){
  const k=bottoms.indexOf(Math.min(...bottoms));
  const height=col/ratio;
  g.style.width=col+'px';
  g.style.height=height+'px';
  g.style.left=k*(col+gap)+'px';
  g.style.top=bottoms[k]+'px';
  bottoms[k]+=height+gap;
 }
 columns.style.height=(Math.max(...bottoms)-gap)+'px';
}
function arrangeGrid(){
 if(grid.hidden)return;
 const width=columns.getBoundingClientRect().width;
 if(width>0)masonry(width,clamp(innerWidth*.013,12,26));
}
if(typeof ResizeObserver!=='undefined'){
 let prior=0;
 new ResizeObserver(([entry])=>{
  if(entry.contentRect.width!==prior){
   prior=entry.contentRect.width;
   arrangeGrid();
  }
 }).observe(columns);
}
// Columns are the local right, down and outward unit vectors.
// Compose drag rotations in screen coordinates, even after a pole turns over.
function rotate([x,y,z],yaw,pitch){
 const a=x*Math.cos(yaw)+z*Math.sin(yaw),b=z*Math.cos(yaw)-x*Math.sin(yaw);
 return [a,y*Math.cos(pitch)+b*Math.sin(pitch),b*Math.cos(pitch)-y*Math.sin(pitch)];
}
function turn(dx,dy){
 for(const p of photos)p.axes=p.axes.map(v=>rotate(v,dx,dy));
 layout();
}
function radius(){return Math.max(1,Math.min(innerWidth*.45,(innerHeight-82)*.452))}
const hint=$('#hint');
let distance=0,outside=false,flight=false,quietUntil=0,burst=[];
const smooth=t=>t*t*(3-2*t);
const compare=new URLSearchParams(location.search).has('compare');
const shade=document.createElement('div');
shade.id='shade';
shade.setAttribute('aria-hidden','true');
space.before(shade);
const light=document.createElement('canvas');
light.id='contact';light.setAttribute('aria-hidden','true');
space.before(light);
const ctx=light.getContext('2d');
const params=new URLSearchParams(location.search);
let shadows=params.get('shadow')!=='off';
if(params.has('still')){
 document.body.classList.add('still');
 outside=params.get('still')==='out';
 distance=outside?8:0;
 space.inert=true;
}
// Signed separation of convex image planes in screen space.
function separation(a,b){
 let gap=-Infinity;
 for(const ring of [a,b])for(let i=0;i<4;i++){
  const [x,y]=ring[i],q=ring[(i+1)%4],dx=q[1]-y,dy=x-q[0],len=Math.hypot(dx,dy);
  if(len<.01)continue;
  const dot=p=>(p[0]*dx+p[1]*dy)/len;
  const A=a.map(dot),B=b.map(dot);
  gap=Math.max(gap,Math.min(...A)-Math.max(...B),Math.min(...B)-Math.max(...A));
  if(gap>0)return gap;
 }
 return gap;
}
function shadowPass(cards,R){
 shade.style.cssText='width:'+R*1.78+'px;height:'+R*.18+'px;top:calc(50% - 31px + '+R*1.005+'px);opacity:'+(shadows?smooth(clamp((distance-3)/5,0,1)):0);
 if(!shadows||!cards.length){light.hidden=true;return}
 light.hidden=false;
 if(light.width!==innerWidth||light.height!==innerHeight){light.width=innerWidth;light.height=innerHeight}
 ctx.clearRect(0,0,light.width,light.height);
 for(const a of cards){
  let amount=0;
  for(const b of cards){
   if(a.depth+.025>b.depth||a.maxX<b.minX||a.minX>b.maxX||a.maxY<b.minY||a.minY>b.maxY)continue;
   amount=Math.max(amount,smooth(clamp(-separation(a.poly,b.poly)/5,0,1)));
  }
  if(!amount)continue;
  ctx.save();
  ctx.shadowColor='rgba(40,34,27,'+(.195*amount*a.alpha)+')';
  ctx.shadowBlur=clamp(R*.055,12,32);ctx.shadowOffsetY=R*.021;
  ctx.fillStyle='#000';
  ctx.beginPath();for(const [x,y] of a.poly)ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  ctx.restore();
 }
 // Keep the shadows entirely behind the photographs.
 ctx.globalCompositeOperation='destination-out';
 for(const a of cards){ctx.beginPath();for(const [x,y] of a.poly)ctx.lineTo(x,y);ctx.closePath();ctx.fill()}
 ctx.globalCompositeOperation='source-over';
}

function layout(){
 const cards=[];
 const R=radius(),F=R*(1.22+.8475*Math.min(distance,8));
 const blend=smooth(clamp(distance/5,0,1));
 for(const {b,axes,ratio,slot} of photos){
  const [right,down,normal]=axes,[x,y,z]=normal;
  // A few foreground prints sit closer to the viewer inside.
  const lift=([6,14,24,27,42,49,58].includes(slot)? .32:0)*(1-smooth(clamp(distance,0,1)));
  const r=1-lift,depth=distance-z*r;
  // Cull the near plane before a tangent can cross the camera.
  b.hidden=depth<=.22;
  if(b.hidden)continue;
  const alpha=smooth(clamp((depth-.22)/(.36+.39*Math.max(z,0)),0,1));
  b.style.opacity=alpha;
  b.style.pointerEvents=alpha<.45?'none':'auto';
  const side=distance*z<r?-1:1;
  const matrix=[...right.map(n=>n*side),0,...down,0,...normal.map(n=>n*side),0,x*r*R,y*r*R,F-depth*R,1];
  const size=R*(ratio>1 ? .3234-.1694*blend : .29008-.15008*blend);
  b.style.width=size*Math.min(1,ratio)+'px';
  b.style.height=size/Math.max(1,ratio)+'px';
  b.style.zIndex=Math.round(2000+1000*z*r);
  b.style.transform='translate(-50%,-50%) perspective('+F+'px) matrix3d('+matrix.join(',')+')';
  if(shadows&&distance<.92&&alpha>.08){
   const w=size*Math.min(1,ratio)/2,h=size/Math.max(1,ratio)/2;
   const poly=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>{
    const f=F/(depth*R-u*right[2]-v*down[2]);
    return [innerWidth/2+f*(x*r*R+u*right[0]+v*down[0]),innerHeight/2-31+f*(y*r*R+u*right[1]+v*down[1])];
   });
   const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
   const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
   if(minX<innerWidth&&maxX>0&&minY<innerHeight&&maxY>0)cards.push({poly,depth,minX,maxX,minY,maxY,alpha:alpha*(1-smooth(distance/.92))});
  }
 }
 shadowPass(cards,R);
}
function fly(out){
 if(flight||drag||viewer.open||!grid.hidden||out===outside)return;
 const carryX=vx,carryY=vy;
 stop();flight=true;space.inert=true;toggle.disabled=hint.disabled=true;
 const start=performance.now(),duration=reduce?1:1160;
 let prev=0;
 function frameAt(t){
  const u=clamp((t-start)/duration,0,1);
  // One continuous camera path. Ease past the destination, then settle.
  const path=u<.72?smooth(u/.72):1;
  const spring=u<.52?0:Math.sin(Math.PI*(u-.52)/.48)**2;
  distance=out?8*path+.43*spring:8*(1-path)-.055*spring;
  const carry=reduce?0:110*(1-Math.exp(-u*duration/110));
  turn(carryX*(carry-prev),carryY*(carry-prev));prev=carry;
  if(u<1){requestAnimationFrame(frameAt);return}
  distance=out?8:0;outside=out;flight=false;space.inert=false;
  hint.textContent=out?'Внутрь шара':'Крути быстрее';
  hint.disabled=!out;toggle.disabled=false;
  document.querySelectorAll('#comparison button').forEach((b,i)=>b.setAttribute('aria-pressed',[!outside,outside,!shadows,shadows][i]));
  quietUntil=performance.now()+190;
  layout();
 }
 requestAnimationFrame(frameAt);
}
hint.onclick=()=>fly(false);
function fastGesture(dx,dy,t){
 burst=burst.filter(s=>t-s.t<=180);
 burst.push({dx,dy,t});
 const strength=items=>Math.hypot(items.reduce((a,s)=>a+s.dx,0),items.reduce((a,s)=>a+s.dy,0));
 const flick=burst.filter(s=>t-s.t<=105);
 return (burst.length>=3&&strength(burst)>=275)||
  (flick.length>=3&&strength(flick)>=220&&flick.some(s=>Math.hypot(s.dx,s.dy)>=32));
}
function wheel(e){
 if(!grid.hidden||viewer.open||e.ctrlKey||drag)return;
 e.preventDefault();
 const now=performance.now();
 if(flight||now<quietUntil){quietUntil=now+190;return}
 const factor=e.deltaMode===1?32:e.deltaMode===2?120:1;
 let dx=e.deltaX*factor,dy=e.deltaY*factor;
 const len=Math.hypot(dx,dy);
 if(!len)return;
 if(len>120){dx*=120/len;dy*=120/len}
 const gain=(outside?-1:1)*.00165;
 if(!raf)last=now;
 vx=clamp(vx+dx*gain/105,-.004,.004);
 vy=clamp(vy+dy*gain/105,-.004,.004);
 if(!outside&&fastGesture(dx,dy,now)){fly(true);return}
 if(reduce){turn(dx*gain,dy*gain);stop()}
 else if(!raf)raf=requestAnimationFrame(coast);
}
window.addEventListener('wheel',wheel,{passive:false});
let drag=null,vx=0,vy=0,raf=0,last=0,dragged=false;
function stop(){burst=[];cancelAnimationFrame(raf);raf=last=vx=vy=0}
function coast(t){
 const dt=Math.min(40,t-last),fall=Math.exp(-dt/105);
 turn(vx*105*(1-fall),vy*105*(1-fall));
 vx*=fall;vy*=fall;last=t;
 if(Math.hypot(vx,vy)>.00003)raf=requestAnimationFrame(coast);else stop();
}
space.onpointerdown=e=>{
 if(flight||e.button!==0||drag||viewer.open||!grid.hidden)return;
 stop();dragged=false;
 const target=e.target.closest('button')||space;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,target};
 if(target.hasPointerCapture?.(e.pointerId)===false && e.isTrusted)target.setPointerCapture(e.pointerId);
 space.classList.add('grabbing');
};
space.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const x=e.clientX-drag.x,y=e.clientY-drag.y;
 if(!dragged&&Math.hypot(x,y)<5)return;
 if(!x&&!y)return;
 dragged=true;
 const dt=Math.max(8,e.timeStamp-drag.t),k=(outside?1.15:-.82)/radius();
 vx=clamp(x*k/dt,-.003,.003);vy=clamp(y*k/dt,-.003,.003);
 turn(x*k,y*k);
 drag.x=e.clientX;drag.y=e.clientY;drag.t=e.timeStamp;
};
function release(e){
 if(!drag||drag.id!==e.pointerId)return;
 if(e.type==='pointerup')space.onpointermove(e);
 const glide=dragged&&e.type==='pointerup'&&!reduce&&e.timeStamp-drag.t<72;
 drag=null;space.classList.remove('grabbing');
 if(glide){last=performance.now();raf=requestAnimationFrame(coast)}
 else stop();
}
space.onpointerup=space.onpointercancel=space.onlostpointercapture=release;
space.addEventListener('click',e=>{
 if(dragged&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
},true);
toggle.onclick=()=>{
 if(flight||drag)return;
 stop();grid.hidden=!grid.hidden;space.hidden=!grid.hidden;
 hint.hidden=!grid.hidden;
 toggle.lastElementChild.textContent=grid.hidden?'Все фото':'В пространство';
 toggle.setAttribute('aria-expanded',String(!grid.hidden));
 if(grid.hidden)layout();else arrangeGrid();
};
function fit(){
 const {ratio}=selected;
 const w=Math.min(innerWidth*.93,innerHeight*.91*ratio);
 return 'translate(-50%,-50%) scale('+w/frame.offsetWidth+')';
}
function origin(){
 const {b,ratio}=selected;
 if(b.parentNode===space)return 'translateY(-31px) '+b.style.transform+' scale('+parseFloat(b.style.width)/frame.offsetWidth+')';
 const r=b.getBoundingClientRect();
 return 'translate(-50%,-50%) translate('+(r.left+r.width/2-innerWidth/2)+'px,'+(r.top+r.height/2-innerHeight/2)+'px) scale('+Math.min(r.width,r.height*ratio)/frame.offsetWidth+')';
}
function transition(open){
 const opts={duration:reduce?1:open?460:360,easing:'cubic-bezier(.22,.74,.18,1)'};
 const from=open?origin():getComputedStyle(frame).transform,to=open?fit():origin();
 const alpha=getComputedStyle(veil).opacity;
 for(const el of [frame,veil])el.getAnimations().forEach(a=>a.cancel());
 veil.style.opacity=open?1:0;frame.style.transform=to;
 veil.animate([{opacity:alpha},{opacity:veil.style.opacity}],opts);
 return frame.animate([{transform:from},{transform:to}],opts);
}
function openPhoto(b,index){
 if(selected||flight)return;
 stop();
 const [id,w,h]=archive[index],ratio=w/h;
 selected={b,ratio};
 const full=new Image();full.alt=id;full.src='full/'+id+'.JPG';
 frame.replaceChildren(b.firstChild.cloneNode());
 frame.firstChild.loading='eager';
 full.decode().then(()=>{if(selected?.b===b&&!closing)frame.append(full)}).catch(()=>{});
 frame.style.width=Math.round(Math.min(innerWidth*.93,innerHeight*.91*ratio))+'px';
 frame.style.aspectRatio=w+'/'+h;
 viewer.showModal();
 frame.style.transform=origin();b.style.visibility='hidden';
 transition(true);
}
function closePhoto(){
 if(closing||!selected)return;
 closing=true;
 transition(false).onfinish=()=>{
  selected.b.style.visibility='';viewer.close();frame.replaceChildren();selected=null;closing=false;
 };
}
viewer.onclick=e=>{if(!frame.contains(e.target))closePhoto()};
viewer.oncancel=e=>{e.preventDefault();closePhoto()};
window.onkeydown=e=>{
 if(viewer.open||flight)return;
 if(!grid.hidden){if(e.key==='Escape')toggle.click();return}
 const delta={ArrowDown:[0,.16],ArrowUp:[0,-.16],ArrowLeft:[-.16,0],ArrowRight:[.16,0]}[e.key];
 if(delta){e.preventDefault();stop();turn(...delta.map(d=>outside?d:-d))}
};
window.onresize=()=>{layout();arrangeGrid();if(selected&&!closing)frame.style.transform=fit()};
layout();
if(compare){
 const bar=document.createElement('nav');
 bar.id='comparison';bar.innerHTML='<div><button>Изнутри</button><button>Снаружи</button></div><div><button>Без теней</button><button>С тенями</button></div>';
 document.body.append(bar);
 const buttons=[...bar.querySelectorAll('button')];
 function sync(){
  [!outside,outside,!shadows,shadows].forEach((v,i)=>buttons[i].setAttribute('aria-pressed',v));
 }
 buttons.forEach((b,i)=>b.onclick=()=>{
  if(flight||drag||viewer.open)return;
  stop();
  if(i<2){outside=i===1;distance=outside?8:0;hint.disabled=!outside;hint.textContent=outside?'Внутрь шара':'Крути быстрее'}
  else shadows=i===3;
  layout();sync();
 });
 sync();
}
