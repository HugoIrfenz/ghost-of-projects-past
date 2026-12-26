import {Blocked} from './repair.mjs';

export function gateway(base,provider){
  if(!['github','openai'].includes(provider)||typeof base!=='string')throw new Blocked('Unexpected gateway URL.');
  const match=/^(?:http:\/\/sprite\.internal|https:\/\/api\.sprites\.dev)\/v1\/gateway\/(github|openai)(?:\/[\w-]+)?\/?$/.exec(base);
  if(!match||match[1]!==provider||base.trim()!==base)throw new Blocked('Unexpected gateway URL. Check the Sprite connector.');
  return base.replace(/\/$/,'');
}
