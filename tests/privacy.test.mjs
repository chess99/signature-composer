import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('the editor stays sandboxed, offline and separate from the website trackers', async () => {
  const page = await read('index.html');
  const editor = await read('editor.html');
  assert.match(page, /sandbox="allow-scripts allow-downloads"/);
  assert.doesNotMatch(page, /<canvas|allow-same-origin/);
  assert.match(editor, /connect-src 'none'/);
  assert.match(editor, /<canvas id="drawing"/);
  assert.doesNotMatch(editor + await read('app.js'), /google-analytics|googletagmanager|hm\.baidu|cearlMetrics/);
});

test('the outer site only accepts known actions from the isolated editor', async () => {
  let receive;
  const events = [];
  const sender = { postMessage() {} };
  const editor = { contentWindow: sender, style: {}, addEventListener() {} };
  const env = {
    window: null, top: null, innerHeight: 800,
    location: { origin: 'https://cearl.cc', protocol: 'https:' },
    document: { getElementById: () => editor, createElement: () => ({}), head: { append() {} } },
    matchMedia: () => ({ matches: false }),
    addEventListener: (name, fn) => { if (name === 'message') receive = fn; },
    cearlMetrics: { track: name => events.push(name) },
  };
  env.window = env.top = env;
  runInNewContext(await read('host.js'), env);
  const send = (data, source = sender, origin = 'null') => receive({ data, source, origin });
  send('signature_start', {});
  send('signature_copy', sender, 'https://cearl.cc');
  send({ name: 'signature_download', extra: 'not allowed' });
  send('data:image/png;base64,not-allowed');
  send(625);
  assert.equal(editor.style.height, '625px');
  assert.deepEqual(events, []);
  const allowed = ['signature_start', 'signature_preview', 'signature_copy', 'signature_download'];
  for (const action of allowed) send(action);
  assert.deepEqual(events, allowed);
});
