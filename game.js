const $=s=>document.querySelector(s),W=15,H=13,T=40,TIME=120;
const COL=['#e84a4a','#3d7fff','#ffd23f','#b25cff'],DIR=[[0,-1],[1,0],[0,1],[-1,0]];
const ICON={B:'💣',F:'🔥',S:'👟',K:'🦶',G:'🧤',R:'📡',E:'🛡️',X:'💀'};
// nome, chão A, chão B, bloco fixo, quebrável, densidade, desenho, especial
const LV=[['Gramado','#5cb83c','#52aa34','#9aa0a8','#c9854a',.65,0,''],['Jardim','#6cc24a','#60b542','#8d949c','#b5723c',.8,1,''],
['Geleira','#cfefff','#bfe4f7','#6d8fb3','#8fd0ee',.6,0,'>'],['Lago congelado','#dff6ff','#cdeaf8','#587a9e','#7bbfe0',.75,2,'>'],
['Vulcão','#5a3430','#502d2a','#33262a','#e2622a',.6,1,'M'],['Rio de lava','#6b3a2c','#603225','#2b2024','#f08a2a',.75,2,'M'],
['Cidade','#777c85','#6e727b','#3d4a5c','#c65f4f',.6,3,'>M'],['Metrô','#5d626c','#555a63','#2f3846','#d7a23c',.7,0,'T'],
['Estação espacial','#22244a','#1d1f40','#8a8fb8','#6b5bd6',.6,3,'T>'],['Buraco negro','#140f2b','#100c22','#66608c','#c04fb0',.8,1,'T>M']];
document.querySelectorAll('.lv').forEach(s=>s.innerHTML=LV.map((l,i)=>`<option value="${i}">Fase ${i+1}: ${l[0]}</option>`).join(''));

let G=null,me='p0',solo=false,host=false,ref=null,room={},code='',inputs={},seen={},draws={};
const show=id=>document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id==id));
const rnd=n=>Math.random()*n|0;

