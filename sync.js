/* Optional single-user synchronization to a separate private GitHub repository. */
(() => {
  'use strict';
  const CONFIG='training-2027.sync.config.v1', SESSION='training-2027.sync.session.v1',
    REMEMBER='training-2027.sync.remember.v1', BASE='training-2027.sync.base.v1';
  const FILE='training-data.json', API='https://api.github.com', MAX=950000;
  const copy=v=>JSON.parse(JSON.stringify(v));
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const canonical=v=>Array.isArray(v)?v.map(canonical):plain(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
  const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  const own=(v,k)=>v!=null&&Object.prototype.hasOwnProperty.call(v,k);
  const safely=(fn,fallback=null)=>{try{return fn()}catch{return fallback}};
  const read=(store,key)=>safely(()=>JSON.parse(store.getItem(key)));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const repoPattern=/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
  const validRepo=s=>repoPattern.test(s)&&!['.','..'].includes(s.split('/')[1]);
  const validToken=s=>typeof s==='string'&&/^github_pat_[A-Za-z0-9_]+$/.test(s);
  const enc=s=>{const bytes=new TextEncoder().encode(s);if(bytes.length>MAX)throw Error('Data exceeds the 950 KB sync limit. Export a backup before continuing.');let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw)};
  const dec=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
  let adapter=null, config=null, token='', base=null, status='Not connected', tone='muted', conflict=null,
    timer=null, busy=false, rerun=false, epoch=0, controller=null, interval=null, applying=false, savedWarning=false;
  const remove=(store,key)=>safely(()=>store.removeItem(key));
  function write(store,key,value){
    try{store.setItem(key,JSON.stringify(value));return true}catch{savedWarning=true;return false}
  }
  function setStatus(message,kind='muted'){
    status=message;tone=kind;
    document.querySelectorAll('[data-sync-status]').forEach(el=>{el.textContent=status;el.dataset.tone=tone});
  }
  function getLocal(){return copy(adapter.get())}
  function recordBase(data,sha){
    base={repo:config.repo,sha,data:copy(data)};
    write(localStorage,BASE,base);
  }
  function applyLocal(data){
    if(!adapter.valid(data))throw Error('The synchronized data failed validation. Nothing was replaced.');
    applying=true;
    try{adapter.apply(copy(data))}finally{applying=false}
  }
  // A conservative three-way merge: objects merge by key, arrays are atomic.
  // Independent dated plans, logs, and review fields merge; simultaneous edits to
  // the same ordered workout or goal list are surfaced for explicit resolution.
  const ABSENT=Symbol('absent');
  const same=(a,b)=>a===ABSENT||b===ABSENT?a===b:equal(a,b);
  function threeWay(common,local,remote){
    const conflicts=[];
    function walk(b,l,r,path){
      if(same(l,r))return l;
      if(same(l,b))return r;
      if(same(r,b))return l;
      if(plain(l)&&plain(r)&&(plain(b)||b===ABSENT)){
        const out=Object.create(null);
        const keys=new Set([...Object.keys(b===ABSENT?{}:b),...Object.keys(l),...Object.keys(r)]);
        for(const key of keys){
          const v=walk(own(b===ABSENT?{}:b,key)?b[key]:ABSENT,own(l,key)?l[key]:ABSENT,own(r,key)?r[key]:ABSENT,path.concat(key));
          if(v!==ABSENT)Object.defineProperty(out,key,{value:v,enumerable:true,writable:true,configurable:true});
        }
        return out;
      }
      conflicts.push(path.join(' / ')||'Training data');return l;
    }
    const merged=walk(common,local,remote,[]);
    return {data:merged,conflicts};
  }
  function requestSync(delay=1800){
    if(!config||!token||conflict||applying)return;
    if(busy){rerun=true;return}
    clearTimeout(timer);timer=setTimeout(()=>run(),delay);
  }
  async function api(path,options,expectedEpoch){
    if(expectedEpoch!==epoch||!config||!token)throw Error('Connection changed.');
    const response=await fetch(API+path,{redirect:'error',cache:'no-store',
      method:options?.method||'GET',signal:controller?.signal,
      headers:{Accept:'application/vnd.github+json','Authorization':'Bearer '+token,
        'X-GitHub-Api-Version':'2022-11-28',...(options?.body?{'Content-Type':'application/json'}:{})},
      ...(options?.body?{body:JSON.stringify(options.body)}:{})});
    if(expectedEpoch!==epoch)throw Error('Connection changed.');
    if(response.status===404&&options?.allow404)return null;
    if(response.status===409||response.status===422){const err=Error('GitHub changed or rejected the file. Retrying safely.');err.retry=true;throw err}
    if(response.status===401)throw Error('GitHub rejected the token. Reconnect with a valid fine-grained token.');
    if(response.status===403||response.status===429)throw Error('GitHub denied access or rate-limited requests. Check Contents read/write permission and try later.');
    if(response.status===404)throw Error('Private repository not found or token does not have access.');
    if(!response.ok)throw Error('GitHub request failed (HTTP '+response.status+'). Local data remains on this device.');
    return response.json();
  }
  async function metadata(e){
    const r=await api('/repos/'+config.repo,null,e);
    if(!r||r.private!==true||(r.visibility&&r.visibility!=='private'))throw Error('Sync requires a separate PRIVATE GitHub repository. No data was uploaded.');
    if(!r.default_branch)throw Error('Initialize the private repository with a README first.');
    return r.default_branch;
  }
  async function fetchRemote(branch,e){
    const r=await api('/repos/'+config.repo+'/contents/'+FILE+'?ref='+encodeURIComponent(branch),{allow404:true},e);
    if(!r)return null;
    if(r.type!=='file'||r.encoding!=='base64'||typeof r.content!=='string'||!r.sha)throw Error('GitHub data is not a supported JSON file. No data was replaced.');
    const data=JSON.parse(dec(r.content));
    if(!adapter.valid(data))throw Error('Remote JSON is not valid training data. Export your local backup and verify the private repository.');
    return {data,sha:r.sha};
  }
  async function upload(data,remote,branch,e){
    if(!adapter.valid(data))throw Error('Combined data failed validation. Export backups and resolve manually.');
    const body={message:'Update training data',content:enc(JSON.stringify(data)),branch};
    if(remote)body.sha=remote.sha;
    // Metadata is rechecked immediately before any upload.
    if(await metadata(e)!==branch)throw Error('Default branch changed. Try again.');
    const result=await api('/repos/'+config.repo+'/contents/'+FILE,{method:'PUT',body},e);
    if(!result?.content?.sha)throw Error('GitHub save response was incomplete. Sync again to check the remote version.');
    return result.content.sha;
  }
  function stopWithConflict(remote,reason,paths=[]){
    conflict={remote:copy(remote),reason,paths};setStatus('Sync paused — choose a version in Settings.','warn');
    renderPanel(true);
  }
  async function reconcile(remote,branch,e){
    let local=getLocal();
    if(!remote){
      if(base){stopWithConflict({data:copy(base.data),sha:null},'The GitHub data file disappeared. Export both versions and reconnect to recreate it.');return}
      // Connect explicitly states that an empty private repo is initialized from this device.
      const sha=await upload(local,null,branch,e);
      recordBase(local,sha);return;
    }
    if(!base){
      if(equal(local,remote.data)){recordBase(remote.data,remote.sha);return}
      stopWithConflict(remote,'This repository already has data. No common version is available. Download both copies before choosing a starting version.');return;
    }
    if(equal(local,remote.data)){recordBase(remote.data,remote.sha);return}
    const merged=threeWay(base.data,local,remote.data);
    if(merged.conflicts.length||!adapter.valid(merged.data)){
      stopWithConflict(remote,'Both devices changed overlapping or incompatible data.',merged.conflicts);return;
    }
    if(equal(merged.data,remote.data)){
      recordBase(remote.data,remote.sha);
      if(!equal(local,remote.data))applyLocal(remote.data);
      return;
    }
    const sha=await upload(merged.data,remote,branch,e);
    const current=getLocal();
    recordBase(merged.data,sha);
    // Edits made during the request are retained and scheduled for another sync.
    const next=threeWay(local,current,merged.data);
    if(next.conflicts.length||!adapter.valid(next.data)){
      stopWithConflict({data:merged.data,sha},'This device changed overlapping data while saving.',next.conflicts);return;
    }
    if(!equal(current,next.data))applyLocal(next.data);
    if(!equal(next.data,merged.data))rerun=true;
  }
  async function run(resolve=null){
    if(!config||!token||(conflict&&!resolve))return;
    if(busy){rerun=true;return}
    busy=true;rerun=false;clearTimeout(timer);
    const e=epoch;controller=new AbortController();
    setStatus('Syncing…');
    try{
      const branch=await metadata(e),remote=await fetchRemote(branch,e);
      if(resolve){
        if(!remote||remote.sha!==conflict?.remote.sha){stopWithConflict(remote||conflict.remote,'Remote data changed since the conflict was shown. Review the versions again.');return}
        const current=getLocal();
        if(resolve==='remote'){
          adapter.download('training-local-before-resolution.json',current);
          recordBase(remote.data,remote.sha);conflict=null;applyLocal(remote.data);
        }else{
          adapter.download('training-github-before-resolution.json',remote.data);
          const sha=await upload(current,remote,branch,e);
          recordBase(current,sha);conflict=null;if(!equal(getLocal(),current))rerun=true;
        }
        renderPanel(true);
      }else await reconcile(remote,branch,e);
      if(!conflict)setStatus('Synced '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+(savedWarning?' · browser storage limited':''),'good');
    }catch(err){
      if(e!==epoch)return;
      if(err.retry&&!resolve){rerun=true;setStatus('Remote changed; checking again…','warn')}
      else setStatus((err.name==='TypeError'||err.name==='AbortError')?'Offline or network blocked — local changes retained.':String(err.message||'Sync failed.'),'warn');
    }finally{
      if(e===epoch){busy=false;controller=null;if(rerun&&!conflict)requestSync(2200)}
    }
  }
  function connect(repo,t,remember){
    repo=repo.trim();t=t.trim();
    if(!validRepo(repo)||!validToken(t)){setStatus('Enter owner/private-repo and a fine-grained github_pat_ token.','warn');return}
    epoch++;controller?.abort();clearTimeout(timer);busy=false;conflict=null;rerun=false;
    config={repo,remember:Boolean(remember)};token=t;
    write(localStorage,CONFIG,config);
    remove(localStorage,REMEMBER);remove(sessionStorage,SESSION);
    write(remember?localStorage:sessionStorage,remember?REMEMBER:SESSION,{repo,token:t});
    const cached=read(localStorage,BASE);base=cached?.repo===repo&&adapter.valid(cached.data)?cached:null;
    renderPanel(true);run();
  }
  function disconnect(){
    epoch++;controller?.abort();controller=null;clearTimeout(timer);busy=false;rerun=false;
    remove(localStorage,CONFIG);remove(localStorage,REMEMBER);remove(sessionStorage,SESSION);remove(localStorage,BASE);
    config=null;token='';base=null;conflict=null;setStatus('Not connected');renderPanel(true);
  }
  function panelHtml(){
    const connected=Boolean(config&&token);
    return '<div class="section-head"><div><h3>GitHub sync</h3><p>Use the same private data repository on your laptop and phone. Workout data never belongs in the public site repository.</p></div><span class="badge" data-sync-status data-tone="'+tone+'" role="status">'+esc(status)+'</span></div><div class="section-body">'+
      (connected?'<p>Connected data repository: <strong>'+esc(config.repo)+'</strong></p><div class="actions"><button type="button" data-sync="now" class="primary">Sync now</button><button type="button" data-sync="disconnect">Disconnect</button></div><p class="footer-note">Changes sync automatically after editing, when you return to this tab, and every 45 seconds while visible. Offline edits remain local until the connection returns. Use one tab per device. Compact JSON sync is limited to 950 KB; export backups regularly.</p>':
      '<form id="sync-connect-form" class="field"><label for="sync-repo">Private repository (owner/repo)</label><input id="sync-repo" placeholder="username/training-data" value="'+esc(config?.repo||'')+'" autocomplete="off" required><label for="sync-token">Fine-grained GitHub token</label><input id="sync-token" type="password" autocomplete="off" required placeholder="github_pat_…"><label class="smalltext"><input type="checkbox" id="sync-remember" '+(config?.remember?'checked':'')+'> Remember token on this trusted device</label><p class="footer-note">Default: token is held in session storage for this tab. Remembering stores it in this browser’s persistent storage, accessible to scripts on the site origin. Only use a dedicated fine-grained token limited to Contents read/write in the separate private repository. Never enter a broad account token.</p><button type="submit" class="primary">Connect GitHub</button><p class="footer-note">If the repository is empty, connecting creates its training-data.json from the current device. If it already contains different data, you must choose a version before replacing anything.</p></form>')+
      (conflict?'<div class="notice sync-conflict"><h3>Sync paused</h3><p>'+esc(conflict.reason)+'</p>'+(conflict.paths.length?'<p>Conflicting fields: '+esc(conflict.paths.slice(0,8).join('; '))+'</p>':'')+'<p>Download both copies. Choosing a version replaces the other version after saving a downloadable backup. No data is overwritten while paused.</p><div class="actions"><button type="button" data-sync="export-local">Download this device</button><button type="button" data-sync="export-remote">Download GitHub copy</button>'+(conflict.remote.sha?'<button type="button" data-sync="use-remote">Use GitHub version</button><button type="button" data-sync="use-local">Use this device version</button>':'')+'</div></div>':'')+'</div>';
  }
  function renderPanel(force=false){
    const panel=document.getElementById('sync-panel');if(!panel)return;
    if(!force&&panel.contains(document.activeElement))return;
    panel.innerHTML=panelHtml();
  }
  function init(next){
    adapter=next;config=read(localStorage,CONFIG);
    if(!config||!validRepo(config.repo))config=null;
    const auth=read(sessionStorage,SESSION)||read(localStorage,REMEMBER);
    token=config&&auth?.repo===config.repo&&validToken(auth.token)?auth.token:'';
    const cached=read(localStorage,BASE);
    base=config&&cached?.repo===config.repo&&adapter.valid(cached.data)?cached:null;
    if(config&&!token)setStatus('Reconnect on this tab');
    if(config&&token){setStatus('Checking GitHub…');requestSync(200)}
    document.addEventListener('submit',e=>{
      if(e.target.id!=='sync-connect-form')return;
      e.preventDefault();connect(document.getElementById('sync-repo').value,document.getElementById('sync-token').value,document.getElementById('sync-remember').checked);
    });
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-sync]');if(!b)return;
      const act=b.dataset.sync;
      if(act==='now')run();
      else if(act==='disconnect'){if(confirm('Disconnect GitHub sync on this device? Local workout data stays here.'))disconnect()}
      else if(act==='export-local')adapter.download('training-local-conflict.json',getLocal());
      else if(act==='export-remote'&&conflict)adapter.download('training-github-conflict.json',conflict.remote.data);
      else if(act==='use-remote'&&conflict&&confirm('Replace this device’s data with the GitHub version? A backup of this device will download first.'))run('remote');
      else if(act==='use-local'&&conflict&&confirm('Replace GitHub data with this device’s version? A backup of the GitHub version will download first.'))run('local');
    });
    window.addEventListener('focus',()=>requestSync(300));
    window.addEventListener('online',()=>requestSync(200));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestSync(200)});
    interval=setInterval(()=>{if(!document.hidden)requestSync(0)},45000);
    renderPanel(true);
  }
  const onRender=()=>{renderPanel(true);setStatus(status,tone)};
  function changed(){if(!applying&&config&&token&&!conflict){setStatus('Local changes pending…');requestSync()}}
  window.TrainingSync={init,changed,onRender};
  // Pure merge hook is useful for deterministic offline testing.
  window.TrainingSyncMerge=threeWay;
})();
