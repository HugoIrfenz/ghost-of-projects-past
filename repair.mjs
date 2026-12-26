// Compare the same five facts for every candidate. The first is the replay input.
// Source is interpreted as a tiny, closed comparison language. No eval or import.
export const projects = [
  {id:'space', name:'Space Explorer', days:487, message:'fix collision tomorrow',
    line:'export const hit = (distance, radius) => distance OP radius;',
    reason:'Count exact contact with the asteroid as a collision.',
    cases:[[10,10,true],[0,10,true],[9,10,true],[11,10,false],[21,20,false]]},
  {id:'snow', name:'Snowfall', days:312, message:'make it snow at zero',
    line:'export const snow = (temperature) => temperature OP 0;',
    reason:'Include the freezing point in the snowfall rule.',
    cases:[[0,0,true],[-1,0,true],[-12,0,true],[0.1,0,false],[12,0,false]]},
  {id:'gift', name:'Gift Express', days:192, message:'deliver the very last gift',
    line:'export const complete = (delivered, target) => delivered OP target;',
    reason:'Mark the route complete as soon as the delivery target is met.',
    cases:[[3,3,true],[2,3,false],[0,3,false],[4,3,true],[7,5,true]]}
];
for (const spec of projects) {
  spec.cases.forEach(Object.freeze);
  Object.freeze(spec.cases);
  Object.freeze(spec);
}
Object.freeze(projects);

export class Blocked extends Error {}
const comparisons = new Map([
  ['<',(a,b)=>a<b], ['<=',(a,b)=>a<=b], ['>',(a,b)=>a>b], ['>=',(a,b)=>a>=b],
  ['===',(a,b)=>a===b], ['!==',(a,b)=>a!==b]
]);
const lineFor = (spec, op) => spec.line.replace('OP',op) + '\n';

function parse(spec,source) {
  for (const op of comparisons.keys()) {
    if (lineFor(spec,op)===source) return op;
  }
  throw new Blocked('Unsupported source. Use the exact demo declaration with LF endings and one comparison.');
}

export function measure(spec,source) {
  const op = parse(spec,source);
  const compare = comparisons.get(op);
  const checks = spec.cases.map(([left,right,expected])=>({
    left,right,expected,actual:compare(left,right)
  }));
  const passed = checks.filter(x=>x.actual===x.expected).length;
  return {op,checks,passed,total:checks.length,boundary:checks[0].actual};
}

export function baseline(spec,source) {
  const b = measure(spec,source);
  return {beforePassed:b.passed,total:b.total,boundaryBefore:b.boundary};
}

export function verify(spec,original,patched) {
  const b = measure(spec,original);
  if (b.passed===b.total) throw new Blocked('All baseline checks pass. Choose a revision that reproduces the bug.');
  if (original===patched) throw new Blocked('Refusing an empty change.');
  const a = measure(spec,patched);
  if (a.passed!==a.total) throw new Blocked('The candidate failed verification. No patch was issued.');
  if (b.boundary || b.passed!==b.total-1) throw new Blocked('Only an isolated equality regression is supported.');
  return {b,a};
}

export function repair(spec,source,origin,proposal) {
  const b = measure(spec,source);
  if (b.passed===b.total) throw new Blocked('All baseline checks pass. Choose a revision that reproduces the bug.');
  const candidates = proposal ? [proposal.line] : [...comparisons.keys()].filter(op=>op!==b.op)
    .map(op=>lineFor(spec,op)).filter(code=>measure(spec,code).passed===b.total);
  if (candidates.length!==1) throw new Blocked('No unique repair passed every check.');
  const [patched] = candidates;
  const {a} = verify(spec,source,patched);
  const path = 'fixtures/'+spec.id+'.mjs';
  const diff = [
    'diff --git a/'+path+' b/'+path, '--- a/'+path,'+++ b/'+path,'@@ -1 +1 @@',
    '-'+source.trimEnd(),'+'+patched.trimEnd(),''
  ].join('\n');
  const steps = [
    origin.mode==='github' ? 'Read '+path+' from '+origin.repo+' at '+origin.sha.slice(0,10)+' via the GitHub connector.' : 'Read '+path+' from the local sample.',
    'Reproduced the boundary failure. '+b.passed+'/'+b.total+' checks passed.',
    proposal ? (proposal.provider||'Codex')+' · '+proposal.diagnosis : 'Tried '+(comparisons.size-1)+' alternate comparisons. One passed every check.',
    'Replaced '+b.op+' with '+a.op+' in a copy. '+a.passed+'/'+a.total+' checks passed on replay.'
  ];
  return {
    proposal,total:b.total,beforePassed:b.passed,afterPassed:a.passed,
    boundaryBefore:b.boundary,boundaryAfter:a.boundary,
    checks:b.checks.map((x,i)=>({left:x.left,right:x.right,expected:x.expected,before:x.actual,after:a.checks[i].actual})),
    diff,steps,
    draft:'Fix the boundary case in '+spec.name+'\n\n'+spec.reason+'\n\nChanged `'+b.op+'` to `'+a.op+'` in `'+path+'`.\n\nVerification on the same '+b.total+' cases improved from '+b.passed+'/'+b.total+' to '+a.passed+'/'+a.total+'.',
    verifiedAt:new Date().toISOString()
  };
}