/* ---------- regras ---------- */
function newGame(list,lv,wins){
  const L=LV[lv],g=[],spawn=[[1,1],[13,11],[13,1],[1,11]];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let solid=!x||!y||x==W-1||y==H-1;
    solid=solid||[x%2==0&&y%2==0,x%2==0&&y%2==0&&(x+y)%8!=0,x%4==2&&y%2==0||y==6&&x%3==0,x%3==0&&y%3==0][L[6]];
    const safe=spawn.some(s=>Math.abs(s[0]-x)+Math.abs(s[1]-y)<3);
    g.push(solid?'#':!safe&&Math.random()<L[5]?'+':'.');
  }
  const put=(c,x,y)=>g[y*W+x]=c;
  if(L[7].includes('T')){put('T',5,5);put('T',9,7)}
  if(L[7].includes('>'))for(let x=4;x<11;x++){put('>',x,3);put('>',x,9)}
  const mv=[];if(L[7].includes('M'))for(const [x,y,dx] of [[5,5,1],[9,7,-1]]){if(!L[7].includes('T')){put('.',x,y);mv.push({x,y,dx})}}
  return{lv,g:g.join(''),mv,mt:0,p:list.map((q,i)=>{const[x,y]=spawn[i];return{id:q.id,name:q.name,c:i,bot:q.bot,x,y,tx:x,ty:y,dir:2,alive:1,bm:1,fr:2,sp:0,sh:0,ct:0,curse:0}}),
    b:[],f:[],it:{},t:TIME,sd:0,st:0,over:'',w:wins||{},ev:{bomb:0,boom:0,get:0,win:0}};
}
const at=(x,y)=>G.g[y*W+x];
const setAt=(x,y,c)=>G.g=G.g.slice(0,y*W+x)+c+G.g.slice(y*W+x+1);
const bombAt=(x,y)=>G.b.find(b=>Math.round(b.x)==x&&Math.round(b.y)==y);
const free=(x,y)=>!'#+'.includes(at(x,y))&&!bombAt(x,y)&&!G.mv.some(m=>m.x==x&&m.y==y);
function drop(p){
  const x=Math.round(p.x),y=Math.round(p.y);
  if(bombAt(x,y)||G.b.filter(b=>b.o==p.id).length>=p.bm)return;
  G.b.push({x,y,o:p.id,r:p.fr,t:2.5,rem:p.rem?1:0,dx:0,dy:0});G.ev.bomb++;
}
function action(p){
  const b=bombAt(Math.round(p.x),Math.round(p.y));
  if(b&&p.glove){const[dx,dy]=DIR[p.dir];for(let n=3;n>0;n--){const x=b.x+dx*n,y=b.y+dy*n;if(x>0&&y>0&&x<W-1&&y<H-1&&free(x,y)){b.x=x;b.y=y;b.dx=b.dy=0;return}}}
  else drop(p);
}
function blast(b){
  const cells=[[Math.round(b.x),Math.round(b.y)]];
  for(const[dx,dy]of DIR)for(let n=1;n<=b.r;n++){
    const x=cells[0][0]+dx*n,y=cells[0][1]+dy*n;
    if(at(x,y)=='#'||G.mv.some(m=>m.x==x&&m.y==y))break;
    cells.push([x,y]);if(at(x,y)=='+')break;
  }
  return cells;
}
function explode(b){
  G.b.splice(G.b.indexOf(b),1);G.ev.boom++;
  for(const[x,y]of blast(b)){
    const k=x+','+y;
    if(at(x,y)=='+'){setAt(x,y,'.');if(Math.random()<.4)G.it[k]='BBFFFSSKGREX'[rnd(12)]}
    else delete G.it[k];
    G.f.push({x,y,t:.45});
  }
}
function pick(p,c){
  G.ev.get++;
  if(c=='B')p.bm++;if(c=='F')p.fr++;if(c=='S')p.sp=Math.min(p.sp+1,4);
  if(c=='K')p.kick=1;if(c=='G')p.glove=1;if(c=='R')p.rem=1;if(c=='E')p.sh=8;
  if(c=='X'){p.curse=1+rnd(3);p.ct=10}
}
function move(p,inp,dt){
  let speed=3.2+p.sp*.55;
  if(p.curse==1)speed=1.5;if(p.curse==2)speed=8;
  if(at(Math.round(p.x),Math.round(p.y))=='>')speed*=1.6;
  if(p.x==p.tx&&p.y==p.ty&&inp.dir>=0){
    p.dir=inp.dir;const[dx,dy]=DIR[p.dir],x=p.x+dx,y=p.y+dy,b=bombAt(x,y);
    if(b&&p.kick){b.dx=dx;b.dy=dy}
    if(free(x,y)){p.tx=x;p.ty=y}
  }
  const d=Math.abs(p.tx-p.x)+Math.abs(p.ty-p.y);if(!d)return;
  const s=Math.min(1,speed*dt/d);p.x+=(p.tx-p.x)*s;p.y+=(p.ty-p.y)*s;
  if(s==1){
    const k=p.x+','+p.y;if(G.it[k]){pick(p,G.it[k]);delete G.it[k]}
    if(at(p.x,p.y)=='T'){const i=p.y*W+p.x;let j=G.g.indexOf('T');if(j==i)j=G.g.lastIndexOf('T');p.x=p.tx=j%W;p.y=p.ty=j/W|0}
  }
}
/* ---------- robôs ---------- */
function bot(p){
  if(p.x!=p.tx||p.y!=p.ty)return p.ai||{dir:-1};
  if(Math.random()<.25-G.lv*.025)return p.ai={dir:-1};
  const danger=new Set(G.f.map(f=>f.x+','+f.y));
  G.b.forEach(b=>blast(b).forEach(c=>danger.add(c+'')));
  const find=(goal,avoid)=>{const q=[[p.x,p.y,-1]],v=new Set([p.x+','+p.y]);
    for(const[x,y,first]of q){if(goal(x,y))return first;
      DIR.forEach(([dx,dy],i)=>{const a=x+dx,b=y+dy,k=a+','+b;if(!v.has(k)&&free(a,b)&&!(avoid&&danger.has(k))){v.add(k);q.push([a,b,first<0?i:first])}})}
    return null};
  const safe=(x,y)=>!danger.has(x+','+y);
  let d;
  if(!safe(p.x,p.y))d=find(safe);
  else{
    const target=(x,y)=>DIR.some(([dx,dy])=>at(x+dx,y+dy)=='+')||G.p.some(o=>o!=p&&o.alive&&Math.abs(o.x-x)+Math.abs(o.y-y)<2);
    if(target(p.x,p.y)&&!G.b.some(b=>b.o==p.id)){
      const cells=blast({x:p.x,y:p.y,r:p.fr}).map(String);cells.forEach(c=>danger.add(c));
      if(find(safe)!=null){drop(p);d=find(safe)}else cells.forEach(c=>danger.delete(c));
    }
    if(d==null)d=find((x,y)=>G.it[x+','+y]&&G.it[x+','+y]!='X',1)??find(target,1)??find((x,y)=>G.p.some(o=>o!=p&&o.alive&&Math.round(o.x)==x&&Math.round(o.y)==y),1);
  }
  return p.ai={dir:d??-1};
}
function step(dt){
  if(!G||G.over)return;
  for(const p of G.p){
    if(!p.alive)continue;
    if(!solo&&room.players&&!room.players[p.id]){p.alive=0;continue}
    const inp=p.bot?bot(p):inputs[p.id]||{dir:-1};
    move(p,inp,dt);
    if(inp.b!=null){if(p.lb!=null&&inp.b>p.lb)action(p);p.lb=inp.b;
      if(p.ld!=null&&inp.d>p.ld)G.b.filter(b=>b.o==p.id&&b.rem).forEach(b=>b.t=0);p.ld=inp.d}
    if(p.curse==3)drop(p);
    p.sh=Math.max(0,p.sh-dt);if((p.ct-=dt)<=0)p.curse=0;
  }
  for(const b of G.b){
    if(!b.rem||b.t<=0)b.t-=dt;
    else if((b.rem+=dt)>12)b.t=0; // remota esquecida explode sozinha
    if(b.dx||b.dy){
      const cx=Math.round(b.x),cy=Math.round(b.y),nx=cx+b.dx,ny=cy+b.dy,along=(b.x-cx)*b.dx+(b.y-cy)*b.dy;
      if(along>=0&&(!free(nx,ny)||G.p.some(p=>p.alive&&Math.round(p.x)==nx&&Math.round(p.y)==ny))){b.x=cx;b.y=cy;b.dx=b.dy=0}
      else{b.x+=b.dx*7*dt;b.y+=b.dy*7*dt}
    }
  }
  if((G.mt+=dt)>.9){G.mt=0;for(const m of G.mv){const x=m.x+m.dx;if(free(x,m.y)&&!G.p.some(p=>p.alive&&(Math.round(p.x)==x||p.tx==x)&&p.ty==m.y))m.x=x;else m.dx*=-1}}
  G.f=G.f.filter(f=>(f.t-=dt)>0);
  G.b.filter(b=>b.t<=0||G.f.some(f=>f.x==Math.round(b.x)&&f.y==Math.round(b.y))).forEach(explode);
  G.t=Math.max(0,G.t-dt);
  if(!G.t&&(G.st+=dt)>.3){ // fecha a arena em espiral
    G.st=0;let n=G.sd++;
    for(let r=1;r<6;r++){const w=W-2*r,h=H-2*r,len=2*(w+h)-4;
      if(n<len){const[x,y]=n<w?[r+n,r]:n<w+h-1?[r+w-1,r+n-w+1]:n<2*w+h-2?[r+w-1-(n-w-h+2),r+h-1]:[r,r+h-1-(n-2*w-h+3)];
        setAt(x,y,'#');delete G.it[x+','+y];G.b=G.b.filter(b=>Math.round(b.x)!=x||Math.round(b.y)!=y);
        G.p.forEach(p=>{if(Math.round(p.x)==x&&Math.round(p.y)==y)p.alive=0});break}
      n-=len}
  }
  for(const p of G.p)if(p.alive&&!p.sh&&G.f.some(f=>f.x==Math.round(p.x)&&f.y==Math.round(p.y)))p.alive=0;
  const a=G.p.filter(p=>p.alive);
  if(a.length<2||solo&&!G.p[0].alive){const v=solo&&!G.p[0].alive?null:a[0];
    G.over=v?v.name+' venceu!':solo?'Os robôs venceram':'Empate';if(v){G.w[v.id]=(G.w[v.id]||0)+1;G.ev.win++}}
}
/* ---------- som ---------- */
let ac;
function tone(f,end,dur,type='square',delay=0){
  if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
  g.gain.setValueAtTime(.15,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur);
}
const SND={bomb:()=>tone(300,90,.15),boom:()=>{tone(120,25,.5,'sawtooth');tone(70,20,.6)},get:()=>[523,659,880].forEach((f,i)=>tone(f,f,.1,'square',i*.07)),win:()=>[523,659,784,1046].forEach((f,i)=>tone(f,f,.25,'triangle',i*.15))};
addEventListener('pointerdown',()=>{ac=ac||new AudioContext();ac.resume()});
/* ---------- desenho ---------- */
const c=$('canvas').getContext('2d');
const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
const circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
const text=(s,x,y,n=26)=>{c.font=n+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y)};
function brick(x,y,col){box(x,y,T,T,col);box(x,y,T,4,'#fff5');box(x,y+T-4,T,4,'#0005');box(x,y+19,T,2,'#0004');box(x+20,y,2,19,'#0004');box(x+10,y+21,2,19,'#0004')}
function draw(now){
  requestAnimationFrame(draw);if(!G)return;
  const L=LV[G.lv];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const v=at(x,y),X=x*T,Y=y*T;
    box(X,Y,T,T,L[1+(x+y)%2]);box(X+8+(x*7+y*3)%20,Y+10+(y*11)%20,3,3,'#fff3');
    if(v=='#')brick(X,Y,L[3]);
    if(v=='+'){brick(X+2,Y+2,L[4]);c.strokeStyle='#0006';c.strokeRect(X+3,Y+3,T-6,T-6)}
    if(v=='T'){circle(X+20,Y+20,16,'#60f');circle(X+20,Y+20,9+Math.sin(now/150)*3,'#0ff')}
    if(v=='>'){c.fillStyle='#fff8';text('»',X+20,Y+20,30)}
  }
  G.mv.forEach(m=>{brick(m.x*T,m.y*T,'#d6b13c');c.fillStyle='#000';text('↔',m.x*T+20,m.y*T+20)});
  for(const k in G.it){const[x,y]=k.split(',').map(Number);box(x*T+5,y*T+5,30,30,'#fff');text(ICON[G.it[k]],x*T+20,y*T+21,22)}
  for(const b of G.b){const x=b.x*T+20,y=b.y*T+22,r=14+Math.sin(now/90)*2;circle(x,y,r,b.rem?'#2a5b7a':'#181820');circle(x-5,y-5,4,'#fff9');box(x+4,y-r-5,4,7,'#a97');circle(x+7,y-r-6,3+rnd(3),'#ffb300')}
  for(const f of G.f){const X=f.x*T,Y=f.y*T;box(X+2,Y+2,36,36,'#ff5a1f');circle(X+20,Y+20,16+rnd(4),'#ff9d1f');circle(X+20,Y+20,9+rnd(3),'#fff27a')}
  for(const p of G.p){
    if(!p.alive)continue;
    // suaviza a posição recebida pela rede
    let d=draws[p.id];if(!d||Math.abs(d.x-p.x)+Math.abs(d.y-p.y)>2)d=draws[p.id]={x:p.x,y:p.y};
    const walk=Math.abs(p.x-d.x)+Math.abs(p.y-d.y)>.02||p.x!=p.tx||p.y!=p.ty;
    d.x+=(p.x-d.x)*.4;d.y+=(p.y-d.y)*.4;
    const x=d.x*T+20,y=d.y*T+20,s=walk?Math.sin(now/70)*4:0,[dx,dy]=DIR[p.dir],col=COL[p.c];
    box(x-11,y+10+s/2,9,8,'#333');box(x+2,y+10-s/2,9,8,'#333');
    circle(x,y+5,11,col);circle(x,y-7,14,col); // criaturinha com antena
    box(x-1,y-27,3,8,col);circle(x,y-27,4,'#fff');
    if(p.dir){circle(x-5+dx*4,y-7+dy*3,4,'#fff');circle(x+5+dx*4,y-7+dy*3,4,'#fff');circle(x-5+dx*6,y-7+dy*4,2,'#000');circle(x+5+dx*6,y-7+dy*4,2,'#000')}
    if(p.sh){c.strokeStyle='#7ff';c.lineWidth=3;c.beginPath();c.arc(x,y,21,0,7);c.stroke();c.lineWidth=1}
    if(p.curse)text('💀',x+14,y-18,14);
    c.fillStyle='#fff';text(p.name,x,y+22,11);
  }
}
let hudT='',overShown='';
function ui(){
  if(!G)return;
  for(const k in G.ev){if(seen[k]!=null&&G.ev[k]>seen[k])SND[k]();seen[k]=G.ev[k]}
  const t=Math.ceil(G.t),h=`<div>⏱ ${t?(t/60|0)+':'+String(t%60).padStart(2,'0'):'FECHANDO'}</div>`+G.p.map(p=>`<div style="border-color:${COL[p.c]}">${p.alive?'❤️':'☠️'} ${p.name.replace(/</g,'')} 🏆${G.w[p.id]||0}<br>💣${p.bm} 🔥${p.fr} 👟${p.sp}${p.kick?'🦶':''}${p.glove?'🧤':''}${p.rem?'📡':''}${p.sh?'🛡️':''}${p.curse?'💀':''}</div>`).join('');
  if(h!=hudT)$('#hud').innerHTML=hudT=h;
  $('#msg').textContent=G.over||(G.p.some(p=>p.id==me)?'':'Você entra na próxima rodada');
  $('#after').style.display=G.over&&host?'':'none';
}
/* ---------- controles ---------- */
const inp={dir:-1,b:0,d:0},held=[];
const send=()=>{if(solo||host)inputs[me]={...inp};else if(ref)ref.child('in/'+me).set(inp)};
const setDir=d=>{if(d!=inp.dir){inp.dir=d;send()}};
const KEYS={ArrowUp:0,KeyW:0,ArrowRight:1,KeyD:1,ArrowDown:2,KeyS:2,ArrowLeft:3,KeyA:3};
onkeydown=e=>{if(e.target.tagName=='INPUT'||!G)return;const d=KEYS[e.code];
  if(d!=null){e.preventDefault();if(!held.includes(d))held.unshift(d);setDir(held[0])}
  if(e.code=='Space'){e.preventDefault();if(!e.repeat){inp.b++;send()}}
  if(e.code=='KeyE'&&!e.repeat){inp.d++;send()}};
