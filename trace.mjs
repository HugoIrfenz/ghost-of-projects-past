// Operator-only tool. Repository tests are executable code. Use only on trusted local projects.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';

export function trace(repo,out){
 const cwd=resolve(repo),target=resolve(out);
 const scratch=mkdtempSync(join(tmpdir(),'ghost-history-'));
 const opts={timeout:15000,stdio:['pipe','pipe','pipe'],maxBuffer:2**20};
 const git=(...args)=>execFileSync('git',['-c','core.hooksPath=/dev/null','--no-pager',...args],{...opts,cwd,encoding:'utf8'});
 try{
  const revisions=git('rev-list','--first-parent','-n','12','HEAD').trim().split('\n');
  const head=revisions[0];
  const snapshot=git('ls-tree','-rz',head).split('\0').filter(Boolean);
  if(snapshot.length>250)throw Error('Use a smaller trusted snapshot (250 files maximum).');
  const files=snapshot.map(row=>{
   const [meta,path]=row.split('\t');
   if(!meta.startsWith('100644 blob ')||!/^([\w-]+\/)*[\w-]+[.\w-]*$/.test(path)||path.includes('..'))throw Error('Unsupported tree entry');
   return [path,execFileSync('git',['cat-file','blob',meta.split(' ')[2]],{...opts,cwd})];
  });
  const tests=files.filter(([p])=>/\.test\.[cm]?js$/.test(p)).map(([p])=>p);
  if(!tests.length)throw Error('No tracked Node tests');
  function trial(patch=''){
   const dir=mkdtempSync(join(scratch,'trial-'));
   for(const [name,data] of files){
    mkdirSync(resolve(dir,name,'..'),{recursive:true});
    writeFileSync(join(dir,name),data);
   }
   if(patch)execFileSync('git',['apply','--unidiff-zero','-'],{...opts,cwd:dir,input:patch});
   let output;
   try{output=execFileSync(process.execPath,['--test','--test-reporter=tap',...tests],{...opts,cwd:dir,env:{PATH:process.env.PATH,HOME:dir,TMPDIR:dir},encoding:'utf8'})}
   catch(e){if(e.status!==1)throw e;output=String(e.stdout)}
   const n=key=>Number(output.match(new RegExp('^# '+key+' (\\d+)','m'))?.[1]);
   const total=n('tests'),passed=n('pass'),failed=n('fail');
   if(!total||passed+failed!==total)throw Error('Incomplete or skipped tests');
   return {passed,total,failed,failures:[...output.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1])};
  }
  const before=trial();
  if(!before.failed)throw Error('No failing tests at HEAD');
  const attempts=[];
  for(const rev of revisions.slice(1)){
   const paths=git('diff','--name-only','--diff-filter=M',head,rev,'--').trim().split('\n').filter(p=>/\.[cm]?js$/.test(p)&&!tests.includes(p)&&files.some(([name])=>name===p));
   for(const path of paths){
    const diff=git('diff','--no-color','--no-ext-diff','--no-textconv','-U0',head,rev,'--',path);
    const [header,...hunks]=diff.split(/(?=^@@ -)/m);
    for(const hunk of hunks.reverse()){
     if(attempts.length>=20)throw Error('Trial limit reached');
     const candidate=header+hunk;
     const after=trial(candidate);
     attempts.push({path,rev,passed:after.passed});
     if(after.total!==before.total||after.failed)continue;
     const repeat=trial(candidate);
     if(repeat.failed||repeat.total!==before.total)continue;
     // Rebuild a conventional contextual patch against HEAD, preserving unrelated changes.
     const checkout=mkdtempSync(join(scratch,'patch-'));
     mkdirSync(resolve(checkout,path,'..'),{recursive:true});
     writeFileSync(join(checkout,path),files.find(([name])=>name===path)[1]);
     const local=(...args)=>execFileSync('git',args,{...opts,cwd:checkout,encoding:'utf8'});
     local('init','-q');local('add','--',path);
     execFileSync('git',['apply','--unidiff-zero','-'],{...opts,cwd:checkout,input:candidate});
     const patch=local('diff','--no-color','--no-ext-diff','--',path);
     if(!patch||trial(patch).passed!==before.total)throw Error('Final patch failed replay');
     const evidence={head,subject:git('log','-1','--format=%s',head).trim(),from:rev,path,tests,before,after,attempts,patch};
     mkdirSync(target,{mode:0o700});
     writeFileSync(join(target,'repair.patch'),patch);
     writeFileSync(join(target,'report.json'),JSON.stringify(evidence,null,2));
     return evidence;
    }
   }
  }
  throw Error('No isolated historical edit restored the suite');
 }finally{rmSync(scratch,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==5||process.argv[2]!=='--trusted')throw Error('Usage: node trace.mjs --trusted REPO NEW_OUTPUT_DIRECTORY');
 console.log(JSON.stringify(trace(process.argv[3],process.argv[4]),null,2));
}
