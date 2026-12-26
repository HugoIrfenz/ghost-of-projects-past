import {gateway} from './gateway.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Blocked, projects } from './repair.mjs';

const run = promisify(execFile);
async function discover() {
  try {
    const {stdout} = await run('sprite-env',['connectors','find','github'],{timeout:4000,maxBuffer:128*1024});
    return JSON.parse(stdout);
  } catch {
    throw new Blocked('Check sprite-env connectors find github inside a Sprite with a GitHub connector.');
  }
}

async function readJSON(fetcher,url) {
  try {
    const response = await fetcher(url,{
      redirect:'error', signal:AbortSignal.timeout(8000),
      headers:{Accept:'application/vnd.github+json','User-Agent':'Ghost-of-Projects-Past'}
    });
    if(response.status===404) throw new Blocked('GitHub returned HTTP 404. Check the connected account, private repository access, revision and file path.');
    if (!response.ok) throw new Blocked('GitHub connector returned HTTP '+response.status+'. Check the repository, pin and read permissions.');
    let size=0;
    const chunks=[];
    for await (const chunk of response.body) {
      size+=chunk.length;
      if (size>128*1024) throw new Blocked('GitHub response exceeded the demo budget. Use a smaller example.');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch(e) {
    if (e instanceof Blocked) throw e;
    throw new Blocked('Connector unavailable. Check Sprite access and retry.');
  }
}

export function githubSource({repo,sha},find=discover,fetcher=fetch) {
  if (!/^[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}$/i.test(repo||'') ||
      ['.','..'].includes(repo.split('/')[1]) || !/^[a-f0-9]{40}$/.test(sha||'')) {
    throw new Error('Set DEMO_REPO=owner/name and DEMO_SHA to a full 40-character lowercase commit hash.');
  }
  return async function load(id) {
    if (!projects.some(p=>p.id===id)) throw new Blocked('Unknown project.');
    const found = await find();
    if (found?.match!=='connected') {
      throw new Blocked(found?.match==='restricted'
        ? 'Ask the owner to allow this Sprite read access to the demo repository.'
        : 'Connect GitHub to this Sprite in the Fly dashboard and retry.');
    }
    const root=gateway(found.connector?.gateway_base_url,'github')+'/repos/'+repo;
    const path='fixtures/'+id+'.mjs';
    const commits=await readJSON(fetcher,root+'/commits?sha='+sha+'&path='+path+'&per_page=1');
    const item=commits?.[0];
    const timestamp=Date.parse(item?.commit?.committer?.date);
    const message=item?.commit?.message;
    if (!Number.isFinite(timestamp) || typeof message!=='string' || !/^[a-f0-9]{40}$/.test(item?.sha||'')) {
      throw new Blocked('No valid file history found. Check the demo file and pinned commit.');
    }
    const file=await readJSON(fetcher,root+'/contents/'+path+'?ref='+sha);
    if (file?.path!==path || file.type!=='file' || file.encoding!=='base64' || typeof file.content!=='string' || file.content.length>2048) {
      throw new Blocked('Unexpected GitHub file. Check the pinned demo repository.');
    }
    const source = Buffer.from(file.content,'base64').toString('utf8');
    return {source, message:message.split(/[\n\r]/)[0].replace(/[\x00-\x1f\x7f]/g,' ').slice(0,120),
      days:Math.max(0,Math.floor((Date.now()-timestamp)/86400000)),lastCommit:item.sha};
  };
}
