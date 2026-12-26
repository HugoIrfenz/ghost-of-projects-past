// Build a fresh teaching repository. No remotes, user config changes or network calls.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
if(!process.argv[2])throw Error('Provide a new output folder');
const cwd=resolve(process.argv[2]);
mkdirSync(cwd);
const git=(...args)=>execFileSync('git',['-c','user.name=Village Workshop','-c','user.email=demo@example.invalid','-c','commit.gpgsign=false','-c','core.hooksPath=/dev/null',...args],{cwd});
const put=(path,s)=>writeFileSync(resolve(cwd,path),s);
git('init','-q','-b','main');
put('README.md','# Lantern Run\n\nDeliver a lantern to every doorway, even when your sleigh crosses the entire porch in one frame.\n');
const scene=`export function arrives(from, to, porch, radius) {
  const closest = Math.max(Math.min(from, to), Math.min(porch, Math.max(from, to)));
  return Math.abs(closest - porch) <= radius;
}

export function points(streak) {
  return 10;
}
`;
put('route.mjs',scene);
put('route.test.mjs',`import test from 'node:test';
import assert from 'node:assert/strict';
import {arrives,points} from './route.mjs';
for(const [name,from,to,expected] of [
  ['slow approach',0,9,true],
  ['crosses the whole porch',0,20,true],
  ['reverse pass',17,3,true],
  ['stops early',0,7,false],
  ['already past',17,21,false],
  ['stationary on porch',10,10,true]
])test(name,()=>assert.equal(arrives(from,to,10,1),expected));
`);
git('add','.');git('commit','-qm','Catch doorways anywhere along the route');
put('route.mjs',scene.replace(/  const closest = .*;/,'  const closest = to;').replace('return 10;','return 10 + streak * 2;'));
put('route.test.mjs', (await import('node:fs')).readFileSync(resolve(cwd,'route.test.mjs'),'utf8')+"test('streak bonus',()=>assert.equal(points(3),16));\n");
git('commit','-qam','Speed up the sleigh and reward streaks. TODO fix skipped lanterns tomorrow');
console.log(cwd);
