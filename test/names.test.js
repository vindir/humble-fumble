// Runs the script's own naming code: title-based names by default, URL names when the option is off,
// and _2/_3 suffixes when two rows share a title and format.
// Run: node test/names.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const src = fs.readFileSync(path.join(__dirname, '..', 'humble_fumble.user.js'), 'utf8');
const grab = (re, name) => { const m = src.match(re); assert(m, name + ' not found'); return m[0]; };
const code = [
  grab(/function normalizeForPath[\s\S]*?\n  }\n/, 'normalizeForPath'),
  grab(/const nameFromTitle = [^\n]*/, 'nameFromTitle'),
  grab(/function assignUniqueFileNames[\s\S]*?\n  }\n/, 'assignUniqueFileNames'),
  grab(/function getOrganizedPathParts[\s\S]*?\n  }\n/, 'getOrganizedPathParts'),
].join('\n');

const make = (setting) => {
  const state = { bundleName: 'Some Bundle', resources: [] };
  const safeGet = (k, d) => (setting === undefined ? d : setting);
  const api = new Function('state', 'safeGet', code + '\nreturn { assignUniqueFileNames, getOrganizedPathParts };')(state, safeGet);
  return { state, ...api };
};
const row = (title, ext) => ({ kind: 'file', productTitle: title, typeOrExt: ext, fileName: title.replace(/\s+/g, '_').replace(/:/g, '_') + '.' + ext });
const url = 'https://cdn.humble.com/humblebundle/comictitlevolume1.pdf?t=st=1~hmac=aa';

// default (setting unset): title wins over the URL name
let t = make();
t.state.resources = [row('Comic Title: Volume 1', 'pdf'), row('Comic Title: Volume 1', 'pdf'), row('Comic Title: Volume 1', 'epub')];
t.assignUniqueFileNames();
const names = t.state.resources.map((r) => t.getOrganizedPathParts(r, url).cleanFileName);
assert.deepStrictEqual(names, ['Comic_Title__Volume_1.pdf', 'Comic_Title__Volume_1_2.pdf', 'Comic_Title__Volume_1.epub'], 'default names');

// option off: the URL name is used, as before
t = make(false);
t.state.resources = [row('Comic Title: Volume 1', 'pdf')];
t.assignUniqueFileNames();
assert.strictEqual(t.getOrganizedPathParts(t.state.resources[0], url).cleanFileName, 'comictitlevolume1.pdf', 'option off');
assert.strictEqual(t.state.resources[0].targetName, null, 'no target name when off');

// names are stable across runs
t = make();
t.state.resources = [row('A', 'pdf'), row('A', 'pdf'), row('A', 'pdf')];
t.assignUniqueFileNames(); const first = t.state.resources.map((r) => r.targetName);
t.assignUniqueFileNames();
assert.deepStrictEqual(t.state.resources.map((r) => r.targetName), first, 'stable');
assert.deepStrictEqual(first, ['A.pdf', 'A_2.pdf', 'A_3.pdf'], 'suffixes');
console.log('names test: PASS (title names, URL names when off, unique suffixes, stable across runs)');
