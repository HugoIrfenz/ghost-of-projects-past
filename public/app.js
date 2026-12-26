import {draw,positions,replay} from './scene.js';
const $=id=>document.getElementById(id);
const content={
 space:["I still fly right through asteroids when I touch their edge. You said you’d fix it tomorrow.","Tomorrow finally came. I can feel the edge of an asteroid again.","Edge contact missed","Collision detected"],
 snow:["You promised me a white Christmas. I’m still waiting for that first snowflake at exactly zero degrees.","It's snowing at zero. Just like you promised.","0°C · No snow","0°C · Snow falling"],
 gift:["I’ve delivered all three gifts, but the sleigh won’t let me go home. I think it’s waiting for a fourth.","Three gifts, three deliveries. I finally made it home.","3 of 3 · Still waiting","3 of 3 · Route complete"]
};
let projects=[],selected='space',after=false,started=0,loading=false,last=-100,sceneReady=false;
const current=()=>projects.find(p=>p.id===selected);
const text=(id,v)=>{$(id).textContent=v};
const show=(id,v)=>{$(id).hidden=!v};
const hasProof=p=>p.status==='revived'&&p.result?.afterPassed===p.result?.total&&p.result?.beforePassed<p.result?.total;
function frame(time){
 if(time-last>45){
  if(!sceneReady||!matchMedia('(prefers-reduced-motion:reduce)').matches)draw(projects,selected,time*.001);
  sceneReady=true;
  const p=current();
  if(p&&time-started<1700){
   const passed=after?p.result?.boundaryAfter:p.baseline?.boundaryBefore;
   replay(selected,passed,Math.min(1,(time-started)/950));
  }
  last=time;
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function position(){[...$('graves').children].forEach((el,i)=>el.style.left=positions()[i]*100+'%');sceneReady=false}
addEventListener('resize',position);
function runReplay(){
 const p=current();started=performance.now();
 $('old').setAttribute('aria-pressed',String(!after));$('new').setAttribute('aria-pressed',String(after));
 const measurement=after?p.result?.boundaryAfter:p.baseline?.boundaryBefore;
 $('game').parentNode.classList.toggle('waiting',measurement===undefined);show('game',measurement!==undefined);show('play',measurement!==undefined);
 $('outcome').classList.toggle('good',!!measurement);
 text('outcome',measurement===undefined?'Waiting for the pinned source.':content[selected][measurement?3:2]);
 text('previewLabel',measurement===undefined?'Scene replay':'Replay · '+(after?p.result.afterPassed:p.baseline.beforePassed)+'/'+p.baseline.total+' passed');
}
function render(){
 const p=current();if(!p)return;
 const live=p.mode==='github',done=hasProof(p),n=projects.filter(hasProof).length;
 sceneReady=false;
 text('mode',p.engine+' · '+(live?'GitHub':'Samples'));text('count',n+' / '+projects.length+' revived');
 text('tagline',n===projects.length?'Tomorrow finally came.':'Your unfinished projects miss you.');
 text('foot',live?'Curated demo · '+p.repo+' @ '+p.sha.slice(0,9)+' · Read only':'Fictional histories · Real sample checks');
 if(!$('graves').children.length)for(const item of projects){
  const el=document.createElement('button'),label=document.createElement('span');
  el.id='pick-'+item.id;el.append(label);label.textContent=item.name;
  el.onclick=()=>{selected=item.id;after=hasProof(current());render()};
  $('graves').append(el)
 }
 position();
 for(const item of projects){
  const b=$('pick-'+item.id);b.setAttribute('aria-pressed',String(item.id===selected));
  b.classList.toggle('done',hasProof(item));b.disabled=loading;
 }
 text('page','No. 0'+(projects.indexOf(p)+1));
 document.body.dataset.project=p.id;
 text('history',done?'Restored / '+p.result.afterPassed+' tests passed':p.days===null?'GitHub · Pinned source':(p.days===0?'Last changed today':'Asleep for '+p.days+' days'));
 text('title',p.name);
 text('note',live&&!p.baseline?'Inspect the latest commit for this demo file and test a repair on a private copy.':content[p.id][done?1:0]);
 text('origin',live&&!p.baseline?p.repo+' / fixtures/'+p.id+'.mjs':(live?p.lastCommit.slice(0,7):'Last commit')+'  /  '+p.message.replace(/^Demo: /,''));
 text('error',p.error||'');show('review',done);show('revive',!done);
 text('revive',live&&!p.baseline?(loading?'Reading GitHub…':'Read history & replay'):loading?p.engine!=='Rules'?'Investigating with '+p.engine+'…':'Checking the source…':p.error?'Try again':'✦　Bring back to life');
 show('reset',p.engine!=='OpenAI');
 show('compare',done);
 $('reset').disabled=$('revive').disabled=loading;
 $('new').disabled=!done;$('old').disabled=!p.baseline;
 runReplay();
}
async function api(path,post=false){
 const res=await fetch('/api/'+path,post?{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}:{});
 const data=await res.json();
 if(!res.ok&&res.status!==422)throw Error(data.error||'Request failed.');
 return data
}
async function load(){
 try{projects=await api('projects');selected=projects[0].id;after=hasProof(current());render();
 if(projects.some(p=>p.status==='running'))setTimeout(load,800)
 }catch{show('revive',false);text('title','The archive is offline');text('error','Start the local server with node server.mjs, then refresh the page.')}
}
$('revive').onclick=async()=>{
 if(loading||!current())return;
 loading=true;render();
 try{
  const p=await api((current().mode==='github'&&!current().baseline?'inspect/':'revive/')+selected,true);
  projects[projects.findIndex(v=>v.id===selected)]=p;
  after=hasProof(p);
 }catch(e){current().error=e.message}
 finally{loading=false;render();if(after)$('review').focus({preventScroll:true})}
};
$('compare').onclick=async()=>{
 if(loading||!hasProof(current()))return;
 loading=true;
 const controls=[...document.querySelectorAll('button')];
 const prior=controls.map(b=>b.disabled);
 controls.forEach(b=>b.disabled=true);
 try{
  for(const phase of [false,true]){
   after=phase;
   runReplay();
   await new Promise(resolve=>setTimeout(resolve,1900));
  }
 }finally{
  controls.forEach((b,i)=>b.disabled=prior[i]);
  loading=false;
 }
};
$('play').onclick=runReplay;
$('old').onclick=()=>{after=false;runReplay()};
$('new').onclick=()=>{after=true;runReplay()};
$('reset').onclick=()=>{$('resetBox').returnValue='';$('resetBox').showModal()};
$('resetBox').onclose=async()=>{
 if($('resetBox').returnValue!=='yes')return;
 loading=true;render();
 try{projects=await api('reset',true);selected='space';after=false}
 catch(e){current().error=e.message}
 finally{loading=false;render()}
};
$('review').onclick=()=>{
 const p=current(),v=p.result;
 text('inspectTitle',p.name);
 const ai=v.proposal;
 text('provider',ai?.model?[ai.model,ai.inputTokens+' input tokens',ai.outputTokens+' output tokens'].join(' · '):'');
 text('proof',v.beforePassed+'/'+v.total+' → '+v.afterPassed+'/'+v.total+' checks passed · '+new Date(v.verifiedAt).toLocaleString());
 $('steps').replaceChildren(...v.steps.map(s=>{const el=document.createElement('li');el.textContent=s;return el}));
 text('cases',v.checks.map(c=>[c.left,c.right].join(' vs ')+'   '+(c.before===c.expected?'PASS':'FAIL')+' → '+(c.after===c.expected?'PASS':'FAIL')).join('\n'));text('diff',v.diff);$('draft').value=v.draft;
 $('download').href='/api/patch/'+p.id;
 $('inspect').showModal()
};
$('save').onclick=()=>{
 const a=document.createElement('a');a.download=selected+'-draft.md';
 const url=URL.createObjectURL(new Blob([$('draft').value],{type:'text/markdown'}));
 a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
};
load();
