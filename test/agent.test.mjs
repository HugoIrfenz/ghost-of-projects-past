import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {makeServer} from '../server.mjs';
import {projects,verify,repair} from '../repair.mjs';
import {githubSource} from '../github.mjs';
const sha='b'.repeat(40),repo='example/ghost';
const file=id=>'fixtures/'+id+'.mjs';
const fixture=id=>readFileSync(file(id),'utf8');
const gateway='https://api.sprites.dev/v1/gateway/github';
const find=async()=>({match:'connected',connector:{gateway_base_url:gateway}});
const post={method:'POST',headers:{'Content-Type':'application/json'},body:'{}'};
function temp(t){
  const path=mkdtempSync(join(tmpdir(),'ghost-'));
  t.after(()=>rmSync(path,{recursive:true,force:true}));
  return path;
}
async function start(t,opts){
  const server=makeServer({repo:undefined,sha:undefined,...opts});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  t.after(()=>new Promise(ok=>server.close(ok)));
  return (path,options)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,options);
}
for(const [i,p] of projects.entries()){
  test(p.name+' patch applies and runs against all five cases',async t=>{
    const stateDir=temp(t);
    const req=await start(t,{stateDir});
    const original=fixture(p.id);
    const {result,status}=await (await req('revive/'+p.id,post)).json();
    assert.equal(status,'revived');
    assert.equal(result.beforePassed,4);
    assert.equal(result.afterPassed,5);
    assert.deepEqual([result.boundaryBefore,result.boundaryAfter],[false,true]);
    const diff=await (await req('patch/'+p.id)).text();
    assert.equal(diff,result.diff);
    const work=temp(t);
    cpSync('fixtures',join(work,'fixtures'),{recursive:true});
    execFileSync('git',['apply','-'],{input:diff,cwd:work});
    const oldFn=Object.values(await import(pathToFileURL(join(process.cwd(),file(p.id)))))[0];
    const newFn=Object.values(await import(pathToFileURL(join(work,file(p.id)))))[0];
    const count=fn=>p.cases.filter(([a,b,out])=>fn(a,b)===out).length;
    assert.equal(count(oldFn),4);
    assert.equal(count(newFn),5);
    assert.equal(fixture(p.id),original);
    assert.deepEqual((await (await req('revive/'+p.id,post)).json()).result,result);
    const after=await start(t,{stateDir});
    assert.deepEqual((await (await after('projects')).json())[i].result,result);
    assert.equal((await after('reset',post)).status,200);
    assert.equal((await after('patch/'+p.id)).status,409);
  });
}
test('reject no-op, clean baseline, partial fixes and changes outside the grammar',()=>{
  const p=projects[0],src=fixture('space');
  assert.throws(()=>verify(p,src,src),/empty/);
  assert.throws(()=>repair(p,src.replace('<','<='),{}),/baseline/);
  assert.throws(()=>verify(p,src,src.replace('<','>=')),/failed/);
  assert.throws(()=>repair(p,src+'test()\n',{}),/Unsupported/);
  assert.throws(()=>p.cases[0][2]=false,TypeError);
});
test('HTTP rejects invalid routes, unapproved parameters, foreign origin and unverified downloads',async t=>{
  const req=await start(t,{stateDir:temp(t)});
  assert.equal((await req('revive/other',post)).status,404);
  assert.equal((await req('revive/snow',{...post,body:'{"id":"snow"}'})).status,400);
  assert.equal((await req('revive/gift',{...post,headers:{...post.headers,Origin:'https://example.test'}})).status,403);
  assert.equal((await req('patch/snow')).status,409);
  assert.equal((await req('../fixtures/space.mjs')).status,404);
});
const data=x=>new Response(JSON.stringify(x));
const history=[{sha,commit:{message:'Actual commit\nBody',committer:{date:'2026-11-02T00:00:00Z'}}}];
function blob(src){
  return data({type:'file',path:file('space'),encoding:'base64',content:Buffer.from(src).toString('base64')});
}
test('pinned connector read, run lock, isolated state and real provenance via stub',async t=>{
  const stateDir=temp(t);
  let proceed,entered;
  const waiting=new Promise(ok=>proceed=ok);
  const ready=new Promise(ok=>entered=ok);
  const calls=[];
  const fetcher=async(url,init)=>{
    calls.push(url);
    assert.equal(init.headers.Authorization,undefined);
    assert.equal(init.redirect,'error');
    entered();
    await waiting;
    return url.includes('/commits?')?data(history):blob(fixture('space'));
  };
  const req=await start(t,{stateDir,repo,sha,find,fetcher});
  const job=req('revive/space',post);
  await ready;
  assert.equal((await req('reset',post)).status,409);
  assert.equal((await req('revive/space',post)).status,409);
  proceed();
  const item=await (await job).json();
  assert.equal(item.mode,'github');
  assert.equal(item.message,'Actual commit');
  assert.equal(item.status,'revived');
  assert.equal(item.source,undefined);
  assert.deepEqual(calls,[gateway+'/repos/'+repo+'/commits?sha='+sha+'&path=fixtures/space.mjs&per_page=1',
    gateway+'/repos/'+repo+'/contents/fixtures/space.mjs?ref='+sha]);
  const local=await start(t,{stateDir});
  assert.equal((await local('patch/space')).status,409);
});
test('unsupported connector input fails without fallback, retry repairs supported source',async t=>{
  let okay=false;
  const fetcher=async url=>url.includes('/commits?')?data(history):blob(okay?fixture('space'):'export default 5');
  const req=await start(t,{stateDir:temp(t),repo,sha,find,fetcher});
  const response=await req('revive/space',post);
  assert.equal(response.status,422);
  assert.match((await response.json()).error,/Unsupported/);
  assert.equal((await req('patch/space')).status,409);
  okay=true;
  assert.equal((await req('revive/space',post)).status,200);
});
test('malformed repo, floating ref, missing grants, gateway and response failures',async()=>{
  assert.throws(()=>githubSource({repo:'x/..',sha}));
  assert.throws(()=>githubSource({repo,sha:'main'}));
  for(const match of ['restricted','available','none']) {
    await assert.rejects(githubSource({repo,sha},async()=>({match}))('space'),/Sprite/);
  }
  await assert.rejects(githubSource({repo,sha},async()=>({match:'connected',connector:{gateway_base_url:'https://example.test'}}))('space'),/gateway/);
  await assert.rejects(githubSource({repo,sha},find,async()=>new Response('sensitive',{status:403}))('space'),/403/);
  await assert.rejects(githubSource({repo,sha},find,async()=>new Response('x'.repeat(140000)))('space'),/budget/);
});

