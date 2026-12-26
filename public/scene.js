const world=document.querySelector('#world'),game=document.querySelector('#game');
const ctx=world.getContext('2d'),g=game.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const background=document.createElement('canvas'),b=background.getContext('2d');
let w=0,h=0,seed=9,flakes=[];
const rnd=()=> (seed=(seed*16807)%2147483647)/2147483647;
function r(c,x,y,a,d,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(d))}
function disk(c,x,y,radius,color){for(let i=-radius;i<=radius;i++){const n=Math.round(Math.sqrt(radius*radius-i*i));r(c,x-n,y+i,n*2+1,1,color)}}
function glow(c,x,y,size,rgb){
 const grad=c.createRadialGradient(x,y,0,x,y,size);
 grad.addColorStop(0,'rgba('+rgb+',0.48)');grad.addColorStop(1,'rgba('+rgb+',0)');r(c,x-size,y-size,2*size,2*size,grad);
}
function sprite(c,x,y,lines,pal,scale=1){
 lines.forEach((l,j)=>[...l].forEach((key,i)=>{if(pal[key])r(c,x+i*scale,y+j*scale,scale,scale,pal[key])}))
}
function pine(c,x,y,size,color,cap){
 r(c,x-1,y-size,3,size,color);
 for(let k=0;k<4;k++){
 const z=(k+2)*size/9,top=y-size+k*.16*size;
 for(let j=0;j<z*.63;j++){
 const width=Math.floor(j*.65);r(c,x-width,top+j,2*width+1,1,color);
 if(j<z*.39)r(c,x-width,top+j,width+1,1,cap);
 if(j%5===0&&j>3)r(c,x-width-1,top+j,2*width+3,1,color)
 }
 }
}
function lamp(c,x,y){
 r(c,x-1,y-18,2,18,'#222343');r(c,x-3,y-21,6,8,'#322845');r(c,x-4,y-22,8,2,'#232039');
 r(c,x-2,y-20,4,6,'#ffab51');r(c,x-1,y-19,2,4,'#fff4a5');r(c,x-2,y-23,4,1,'white');
 glow(c,x,y-17,15,'255,163,68')
}
export function positions(){return innerWidth<741?[.18,.5,.82]:[.26,.5,.74]}
function landscape(){
 w=world.width=background.width=Math.round(world.clientWidth/(innerWidth<741?1.5:2.6));h=world.height=background.height=Math.round(world.clientHeight/(innerWidth<741?1.5:2.6));seed=245;
 let sky=b.createLinearGradient(0,0,0,h*.69);
 for(const [p,col] of [[0,'#090f29'],[.38,'#1e2855'],[.72,'#615688'],[1,'#f1a2a2']])sky.addColorStop(p,col);
 r(b,0,0,w,h,sky);
 for(let i=0;i<w*.56;i++){
 let x=rnd()*w,y=rnd()*h*.58;
 r(b,x,y,1,1,'#cedefe99');if(i%13===0){r(b,x-1,y,3,1,'#ffe7ba');r(b,x,y-1,1,3,'#ffe7ba')}
 }
 const mx=w*.862,my=h*(innerWidth<741?.425:.28);
 glow(b,mx,my,44,'255,210,137');
 for(let i=-11;i<=11;i++){
 const a=Math.floor(Math.sqrt(121-i*i)),d=Math.sqrt(Math.max(0,100-(i+4)**2));
 r(b,mx-a,my+i,i>6?2*a+1:Math.min(a+5-d,2*a+1),1,'#ffebb4')
 }
 for(let i=0;i<48;i++)r(b,rnd()*w,h*(.43+.15*rnd()),rnd()*w*.16,1+rnd()*2,'#f9b4c61e');
 for(let k=0;k<3;k++){
 let drift=0;
 for(let x=0;x<w;x++){
 drift=drift*.95+rnd()*1.6-.8;
 let q=x*.025+k*4;
 const y=h*(.53+.046*k+.051*Math.sin(q)+.018*Math.cos(q*2.7))+drift;
 r(b,x,y,1,h,['#564d7a','#393c6c','#242d57'][k]);
 if(k===0)r(b,x,y,1,1+Math.abs(Math.cos(q))*4,'#a89bc5')
 }
 }
 for(let i=0;i<w*.4;i++){
 let x=rnd()*w;pine(b,x,h*.69,8+rnd()*23,'#1f2d51','#46527b')
 }
 for(let x=0;x<w;x++){
 const y=h*.644+Math.sin(x*.043)*2+Math.cos(x*.022)*3;
 r(b,x,y,1,h,'#8b9bc8');r(b,x,y,1,2,'#cddaf5');
 r(b,x,y+10,1,h,'#647aa9');r(b,x,h*.75+Math.sin(x*.03)*5,1,h,'#394d7b')
 }
 for(let i=0;i<500;i++)r(b,rnd()*w,h*(.68+rnd()*.3),rnd()*7+1,1,'#d7e2ff44');
 for(let n=0;n<2;n++)for(let i=0;i<10;i++){
 const x=rnd()*w*(innerWidth<741?.116:.17);
 pine(b,n?w-x:x,h*(.67+rnd()*.16),h*(.14+rnd()*.25),i<5?'#192448':'#101b38',i<5?'#68799d':'#475980')
 }
 for(let i=0;i<2;i++)lamp(b,(positions()[i]+positions()[i+1])*w/2,h*.714);
 for(let x=0;x<w;x++)r(b,x,h*(.84+.03*Math.sin(x*.032)),1,h,'#25375c');
 const shade=b.createLinearGradient(0,h*.7,0,h);shade.addColorStop(0,'#09112700');shade.addColorStop(1,'#0b122b');r(b,0,h*.7,w,h*.3+2,shade);
 flakes=Array.from({length:Math.round(w*.45)},()=>[rnd()*w,rnd()*h,3+rnd()*10]);
}
addEventListener('resize',landscape);
landscape();
function stone(x,y,chosen){
 const a=chosen?'#97a3cd':'#697ca4',l=chosen?'#dee5ff':'#aebfdc';
 r(ctx,x-12,y-2,24,3,'#283763');r(ctx,x-9,y-20,18,18,'#243458');r(ctx,x-7,y-23,14,3,'#26325a');
 r(ctx,x-6,y-24,12,22,a);r(ctx,x-8,y-20,15,17,a);r(ctx,x-8,y-20,2,17,l);
 r(ctx,x-9,y-21,17,2,l);r(ctx,x-7,y-23,14,3,l);r(ctx,x-5,y-25,10,3,l);
 r(ctx,x-9,y-21,16,1,'#edfaff');r(ctx,x-6,y-24,12,1,'white');
 r(ctx,x-1,y-16,2,9,'#364166');r(ctx,x-4,y-13,8,2,'#364166');
 r(ctx,x-11,y-3,21,2,l);r(ctx,x-14,y,27,1,'#c5d6eb')
}
function cottage(x,y,t){
 const c=ctx;r(c,x-14,y-20,28,20,'#592d42');r(c,x-12,y-20,24,19,'#a24b44');
 r(c,x+7,y-28,5,13,'#803c44');r(c,x+6,y-29,7,2,'#fffaff');
 for(let i=0;i<4;i++)disk(c,x+9+Math.sin(t+i)*2,y-32-((t*4+i*4)%16),2,'#fff8f930');
 for(let j=0;j<17;j++){r(c,x-j,y-32+j,2*j+1,1,'#833949');r(c,x-j-1,y-32+j,4,1,'#ebfaff');r(c,x+j-2,y-32+j,4,1,'#bcd9fa')}
 r(c,x-16,y-16,33,2,'#ffeef2');r(c,x-3,y-11,6,11,'#321f37');
 for(let n of [-8,8,0]){let k=y-(n?9:21);r(c,x+n-2,k-3,5,6,'#ffdc78');r(c,x+n,k-3,1,6,'#af5738');r(c,x+n-2,k,5,1,'#af5738');glow(c,x+n,k,10,'255,156,45')}
 r(c,x-16,y,33,1,'#cbdaff')
}
export function draw(projects,selected,t){
 if(reduced.matches)t=0;
 ctx.drawImage(background,0,0);
 positions().forEach((p,i)=>{
 const x=Math.round(w*p),y=Math.round(h*.749),chosen=projects[i]?.id===selected,done=projects[i]?.status==='revived';
 if(chosen)glow(ctx,x,y-15,38,done?'247,185,94':'146,243,244');
 r(ctx,x-18,y,36,2,'#25345796');
 if(done)cottage(x,y,t);else stone(x,y,chosen);
 if(chosen){
 const u=y-(done?53:46)+Math.sin(t*2.2)*2;
 glow(ctx,x,u+5,17,'120,234,253');
 sprite(ctx,x-6,u,['....www....','..wwwwwww..','.wwwwwwwww.','.wwwwwwwwww','wwwnwwwnwww','wwwnwwwnwww','wwppwwwppww','wwwwwwwwwww','wwwwwwwwwww','wbbwbbbwbbw','bb.bb.bb.bb'],{w:'#dcfcff',n:'#172752',b:'#90dbfa',p:'#fc9ab1'});
 r(ctx,x+10,u+1,1,5,'#ffec9b');r(ctx,x+8,u+3,5,1,'#fff4ac')
 }
 });
 for(let [x,y,v] of flakes)r(ctx,(w+x+Math.sin(t+y)*3)%w,(y+t*v)%h,1,v>11?2:1,v>9?'#ffffffa0':'#ffffff60')
}
export function replay(id,pass,fraction){
 const c=g;seed=260;const f=reduced.matches?1:fraction, x=45+Math.round(f*211);
 r(c,0,0,420,116,'#090e25');
 for(let i=0;i<102;i++)r(c,rnd()*420,rnd()*116,2,2,'#9cbaff88');
 const pal={w:'#e8f7ff',b:'#7b99dc',p:'#eb776a',g:'#ffca66',d:'#252246'};
 if(id==='space'){
 glow(c,306,61,64,'84,78,155');disk(c,306,61,34,'#615882');disk(c,302,58,30,'#9d90b4');
 for(let [dx,dy,a] of [[-13,-7,7],[10,8,9],[5,-17,5],[-7,17,4]]){disk(c,306+dx,61+dy,a,'#776694');disk(c,306+dx,59+dy,a-1,'#625886')}
 if(pass&&f===1){
 glow(c,x+16,61,44,'255,126,61');
 for(let i=0;i<30;i++)r(c,x+16+Math.cos(i)*rnd()*39,61+Math.sin(i)*rnd()*34,4,4,i%2?pal.p:pal.g)
 }else{
 sprite(c,x-31,46,['.....ppp........','......wwww......','.....bbwwwww....','..ppbwwwwbbwww..','pggpbwwwwbbwwwww','..ppbwwwwwwwww..','.....bbwwwww....','......wwww......','.....ppp........'],pal,3);
 }
 }else if(id==='snow'){
 r(c,0,98,420,18,'#6679a5');for(let j=0;j<16;j++)pine(c,rnd()*420,103,20+rnd()*53,'#273357','#6277a7');
 if(pass)for(let i=0;i<90;i++)r(c,rnd()*420,(rnd()*100+f*45)%100,3,3,pal.w);
 c.font='bold 24px monospace';c.fillStyle=pal.w;c.fillText(Math.round(5-5*f)+'°C',184,45);
 if(pass&&f===1)r(c,0,96,420,8,pal.w)
 }else{
 r(c,0,86,420,30,'#6475a3');r(c,0,84,420,4,pal.w);
 for(let i=0;i<3;i++)sprite(c,i===2?x:142+i*57,46,['..gg.gg..','...ggg...','ppppgpppp','ppppgpppp','.pppgppp.','.pppgppp.','.pppgppp.','.pppgppp.'],pal,5);
 c.font='bold 14px monospace';c.fillStyle=pal.g;c.fillText(f<1?'2 / 3':pass?'3 / 3   COMPLETE':'3 / 3   WAITING',146,28)
 }
}
