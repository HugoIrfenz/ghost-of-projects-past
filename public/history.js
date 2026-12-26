import record from './lantern.js';
const byId=id=>document.getElementById(id);
const modal=byId('lantern');
byId('openLantern').onclick=()=>{
 const {before,after,attempts,head,from,patch,subject}=record;
 byId('commit').textContent='“'+subject+'”';
 byId('lanternDiff').textContent=patch;
 byId('trail').textContent=head.slice(0,8)+'  ←  '+from.slice(0,8)+'   ·   '+record.path;
 const rows=[['Original',before.passed],['Undo streak bonus',attempts[0].passed],['Restore route check',after.passed]];
 byId('scores').replaceChildren(...rows.map(([name,value])=>{
  const row=document.createElement('div');
  const label=document.createElement('span');label.textContent=name;
  const score=document.createElement('strong');score.textContent=value+' / '+before.total;
  const bar=document.createElement('meter');bar.min=0;bar.max=before.total;bar.value=value;bar.low=5;bar.high=7;bar.optimum=7;
  row.append(label,bar,score);return row;
 }));
 modal.showModal();
};
byId('saveTrace').onclick=()=>{
 const a=document.createElement('a');a.download='lantern.patch';
 a.href=URL.createObjectURL(new Blob([record.patch],{type:'text/plain'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
