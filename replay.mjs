// Compile a standalone, network-free replay from verified evidence.
import {readFileSync,writeFileSync} from 'node:fs';
import {projects,repair} from './repair.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(data.length!==projects.length)throw Error('Three completed records required');
for(const [i,p] of data.entries()){
 const spec=projects[i];
 const check=repair(spec,read('fixtures/'+spec.id+'.mjs'),p,p.result.proposal);
 if(p.id!==spec.id||check.diff!==p.result.diff||p.status!=='revived'||p.engine!=='OpenAI')throw Error('Evidence mismatch');
 p.repo='Private demo';
 p.result.steps[0]='Read fixtures/'+spec.id+'.mjs through the GitHub connector on a Sprite.';
}
const snap=JSON.stringify(data).replaceAll('<','\\u003c');
const scene=read('public/scene.js').replaceAll('export function','function');
const app=read('public/app.js').replace(/^import .*$/m,'')
 .replace(/async function api\(path,post=false\)\{[\s\S]*?\n\}/,`const records=${snap};
const opened=new Set();
async function api(path){
 if(path==='projects')return records.map(p=>({...p,result:null,status:'inspected'}));
 if(path.startsWith('revive/')){
  opened.add(selected);
  return records.find(p=>p.id===selected);
 }
 throw Error('Offline replay');
}`)
 .replace("p.engine+' · '+(live?'GitHub':'Samples')","'Recorded · OpenAI + GitHub'")
 .replace("'✦　Bring back to life'","'✦　Replay saved fix'")
 .replace("loading=true;render();\n try{\n  const p=await api", "loading=true;render();await new Promise(ok=>setTimeout(ok,500));\n try{\n  const p=await api")
 .replace("'Investigating with '+p.engine+'…'","'Replaying verified fix…'")
 .replace("$('download').href='/api/patch/'+p.id;", "const link=$('download');if(link.href)URL.revokeObjectURL(link.href);link.download=p.id+'.patch';link.href=URL.createObjectURL(new Blob([v.diff],{type:'text/plain'}));");
if(app.includes('fetch('))throw Error('Network code in offline replay');
const history=read('public/lantern.js').replace('export default','const record=')+read('public/history.js').replace(/^import .*$/m,'');
const css=read('public/style.css').replace(/url\(\/([\w-]+\.woff2)\)/g,(_,name)=>'url(data:font/woff2;base64,'+readFileSync(new URL('public/'+name,import.meta.url)).toString('base64')+')');
const html=read('public/index.html').replace('<link rel="stylesheet" href="/style.css">',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; img-src data:; connect-src \'none\'"><style>'+css+'</style>')
.replace(/<script type="module"[\s\S]*?<\/body>/,()=>'<script>'+history+'\n'+scene+'\n'+app+'</script></body>');
writeFileSync(process.argv[3],html);
