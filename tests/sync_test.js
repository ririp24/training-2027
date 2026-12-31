// Deterministic sync test. All network calls and storage are mocked; no credentials required.
'use strict';
const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const elements = {};
const handlers = {};
function storage() {
  const items = {};
  return {
    getItem(key) { return items[key] ?? null; },
    setItem(key, value) { items[key] = value; },
    removeItem(key) { delete items[key]; }
  };
}
const panel = {innerHTML: '', contains: () => false};
let remote = null;
let sha = 0;
let privateRepo = true;
let writes = 0;
const repo = 'owner/private-repo';
const response = (status, data) => ({status, ok: status < 400, json: async () => data});
const context = {
  console, JSON, TextEncoder, TextDecoder, Uint8Array, AbortController, atob, btoa,
  async fetch(url, options) {
    assert(url.startsWith('https://api.github.com/repos/' + repo));
    if (url === 'https://api.github.com/repos/' + repo) {
      return response(200, {private: privateRepo, visibility: privateRepo ? 'private' : 'public', default_branch: 'main'});
    }
    if (options.method === 'GET') {
      return remote
        ? response(200, {type: 'file', encoding: 'base64', content: Buffer.from(JSON.stringify(remote)).toString('base64'), sha: String(sha)})
        : response(404, {});
    }
    const body = JSON.parse(options.body);
    if (remote && body.sha !== String(sha)) return response(409, {});
    remote = JSON.parse(Buffer.from(body.content, 'base64').toString());
    sha++;
    writes++;
    return response(200, {content: {sha: String(sha)}});
  },
  localStorage: storage(),
  sessionStorage: storage(),
  setTimeout, clearTimeout,
  setInterval: () => 0,
  confirm: () => true,
  document: {
    activeElement: null,
    hidden: false,
    getElementById: id => id === 'sync-panel' ? panel : elements[id],
    querySelectorAll: () => [],
    addEventListener: (event, fn) => { handlers[event] = fn; }
  },
  window: {addEventListener: () => {}}
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sync.js'), 'utf8'), context);

const merge = context.window.TrainingSyncMerge;
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(merge({a: {x: 1, y: 1}}, {a: {x: 2, y: 1}}, {a: {x: 1, y: 2}}).data)),
  {a: {x: 2, y: 2}}
);
assert.strictEqual(merge({a: [1]}, {a: [2]}, {a: [3]}).conflicts.length, 1);
let local = {version: 1, logs: {x: {a: 1}}, plans: {}, settings: {}, goals: [], reviews: {}, template: []};
const downloads = [];
context.window.TrainingSync.init({
  get: () => local,
  valid: data => data?.version === 1,
  apply: data => { local = data; },
  download: (name, data) => { downloads.push({name, data}); }
});
elements['sync-repo'] = {value: repo};
// Synthetic value accepted only by the mocked HTTP client; it is not a credential.
elements['sync-token'] = {value: 'github_pat_example'};
elements['sync-remember'] = {checked: false};
const click = action => handlers.click({target: {closest: () => ({dataset: {sync: action}})}});
const delay = () => new Promise(resolve => setTimeout(resolve, 40));

(async () => {
  handlers.submit({target: {id: 'sync-connect-form'}, preventDefault() {}});
  await delay();
  assert.strictEqual(writes, 1);
  assert.strictEqual(remote.logs.x.a, 1);
  assert(!JSON.stringify(remote).includes('github_pat_example'), 'Token must not enter synced data');

  local.logs.y = {a: 2};
  remote.logs.z = {a: 3};
  sha++;
  click('now');
  await delay();
  assert.strictEqual(writes, 2);
  assert.strictEqual(local.logs.z.a, 3);
  assert.strictEqual(remote.logs.y.a, 2);

  local.logs.x.a = 5;
  remote.logs.x.a = 6;
  sha++;
  click('now');
  await delay();
  assert.strictEqual(writes, 2);
  assert(panel.innerHTML.includes('Sync paused'));
  assert.strictEqual(local.logs.x.a, 5);
  assert.strictEqual(remote.logs.x.a, 6);
  click('use-remote');
  await delay();
  assert.strictEqual(local.logs.x.a, 6);
  assert.strictEqual(downloads[0].data.logs.x.a, 5);

  privateRepo = false;
  local.logs.q = {a: 9};
  click('now');
  await delay();
  assert.strictEqual(writes, 2);
  assert.strictEqual(local.logs.q.a, 9);

  console.log('PASS: private upload, independent merge, conflicting write paused, explicit resolution and backup, public repository upload blocked, token excluded');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