test('model sees only failed cases and history; independent verifier rejects incorrect answers',async t=>{
  for(const line of [fixture('space'), 'throw Error()\n',fixture('space').replace('<','>')]){
    const req=await start(t,{stateDir:temp(t),propose:async context=>{
      assert.equal(context.history,'fix collision tomorrow');
      assert.equal(context.failures.length,1);
      return {line,diagnosis:'incorrect'};
    }});
    assert.equal((await req('revive/space',post)).status,422);
    assert.equal((await req('patch/space')).status,409);
  }
});
test('model evidence restores independently from rules and never falls back on outage',async t=>{
  const stateDir=temp(t);
  const proposal={line:fixture('space').replace('<','<='),diagnosis:'Exact contact was missed.'};
  const req=await start(t,{stateDir,propose:async()=>proposal});
  assert.deepEqual((await (await req('revive/space',post)).json()).result.proposal,proposal);
  const rules=await start(t,{stateDir});
  assert.equal((await rules('patch/space')).status,409);
  const restarted=await start(t,{stateDir,propose:async()=>{throw Error('offline')}});
  assert.equal((await restarted('patch/space')).status,200);
  assert.equal((await restarted('revive/gift',post)).status,422);
  assert.equal((await restarted('patch/gift')).status,409);
});
test('read history and reproduce without invoking a model or issuing a patch',async t=>{
  let called=false;
  const req=await start(t,{stateDir:temp(t),repo,sha,find,fetcher:async url=>url.includes('/commits?')?data(history):blob(fixture('space')),propose:async()=>{called=true}});
  const report=await (await req('inspect/space',post)).json();
  assert.equal(report.status,'inspected');
  assert.equal(report.baseline.beforePassed,4);
  assert.equal(report.source,undefined);
  assert.equal(called,false);
  assert.equal((await req('patch/space')).status,409);
});

import {gateway as checkedGateway} from '../gateway.mjs';
test('Sprite internal gateway is provider-specific and rejects lookalikes and traversal',()=>{
 const base='http://sprite.internal/v1/gateway/github/abc-123';
 assert.equal(checkedGateway(base,'github'),base);
 for(const bad of [base+'/..',base+'?x',base.replace('internal','internal.example.com'),base.replace('github','openai'),base.replace('sprite.internal','api.sprites.dev')]){
   assert.throws(()=>checkedGateway(bad,'github'),/Unexpected gateway/);
 }
});
import {openAIEngine} from '../agent.mjs';
test('OpenAI gateway uses no local token, limits calls and verifies model output',async()=>{
 const base='http://sprite.internal/v1/gateway/openai/abc';
 const find=async()=>({match:'connected',connector:{gateway_base_url:base}});
 let calls=0;
 const propose=openAIEngine({find,fetcher:async(url,opt)=>{
  calls++;
  assert.equal(url,base+'/v1/chat/completions');
  assert.equal(opt.headers.Authorization,undefined);
  assert.equal(opt.redirect,'error');
  assert.equal(JSON.parse(opt.body).store,false);
  return data({choices:[{message:{content:JSON.stringify({line:fixture('space').replace('<','<='),diagnosis:'Edge contact'})}}]});
 }});
 const answer=await propose({});
 assert.equal(repair(projects[0],fixture('space'),{},answer).afterPassed,5);
 await assert.rejects(propose({}),/limit reached/);
 assert.equal(calls,1);
});

test('concurrent engines share a persistent budget even after a failed call',async t=>{
 const ledger=temp(t);
 let calls=0;
 const opts={ledger,find:async()=>({match:'connected',connector:{gateway_base_url:'http://sprite.internal/v1/gateway/openai/id'}}),fetcher:async()=>{calls++;return new Response('',{status:429})}};
 const attempts=await Promise.allSettled([openAIEngine(opts)({}),openAIEngine(opts)({})]);
 assert.equal(calls,1);
 assert.ok(attempts.every(x=>x.status==='rejected'));
 await assert.rejects(openAIEngine(opts)({}),/limit reached/);
 assert.equal(calls,1);
});