onkeyup=e=>{const i=held.indexOf(KEYS[e.code]);if(i>=0){held.splice(i,1);setDir(held[0]??-1)}};
onblur=()=>{held.length=0;setDir(-1)};
const dp=$('#dp'),touch=e=>{const r=dp.getBoundingClientRect(),x=e.clientX-r.left-75,y=e.clientY-r.top-75;setDir(Math.abs(x)>Math.abs(y)?x>0?1:3:y>0?2:0)};
dp.onpointerdown=e=>{dp.setPointerCapture(e.pointerId);touch(e)};
dp.onpointermove=e=>{if(dp.hasPointerCapture(e.pointerId))touch(e)};
dp.onpointerup=dp.onpointercancel=()=>setDir(-1);
$('#bomb').onpointerdown=()=>{inp.b++;send()};
$('#det').onpointerdown=()=>{inp.d++;send()};
/* ---------- partida e sala ---------- */
const nm=()=>$('#name').value.trim().replace(/[<>&]/g,'')||'Jogador';
function startSolo(lv,w){
  solo=host=true;me='p0';inputs={};seen={};draws={};
  const n=Math.min(3,1+(lv/3|0));
  G=newGame([{id:'p0',name:nm()},...['Bip','Zuca','Toim'].slice(0,n).map((name,i)=>({id:'r'+i,name,bot:1}))],lv,w);show('game');
}
$('#solo').onclick=()=>startSolo(+document.querySelector('.lv').value);
const publish=()=>changed('state',JSON.stringify(G));
function startRoom(){
  const list=Object.keys(room.players).sort().map(id=>({id,name:room.players[id].name}));
  seen={};G=newGame(list,+(room.level||0),G?G.w:{});
  G.p.forEach(p=>p.c=+p.id[1]);publish();show('game');
}
$('#again').onclick=()=>{if(!solo)return startRoom();const won=G.p[0].alive;startSolo(won?Math.min(G.lv+1,LV.length-1):G.lv,G.w)};
$('#back').onclick=()=>{if(solo){G=null;show('home')}else{const u={state:null};for(const id in room.players)u['players/'+id+'/ready']=false;ref.update(u)}};
let peer,conn,conns=[],heard=0;
const snap=()=>onRoom({val:()=>room});
const broadcast=()=>{conns.forEach(c=>c.open&&c.send({room}));snap()};
function write(path,v){
  if(!host)return conn.open&&conn.send({p:path,v});
  const k=path.split('/'),last=k.pop();
  if(k[0]=='in'){inputs[last]=v;return}
  let o=room;for(const x of k)o=o[x]=o[x]||{};
  if(v===null)delete o[last];else o[last]=v;
}
const changed=(path,v)=>{write(path,v);if(host&&!path.startsWith('in/'))broadcast()};
const net={child:p=>({set:v=>changed(p,v)}),update:u=>{for(const k in u)write(k,u[k]);broadcast()}};
const lost=m=>{peer.destroy();peer=null;alert(m);location.href=location.pathname};
function leave(c){
  if(!conns.includes(c))return;conns=conns.filter(x=>x!=c);
  delete room.players[c.pid];delete inputs[c.pid];c.close();broadcast();
}
function accept(c){
  c.on('data',d=>{
    c.seen=Date.now();
    if(d.join!=null&&!c.pid){
      const id=['p1','p2','p3'].find(i=>!room.players[i]);
      if(!id){c.send({full:1});return}
      c.pid=id;conns.push(c);room.players[id]={name:String(d.join).replace(/[<>&]/g,'').slice(0,12),ready:false};
      c.send({me:id});broadcast();
    }else if(c.pid&&(d.p=='in/'+c.pid||d.p=='players/'+c.pid+'/ready'))changed(d.p,d.v);
  });
  c.on('close',()=>leave(c));
}
function enter(cd,creating){
  if(!window.Peer)return alert('Sem conexão com o PeerJS. Recarregue a página.');
  if(peer)peer.destroy();
  solo=false;host=creating;G=null;code=cd;ref=net;conns=[];seen={};draws={};
  const id='paviocurto-'+cd;
  peer=creating?new Peer(id):new Peer();
  peer.on('error',e=>{
    if(e.type=='unavailable-id')return enter('BOMBER-'+(1000+rnd(9000)),true);
    if(e.type=='peer-unavailable')return lost('Sala não encontrada');
    if(!conn?.open&&!conns.length)lost('Falha na conexão: '+e.type);
  });
  peer.on('connection',accept);
  peer.on('open',()=>{
    if(creating){me='p0';room={host:me,players:{p0:{name:nm(),ready:false}}};snap();return}
    conn=peer.connect(id,{reliable:true});
    conn.on('open',()=>{heard=Date.now();conn.send({join:nm()})});
    conn.on('data',d=>{heard=Date.now();if(d.me)me=d.me;else if(d.full)lost('Sala cheia');else if(d.room)onRoom({val:()=>d.room})});
    conn.on('close',()=>lost('O dono saiu da sala'));
  });
}
setInterval(()=>{
  if(!peer||solo)return;
  if(host){conns.filter(c=>Date.now()-c.seen>12000).forEach(leave);conns.forEach(c=>c.open&&c.send({room}))}
  else if(conn?.open){conn.send({hb:1});if(Date.now()-heard>12000)lost('Conexão com o dono perdida')}
},2000);
function onRoom(s){
  room=s.val()||{};const ps=room.players||{},ids=Object.keys(ps).sort();
  if(!ids.includes(me))return;
  // se o dono saiu, o primeiro da lista assume e continua a partida
  if(!ps[room.host]&&ids[0]==me)ref.child('host').set(me);
  const was=host;host=room.host==me;
  if(!room.state){G=null;show('lobby')}
  else{if(!host||!was||!G)G=JSON.parse(room.state);show('game')}
  $('#rc').textContent='Sala '+code;
  $('#list').innerHTML=ids.map(id=>`<p style="color:${COL[+id[1]]}">● ${ps[id].name.replace(/</g,'')} ${id==room.host?'👑 dono':ps[id].ready?'✅ pronto':'⏳'}</p>`).join('');
  $('#rlv').value=room.level||0;$('#rlv').disabled=!host;
  $('#start').hidden=!host;$('#ready').hidden=host;
  $('#start').disabled=ids.length<2||ids.some(i=>i!=room.host&&!ps[i].ready);
  if(!$('#qr').firstChild)new QRCode($('#qr'),{text:link(),width:160,height:160});
}
const link=()=>location.origin+location.pathname+'?sala='+code;
$('#create').onclick=()=>enter('BOMBER-'+(1000+rnd(9000)),true);
$('#join').onclick=()=>{let v=$('#code').value.trim().toUpperCase();if(/^\d{4}$/.test(v))v='BOMBER-'+v;if(/^BOMBER-\d{4}$/.test(v))enter(v);else alert('Digite o código, ex.: BOMBER-4821')};
$('#ready').onclick=()=>ref.child('players/'+me+'/ready').set(!room.players[me].ready);
$('#start').onclick=startRoom;
$('#rlv').onchange=e=>ref.child('level').set(+e.target.value);
$('#copy').onclick=()=>navigator.clipboard.writeText(link());
$('#code').value=new URLSearchParams(location.search).get('sala')||'';
let last=Date.now(),sent=0;
setInterval(()=>{const now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;
  if(host&&G&&!G.over){step(dt);if(!solo&&(G.over||now-sent>90)){sent=now;publish()}}
  ui()},33);
requestAnimationFrame(draw);
