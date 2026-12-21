(async()=>{
 const report=document.createElement('output');
 report.style='position:fixed;top:10px;left:10px;background:white;padding:10px;pointer-events:none;z-index:5000;font:15px Arial';
 document.body.append(report);
 const check=(v,m)=>{if(!v)throw Error(m)};
 const paint=()=>new Promise(r=>requestAnimationFrame(r));
 async function view(b,id,esc){
  b.click();check(viewer.open,'Открытие '+id);
  await Promise.all(frame.getAnimations().map(a=>a.finished));
  for(let n=0;n<200&&frame.children.length!==2;n++)await paint();
  check(frame.lastChild.src.endsWith(id+'.JPG')&&frame.lastChild.naturalWidth>0,'Оригинал '+id);
  if(esc)viewer.dispatchEvent(new Event('cancel',{cancelable:true}));else veil.click();
  while(viewer.open)await paint();
 }
 try{
 const pose=()=>JSON.stringify([distance,...photos.map(p=>p.axes)]);
 const focus=photos[26],b=focus.b;
 const send=(type,x,y)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:3,clientX:x,clientY:y}));
 check(space.children.length===65,'Количество');
 for(const [x,y] of [[55,0],[-55,0],[0,55],[0,-55],[30,35],[-30,-35]]){
  const before=focus.axes[2];
  send('pointerdown',100,100);send('pointermove',100+x,100+y);send('pointerup',100+x,100+y);
  b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
  check(!viewer.open,'Перетаскивание открыло фото');
  stop();
  const after=focus.axes[2];
  check((!x||(after[0]-before[0])*x>0)&&(!y||(after[1]-before[1])*y>0),'Вращение '+[x,y]);
 }
 const saved=pose();
 send('pointerdown',100,100);send('pointerup',101,100);
 await view(b,focus.id,true);
 check(saved===pose(),'Угол после просмотра');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const spin=(deltaY,deltaMode=0,deltaX=0)=>window.dispatchEvent(new WheelEvent('wheel',{deltaY,deltaX,deltaMode,cancelable:true}));
 async function settle(){while(raf||flight)await paint()}
 report.textContent='Медленное колесо';
 for(let i=0;i<4;i++){spin(3,1);await wait(235)}
 await settle();check(!outside&&pose()!==saved,'Медленное колесо');
 const resting=pose();await wait(140);check(pose()===resting,'Остановка');
 report.textContent='Быстрое колесо';
 for(let i=0;i<4;i++){spin(3,1);await wait(35)}
 await settle();check(outside&&distance===8,'Быстрое колесо');
 const ext=pose();toggle.click();toggle.click();check(pose()===ext,'Возврат снаружи');
 hint.click();await settle();
 for(let i=0;i<8;i++){spin(80-i*8);await wait(24)}
 check(!flight&&!outside,'Остаточная инерция');
 await wait(240);
 report.textContent='Медленный трекпад';
 for(let i=0;i<30;i++){spin(5,0,4);await wait(12)}
 await settle();check(!outside&&pose()!==ext,'Медленный трекпад');
 report.textContent='Быстрый трекпад';
 for(const d of [15,34,58,79,61,42,19]){spin(d,0,d*.3);await wait(9)}
 await settle();check(outside,'Быстрый трекпад');
 hint.click();await settle();check(distance===0,'Внутрь');
 const savedInside=pose();
 const added=photos.filter(p=>p.index>=54);
 check(added.length===11,'Количество новых фотографий');
 async function testPrint(p){
  report.textContent='Открываю '+p.id+(outside?' снаружи':' изнутри');
  const snapshot=photos.map(v=>v.axes);
  const [x,y,z]=p.axes[2];
  turn(Math.atan2(x,-z)+(outside?Math.PI:0),0);
  const [,y2,z2]=p.axes[2];
  turn(0,Math.atan2(y2,-z2)+(outside?Math.PI:0));
  await paint();
  const r=p.b.getBoundingClientRect();
  check(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===p.b,'Доступность '+p.id);
  await view(p.b,p.id,true);
  photos.forEach((v,i)=>v.axes=snapshot[i]);layout()
 }
 for(const p of added)await testPrint(p);
 fly(true);await settle();
 for(const p of added)await testPrint(p);
 fly(false);await settle();
 report.textContent='Проверяю сетку';
 toggle.click();
 check(columns.children.length===65,'Сетка');
 for(const width of ['65%','84%','100%']){
  columns.style.width=width;
  arrangeGrid();await paint();
  const rects=photos.map(p=>p.g.getBoundingClientRect());
  for(const [i,r] of rects.entries()){
   check(r.width>0&&Math.abs(r.height-r.width/photos[i].ratio)<1,'Пропорции '+photos[i].id);
   for(const q of rects.slice(i+1)){
    check(r.right<q.left||r.left>q.right||r.bottom<q.top||r.top>q.bottom,'Наложение '+photos[i].id);
   }
  }
 }
 for(const p of photos){
  p.g.scrollIntoView({block:'center'});
  const rect=p.g.getBoundingClientRect();
  check(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)===p.g,'Клик '+p.id);
  report.textContent='Проверяю '+p.id;
  p.g.firstChild.loading='eager';await p.g.firstChild.decode();
  const im=new Image();im.src='full/'+p.id+'.JPG';await im.decode();
  if(p.index>=54)await view(p.g,p.id,false);
  check(Math.abs(im.naturalWidth/im.naturalHeight-p.ratio)<.001,p.id);
 }
 grid.scrollTop=grid.scrollHeight;await paint();
 check(grid.scrollTop>0&&photos.every(p=>p.g.getBoundingClientRect().bottom<=innerHeight+1),'Конец галереи');
 grid.scrollTop=0;await paint();
 await view(photos[0].g,photos[0].id,false);toggle.click();
 check(savedInside===pose()&&!space.hidden,'Позиция');
 report.textContent='Готово · 65 из 65 · 11 новых снимков открылись изнутри, снаружи и в сетке';
 }catch(e){report.textContent='Ошибка · '+e.message}
})();
