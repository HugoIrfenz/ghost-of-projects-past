import {investigate,openAIEngine} from './agent.mjs';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseline, Blocked, projects, measure, repair } from './repair.mjs';
import { githubSource } from './github.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2'};
const sample=id=>readFileSync(join(root,'fixtures',id+'.mjs'),'utf8');
const publicError=e=>e instanceof Blocked? e.message:'Could not finish. Check file permissions and retry.';

export function makeServer({stateDir=join(root,'.state'),repo,sha,find,fetcher,propose,engine=propose?'Codex':'Rules'}={}) {
  const live=repo!==undefined||sha!==undefined;
  const load=live?githubSource({repo,sha},find,fetcher):async id=>({source:sample(id)});
  const origin=live?{mode:'github',repo,sha}:{mode:'sample'};
  const empty=()=>projects.map(spec=>({
    id:spec.id,engine,name:spec.name,...origin,status:'idle',result:null,
    days:live?null:spec.days,message:live?'Read the pinned commit to recover this story.':spec.message,
    baseline:live?null:baseline(spec,sample(spec.id))
  }));
  mkdirSync(stateDir,{recursive:true,mode:0o700});
  const path=join(stateDir,engine.toLowerCase(),live?'github-'+repo.replace('/','_')+'-'+sha+'.json':'samples.json');
  mkdirSync(join(stateDir,engine.toLowerCase()),{recursive:true,mode:0o700});
  let items=empty();
  // Recompute persisted evidence from the exact supported source when restoring.
  try {
    const saved=JSON.parse(readFileSync(path,'utf8'));
    items=items.map((p,i)=>{
      const entry=saved[i];
      if (!entry || entry.id!==p.id || entry.mode!==p.mode || entry.repo!==p.repo || entry.sha!==p.sha) return p;
      if (entry.status==='failed') return {...p,status:'failed',error:entry.error};
      if (entry.status!=='revived') return p;
      const source=live?entry.source:sample(p.id);
      const result=repair(projects[i],source,origin,entry.result.proposal);
      if (result.diff!==entry.result.diff) return p;
      result.verifiedAt=entry.result.verifiedAt;
      return {...p,message:entry.message,days:entry.days,lastCommit:entry.lastCommit,source,
        baseline:baseline(projects[i],source),result,status:'revived'};
    });
  } catch(e) {
    if (e.code!=='ENOENT') throw new Error('Unable to restore evidence. Preserve the previous state and use a fresh STATE_DIR.');
  }
  function save(next) {
    writeFileSync(path+'.tmp',JSON.stringify(next),{mode:0o600});
    renameSync(path+'.tmp',path);
    items=next;
  }
  const visible=({source,...item})=>item;
  let busy=false;
  return createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    const send=(status,value,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});
      res.end(type==='application/json'?JSON.stringify(value):value);
    };
    const fail=(code,error)=>send(code,{error});
    try {
      const url=req.url.split('?')[0];
      const [,verb,id]=url.match(/^\/api\/(patch|revive|inspect)\/([a-z]+)$/)||[];
      const i=items.findIndex(p=>p.id===id);
      if (req.method==='GET') {
        if(url==='/api/projects') return send(200,items.map(visible));
        if(verb==='patch'&&i>=0) {
          if(items[i].status!=='revived') return fail(409,'Verify this repair first.');
          res.setHeader('Content-Disposition','attachment; filename="'+id+'.patch"');
          return send(200,items[i].result.diff,'text/plain');
        }
        const filename=url==='/'?'index.html':url.slice(1);
        if (/^[\w-]+(?:\/[\w-]+)*\.[a-z0-9]+$/.test(filename) && Object.hasOwn(mime,extname(filename))) {
          try {
            const data=readFileSync(join(root,'public',filename));
            return send(200,data,mime[extname(filename)]);
          } catch(e) {if (e.code!=='ENOENT') throw e;}
        }
        return fail(404,'Not found.');
      }
      if(req.method!=='POST') return fail(405,'Unsupported method.');
      if(url!=='/api/reset'&&((verb!=='revive'&&verb!=='inspect')||i<0)) return fail(404,'Unknown project or route.');
      const {origin:from,host}=req.headers;
      if(from && from!=='http://'+host && from!=='https://'+host) return fail(403,'Use the same origin.');
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return fail(415,'Use application/json.');
      let body='';
      for await (const part of req) {
        if(body.length+part.length>1024) return fail(413,'Body too large.');
        body+=part.toString('utf8');
      }
      if (!/^\s*\{\s*\}\s*$/.test(body)) return fail(400,'Send an empty JSON object.');
      if (busy) return fail(409,'A repair is in progress. Retry in a moment.');
      if(url==='/api/reset') {save(empty());return send(200,items.map(visible));}
      const p=items[i];
      if(p.status==='revived') return send(200,visible(p));
      busy=true;
      try {
        items[i]={...p,status:'running',error:undefined};
        let next;
        try {
          const input=await load(id);
          const report=measure(projects[i],input.source);
          if(verb==='inspect'){
            next={...p,...input,baseline:baseline(projects[i],input.source),error:undefined,status:'inspected'};
            items[i]=next;
            return send(200,visible(next));
          }
          const proposal=propose && report.passed<report.total ? await propose({
            source:input.source,history:input.message??p.message,
            failures:report.checks.filter(c=>c.actual!==c.expected)
          }):undefined;
          const result=repair(projects[i],input.source,origin,proposal);
          next={...p,...input,baseline:baseline(projects[i],input.source),error:undefined,status:'revived',result};
        } catch(e) {
          next={...p,status:'failed',error:publicError(e)};
        }
        const updated=items.slice();
        updated[i]=next;
        save(updated);
        return send(next.status==='failed'?422:200,visible(next));
      } catch(e) {
        items[i]=p;
        throw e;
      } finally {busy=false;}
    } catch(e) {return fail(500,publicError(e));}
  });
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const host=process.env.HOST||'127.0.0.1';
  const mode=process.env.ENGINE||'rules';
  if(!['rules','codex','openai'].includes(mode))throw Error('Unknown repair engine');
  const propose=mode==='openai'?openAIEngine({ledger:join(process.env.STATE_DIR||join(root,'.state'),'model-attempts'),limit:Number(process.env.MODEL_CALLS||1)}):mode==='codex'?investigate:undefined;
  const server=makeServer({propose,engine:mode==='openai'?'OpenAI':undefined,stateDir:process.env.STATE_DIR || undefined,repo:process.env.DEMO_REPO,sha:process.env.DEMO_SHA});
  server.listen(Number(process.env.PORT||8080),host,()=>console.log('Ghost of Projects Past • http://'+host+':'+server.address().port));
}
