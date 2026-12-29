'use strict';

const $ = id => document.getElementById(id);
const Loc = window.EnterpriseZLocation;
const Java = window.EnterpriseZJava;
const XL = window.EnterpriseZExcel;
const Diagram = window.EnterpriseZDiagram;
const Mappings = window.EnterpriseZMappings;
const Family = window.EnterpriseZFamily;
const Country = window.EnterpriseZCountry;
const Natures = window.EnterpriseZNatures;
const Off = window.EnterpriseZOffline;
const Logic = window.EnterpriseZLogic;
// The offline copy loaded in Settings (see shared/offline.js): "project/repo" in lower case -> its repository.
const offline = { repos: new Map(), bitbucket: '', exported: '', name: '', keys: [] };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Remember the last inputs per browser, purely as a convenience.
const store = {
  get(k) { try { return localStorage.getItem('enterprisezline.' + k) || ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem('enterprisezline.' + k, v); return true; } catch { return false; /* unavailable, or full */ } },
  remove(k) { try { localStorage.removeItem('enterprisezline.' + k); } catch { /* storage unavailable */ } },
  json(k) { try { return JSON.parse(this.get(k) || 'null'); } catch { return null; } },
};
// Login fields remembered between visits. The password is deliberately not in this list.
const CONN_FIELDS = { baseUrl: 'conn-url', user: 'conn-user' };
for (const [k, id] of Object.entries(CONN_FIELDS)) $(id).value = store.get(k);

// ---- Tabs: "Repository" (lists of a repository), "Enterprise Trace" (pull and match files) and "Settings" (Bitbucket login, Excel list) ----

const TABS = ['repo', 'api', 'settings'];  // in the order shown

function showTab(name, focusTab = false) {
  for (const t of TABS) {
    const on = t === name;
    $('tab-' + t).setAttribute('aria-selected', String(on));
    $('tab-' + t).tabIndex = on ? 0 : -1;
    $('panel-' + t).hidden = !on;
  }
  if (focusTab) $('tab-' + name).focus();
}

for (const t of TABS) $('tab-' + t).addEventListener('click', () => showTab(t));
// Arrow keys switch tabs, as in a native tab bar.
$('tab-api').parentElement.addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const now = TABS.findIndex(t => $('tab-' + t).getAttribute('aria-selected') === 'true');
  showTab(TABS[(now + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length], true);
});
// Links such as "Open Settings" in the Enterprise Trace tab.
document.addEventListener('click', e => {
  const link = e.target.closest('[data-tab]');
  if (link) showTab(link.dataset.tab);
});

// Start in Settings until a Bitbucket server and user ID have been entered once.
showTab($('conn-url').value && $('conn-user').value ? 'api' : 'settings');

// ---- Login ----

let loggedIn = false;

function connection() {
  const c = { password: $('conn-pass').value };
  for (const [k, id] of Object.entries(CONN_FIELDS)) c[k] = $(id).value.trim();
  return c;
}

function updateState() {
  const c = connection();
  const el = $('conn-state');
  if (loggedIn) { el.textContent = `✓ logged in as ${c.user}`; el.className = 'state ok'; }
  else if (!c.baseUrl || !c.user || !c.password) { el.textContent = 'not logged in'; el.className = 'state'; }
  else { el.textContent = 'not checked yet'; el.className = 'state'; }

  // One-line summary of the Settings at the top of the Enterprise Trace tab.
  const settingsLink = label => ` <button type="button" class="link" data-tab="settings">${label}</button>`;
  if (!c.baseUrl) {
    $('login-summary').innerHTML = '<span class="warn">No Bitbucket server set yet.</span>' + settingsLink('Open Settings');
    return;
  }
  const login = loggedIn ? `logged in as <b>${esc(c.user)}</b>`
    : !c.user || !c.password ? '<span class="warn">not logged in</span>'
    : 'login not checked yet';
  const n = offline.repos.size;
  const copy = !n ? '' : ` · <b>offline copy</b>: ${n} repositor${n === 1 ? 'y' : 'ies'}, ${offlineOnly() ? 'working offline' : !c.password ? 'used (no password)' : 'used when Bitbucket can\'t be reached'}`;
  $('login-summary').innerHTML = `Bitbucket: <b>${esc(c.baseUrl)}</b> · ${login}${copy} ·` + settingsLink('Settings');
}

function setConnStatus(text, isError = false) {
  $('conn-status').textContent = text;
  $('conn-status').className = isError ? 'error' : '';
}

function setStatus(text, isError = false) {
  $('status').textContent = text;
  $('status').className = isError ? 'error' : '';
}

for (const id of ['conn-url', 'conn-user', 'conn-pass']) {
  $(id).addEventListener('input', () => { loggedIn = false; updateState(); });
}
// Remember the URL and user ID as they are typed (never the password).
$('conn-url').addEventListener('input', () => store.set('baseUrl', $('conn-url').value.trim()));
$('conn-user').addEventListener('input', () => store.set('user', $('conn-user').value.trim()));

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

$('conn').addEventListener('submit', async e => {
  e.preventDefault();
  const c = connection();
  for (const [k, id] of Object.entries(CONN_FIELDS)) store.set(k, c[k]);
  setConnStatus('Checking login…');
  $('login').disabled = true;
  try {
    const reply = await post('/api/get', { url: Loc.loginCheckUrl(c), connection: c });
    const problem = Loc.responseProblem(reply, 'No Bitbucket REST API at this URL. Check the Bitbucket URL (include any context path such as /bitbucket).');
    if (problem) throw new Error(problem);
    loggedIn = true;
    setConnStatus('');
    showTab('api');
    $('go').focus();
  } catch (err) {
    loggedIn = false;
    setConnStatus(err.message, true);
  } finally {
    $('login').disabled = false;
    updateState();
  }
});

// ---- The APIController and Command boxes ----
// Each joins Bitbucket URL (Settings) / Project / Repository / Path / File / Extension into a
// file URL, with no ?at= branch (Bitbucket then shows the default branch). With an Excel list
// loaded, Project and Repository become dropdowns (plus "Other…" to type a value).

const OTHER = '__other__';
const LEVELS = ['project', 'repo'];  // narrowed in this order
const EXTENSIONS = ['.java', '.xml', '.properties', '.yml', '.yaml', '.json', '.sql', '.wsdl', '.xsd',
  '.kt', '.groovy', '.gradle', '.jsp', '.txt'];
let pickEntries = [];

const sameUrl = (a, b) => String(a || '').trim().replace(/\/+$/, '').toLowerCase() ===
  String(b || '').trim().replace(/\/+$/, '').toLowerCase();

// A box: shared URL / Project / Repository / Path, then one File + Extension pair per file.
class Part {
  // files: [{ key, title, label, placeholder }]: title heads the File box, label names the file elsewhere.
  // opts.ownPath (several files): each file row has its own Path instead of one Path for the box.
  constructor(key, legend, files, opts = {}) {
    this.key = key;
    this.el = $('part-template').content.firstElementChild.cloneNode(true);
    this.el.querySelector('legend').textContent = legend;
    // One file: URL, Project, Repository, Path, File, Extension on one line, the joined URL below.
    // Several files: URL, Project, Repository, Path on the first line, then a row per file with
    // its File, Extension and joined URL (and its own Path first, with opts.ownPath).
    const multi = files.length > 1;
    const ownPath = multi && !!opts.ownPath;
    this.multi = multi;
    this.ownPath = ownPath;
    // Files with repeat: true can have more rows (+ button), each with a × to remove it.
    this.defs = files;
    this.repeatable = multi && files.some(f => f.repeat);
    this.addRows = {};
    // No files (the Repository tab): just URL, Project, Repository and Path.
    this.el.querySelector('.parts').style.setProperty('--cols',
      'minmax(6rem, 1.4fr) minmax(6rem, .7fr) minmax(8.5rem, 1fr)' + (ownPath ? '' : ' minmax(8rem, 2fr)') +
      (multi || !files.length ? '' : ' minmax(7rem, 1.3fr) minmax(5.5rem, .7fr)') + (opts.branch ? ' minmax(7rem, 1fr)' : ''));
    // opts.branch (the Repository and APIController boxes): a Branch at the end; empty for the default branch.
    if (opts.branch) {
      const label = document.createElement('label');
      label.innerHTML = `<span>Branch</span><input class="p-branch" placeholder="default branch" autocomplete="off" spellcheck="false" title="${esc(opts.branch === true ? 'The branch, e.g. develop or release/2.1 (also a tag, refs/tags/v1, or a commit id). Empty: the default branch. A base repository stays on its default branch.' : opts.branch)}">`;
      this.el.querySelector('.parts').append(label);
      this.$('branch').addEventListener('input', () => this.update());
    }
    if (ownPath) this.$('path').closest('label').remove();  // no Path for the whole box
    if (multi) this.el.append(this.$('msg'));
    this.files = [];
    for (const f of files) {
      this.files.push(this.makeFile(f));
      if (f.repeat) {
        const add = document.createElement('div');
        add.className = 'file-add';
        add.innerHTML = `<button type="button" class="file-add-btn">+ ${esc(f.title)}</button>`;
        add.firstElementChild.addEventListener('click', () => this.addFile(f.key).path.focus());
        this.$('urls').append(add);
        this.addRows[f.key] = add;
      }
    }
    (opts.container || $('sections')).append(this.el);

    for (const k of LEVELS) {
      this.$(k + '-select').addEventListener('change', e => {
        const input = this.$(k);
        if (e.target.value === OTHER) {
          e.target.dataset.other = '1';
          input.value = '';
          input.hidden = false;
          input.focus();
        } else {
          delete e.target.dataset.other;
          input.value = e.target.value;
        }
        this.resetAfter(k);
        this.refresh();
      });
      this.$(k).addEventListener('input', () => this.refresh());
    }
    if (this.$('path')) this.$('path').addEventListener('input', () => this.update());
  }

  // Another row for a repeatable file, after its last row. quiet: don't rebuild/save yet.
  addFile(key, quiet = false) {
    const def = this.defs.find(d => d.key === key);
    const file = this.makeFile(def, true);
    const last = this.files.map(x => x.key).lastIndexOf(key);
    if (!quiet && last >= 0 && file.path) file.path.value = this.files[last].path.value;  // often the same folder
    this.files.splice(last + 1, 0, file);
    if (!quiet) this.update();
    return file;
  }

  removeFile(file, quiet = false) {
    file.row.remove();
    this.files.splice(this.files.indexOf(file), 1);
    if (!quiet) this.update();
  }

  // The inputs of one file. extra: an added row of a repeatable file (it gets a ×).
  makeFile(f, extra = false) {
    const { multi, ownPath } = this;
    {
      const pair = $('file-template').content.cloneNode(true);
      const file = { ...f, name: pair.querySelector('.p-file'), extSelect: pair.querySelector('.p-ext-select'), ext: pair.querySelector('.p-ext') };
      file.titleEl = pair.querySelector('.p-file-title');
      file.titleEl.textContent = f.title;
      file.from = null;  // { project, repo } when the file is in another repository than the box (a base)
      file.name.placeholder = f.placeholder;
      file.extSelect.innerHTML = EXTENSIONS.map(x => `<option value="${x}">${x}</option>`).join('') +
        `<option value="">(no extension)</option><option value="${OTHER}">Other…</option>`;
      file.ext.value = f.extension || '.java';  // the default until the user picks another
      file.extSelect.value = file.ext.value;
      file.url = document.createElement('input');
      file.url.className = 'p-url endpoint-url';
      file.url.autocomplete = 'off';
      file.url.title = `${f.label} file URL, joined from the parts; you can edit it`;
      file.url.placeholder = `Bitbucket file URL, or a path such as src/main/java/…/${f.placeholder}.java`;
      if (multi) {
        const row = document.createElement('div');
        row.className = 'file-row' + (ownPath ? ' with-path' : '');
        const urlLabel = document.createElement('label');
        urlLabel.innerHTML = `<span>${esc(f.label)} URL</span>`;
        urlLabel.append(file.url);
        if (ownPath) {
          const pathLabel = document.createElement('label');
          pathLabel.innerHTML = `<span>${esc(f.pathTitle || 'Path')}</span>`;
          file.path = document.createElement('input');
          file.path.className = 'p-file-path';
          file.path.autocomplete = 'off';
          file.path.placeholder = f.pathPlaceholder || 'src/main/…';
          file.path.addEventListener('input', () => this.update());
          pathLabel.append(file.path);
          row.append(pathLabel);
        }
        row.append(pair, urlLabel);
        if (this.repeatable) {
          // A last, narrow column: × on added rows, empty on the others (so the rows line up).
          row.classList.add('with-x');
          const cell = document.createElement('div');
          cell.className = 'file-x';
          if (extra) {
            cell.innerHTML = `<button type="button" class="file-remove" title="Remove this ${esc(f.title)}" aria-label="Remove this ${esc(f.title)}">×</button>`;
            cell.firstElementChild.addEventListener('click', () => this.removeFile(file));
          }
          row.append(cell);
        }
        file.row = row;
        if (extra) this.addRows[f.key].before(row);
        else this.$('urls').append(row);
      } else {
        file.url.setAttribute('aria-label', `${f.label} file URL`);
        this.el.querySelector('.parts').append(pair);
        this.$('urls').append(file.url);
      }

      file.extSelect.addEventListener('change', e => {
        if (e.target.value === OTHER) {
          e.target.dataset.other = '1';
          file.ext.value = '';
          file.ext.hidden = false;
          file.ext.focus();
        } else {
          delete e.target.dataset.other;
          file.ext.value = e.target.value;
          file.ext.hidden = true;
        }
        this.update();
      });
      for (const input of [file.name, file.ext]) input.addEventListener('input', () => this.update());
      return file;
    }
  }

  // Saved-value keys of the files, in order: the first row of a file is its key, more rows key#2, key#3, …
  savedKeys() {
    const seen = {};
    return this.files.map(f => {
      seen[f.key] = (seen[f.key] || 0) + 1;
      return seen[f.key] === 1 ? f.key : `${f.key}#${seen[f.key]}`;
    });
  }

  $(name) { return this.el.querySelector('.p-' + name); }

  // The files to pull: those whose URL is filled in.
  fileUrls() { return this.files.filter(f => f.url.value.trim()).map(f => ({ key: f.key, label: f.label, url: f.url.value.trim(), part: this })); }

  // The settings used to read this box's URLs (its own project, repository and branch).
  cfg(conn) { return { ...conn, project: this.$('project').value.trim(), repo: this.$('repo').value.trim(), ...(this.ref() ? { branch: this.ref() } : {}) }; }
  // The ref of its Branch, as Bitbucket takes it (Loc.branchRef); '' without a Branch (the default branch).
  ref() { return this.$('branch') ? Loc.branchRef(this.$('branch').value, { baseUrl: $('conn-url').value.trim() }) : ''; }

  restore(saved) {
    this.$('project').value = saved.project || '';
    this.$('repo').value = saved.repo || '';
    if (this.$('path')) this.$('path').value = saved.path || '';
    if (this.$('branch')) this.$('branch').value = saved.branch || '';
    const files = saved.files || {};
    // As many rows of each repeatable file as were saved.
    for (const def of this.defs.filter(d => d.repeat)) {
      const want = 1 + Object.keys(files).filter(k => k.startsWith(def.key + '#')).length;
      while (this.files.filter(x => x.key === def.key).length < want) this.addFile(def.key, true);
      let rows;
      while ((rows = this.files.filter(x => x.key === def.key)).length > want) this.removeFile(rows[rows.length - 1], true);
    }
    const keys = this.savedKeys();
    for (const [i, f] of this.files.entries()) {
      const s = files[keys[i]] || {};
      f.name.value = s.fileName || '';
      f.from = s.from && s.from.repo ? s.from : null;
      // Its own Path; saved before the boxes had one per file: the box's Path.
      if (f.path) f.path.value = typeof s.path === 'string' ? s.path : saved.path || '';
      if (typeof s.extension === 'string') f.ext.value = s.extension;
      // Show the extension in the dropdown, or under "Other…" when it isn't listed.
      let v = f.ext.value.trim().toLowerCase();
      if (v && !v.startsWith('.')) v = '.' + v;
      f.extSelect.value = v === '' || EXTENSIONS.includes(v) ? v : OTHER;
      f.ext.hidden = f.extSelect.value !== OTHER;
    }
  }

  save() {
    store.set('part.' + this.key, JSON.stringify({
      project: this.$('project').value.trim(), repo: this.$('repo').value.trim(), ...(this.$('path') ? { path: this.$('path').value } : {}), ...(this.$('branch') ? { branch: this.$('branch').value.trim() } : {}),
      files: Object.fromEntries(this.files.map((f, i, all, keys = this.savedKeys()) => [keys[i], { fileName: f.name.value, extension: f.ext.value, ...(f.path ? { path: f.path.value } : {}), ...(f.from ? { from: f.from } : {}) }])),
    }));
  }

  // Clears the levels after `key`, so they fall back to the first value that fits.
  resetAfter(key) {
    for (const k of LEVELS.slice(LEVELS.indexOf(key) + 1)) {
      this.$(k).value = '';
      delete this.$(k + '-select').dataset.other;
    }
  }

  // Fills Project and Repository from the Excel rows for the Bitbucket URL, then rebuilds the URLs.
  refresh() {
    this.$('base').value = $('conn-url').value.trim();
    this.$('base').title = this.$('base').value;  // the box is narrow: show the whole URL on hover
    let rows = pickEntries.filter(e => sameUrl(e.baseUrl, $('conn-url').value));
    for (const k of LEVELS) {
      const sel = this.$(k + '-select');
      const input = this.$(k);
      const values = [...new Set(rows.map(e => e[k]).filter(Boolean))];
      const v = input.value.trim();
      if (values.length) {
        sel.innerHTML = values.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('') +
          `<option value="${OTHER}">Other…</option>`;
        if (values.includes(v)) {
          sel.value = v;
          delete sel.dataset.other;
        } else if (v || sel.dataset.other) {
          sel.value = OTHER;
        } else {
          input.value = values[0];
          sel.value = values[0];
        }
        sel.hidden = false;
        input.hidden = sel.value !== OTHER;
        rows = rows.filter(e => e[k] === input.value.trim());
      } else {
        sel.hidden = true;
        input.hidden = false;
      }
    }
    this.update();
  }

  // Rebuilds each file's URL. It stays as it is (and can be edited) until a part changes.
  update() {
    for (const f of this.files) {
      if (!f.name.value.trim()) f.from = null;
      f.titleEl.innerHTML = esc(f.title) + (f.from ? ` <span class="rf-tag base" title="This file is in ${esc(Family.nameOf(f.from))}">${esc(f.from.repo)}</span>` : '');
    }
    this.save();
    if (this.key === 'repoScan') drawBase();
    const problems = [];
    for (const f of this.files) {
      const parts = {
        baseUrl: $('conn-url').value.trim(), project: f.from ? f.from.project : this.$('project').value, repo: f.from ? f.from.repo : this.$('repo').value, branch: f.from ? '' : this.ref(),
        path: f.path ? f.path.value : this.$('path').value, fileName: f.name.value, extension: f.ext.value,
      };
      if (!parts.fileName.trim()) { f.url.value = ''; continue; }  // no file: nothing to pull
      try {
        f.url.value = Loc.buildFileUrl(parts);
      } catch (err) {
        problems.push(this.files.length > 1 ? `${f.title}: ${err.message}` : err.message);
      }
    }
    this.$('msg').textContent = problems.join(' ');
    this.$('msg').hidden = !problems.length;
    drawFilesSummary();
  }
}

// The Files section (the APIController box: API, Controller and Command Files): Expand / Hide, remembered in this
// browser; its heading lists the files filled in, so a hidden section still shows what will be pulled.
function drawFilesSummary() {
  const boxes = [...document.querySelectorAll('#sections fieldset')].map(fs => {
    const names = [...fs.querySelectorAll('.p-file')].map(i => i.value.trim()).filter(Boolean);
    return names.length ? `${fs.querySelector('legend').textContent}: ${names.join(', ')}` : '';
  }).filter(Boolean);
  $('files-summary').textContent = boxes.length ? boxes.join(' · ') : 'no files filled in';
}
$('files-section').open = store.get('filesSection') !== 'hidden';
$('files-section').addEventListener('toggle', () => store.set('filesSection', $('files-section').open ? 'open' : 'hidden'));

// Saved values from earlier versions: the Controller box. (The Endpoint box is gone: its project and repository
// start the APIController box once, then its saved values are removed.)
{
  const old = store.json('part.controller');
  if (old && !old.files && !store.json('part.apictl')) {
    store.set('part.apictl', JSON.stringify({ project: old.project, repo: old.repo, path: old.path, files: { controller: { fileName: old.fileName, extension: old.extension } } }));
  }
}
for (const k of ['endpointParts', 'project', 'repo', 'location', 'branch', 'pickChoice', 'part.api', 'part.controller', 'part.builder', 'part.validator']) store.remove(k);

// The API method to follow (an API path from before the Endpoint box was removed is not kept).
store.remove('api');
$('api').value = store.get('apiMethod');
$('api').addEventListener('input', () => store.set('apiMethod', $('api').value.trim()));

// ---- The country of an API path (/spl/sg/payment), with the codes in Settings ----

const countryCodes = () => Country.parseCodes(store.get('countries') || Country.DEFAULT).codes;
// What is typed in the API field: an API path (/spl/sg/orders/submit, or a URL) when it has a "/", else an API method.
const isApiPath = text => String(text || '').includes('/');
// The country to trace for: that of an API path typed (a code as a whole part of it, Country.inApi), else that of the folder
// of the API File (else the Controller File) in the APIController box (Country.ofFolder): its code, '' for a regional one,
// null when there is neither (an API method and no file).
const apiCode = () => {
  const typed = $('api').value.trim();
  const codes = countryCodes();
  const inPath = isApiPath(typed) ? Country.inApi(typed, codes) : null;
  if (inPath) return inPath.code;
  const p = apictlPath();
  return p ? (Country.ofFolder(p, codes) || {}).code || '' : isApiPath(typed) ? '' : null;
};
function apictlPath() {
  const box = parts.find(p => p.key === 'apictl');
  const urls = box.fileUrls().filter(u => u.key !== 'command');
  const c = urls.find(u => u.key === 'api') || urls[0];
  try { return c ? Loc.resolveLocation(c.url, box.cfg(connection())).path : ''; } catch { return ''; }
}
// Two mappings of a family are the same one only for the same country.
const regionalTag = title => (countryCodes().size ? `<span class="ctry regional" title="${title}">Regional</span>` : noValue('No country codes in Settings'));
// The same for a Java file (API, Controller, Command): by a folder named after the country (Country.ofFolder).
function folderTag(path, code = null) {
  const c = Country.ofFolder(path, countryCodes());
  const wrong = c && code != null && c.code !== code;
  return c ? `<span class="ctry ${wrong ? 'other' : 'only'}" title="${esc(`For ${c.name || c.code}: the file is in the folder "${c.folder}"${wrong ? `; the API is ${code ? `for ${countryCodes().get(code) || code}` : 'regional'}` : ''}`)}">${esc(c.code)}</span>` : '';
}
$('countries').placeholder = Country.DEFAULT;
$('countries').value = store.get('countries') || Country.DEFAULT;
function showCountries() {
  const { codes, bad } = Country.parseCodes($('countries').value.trim() || Country.DEFAULT);
  $('countries-note').textContent = (codes.size ? `${[...codes].map(([c, name]) => `${c} ${name || '(no name)'}`).join(', ')}. ` : 'No country is marked. ') +
    (bad.length && codes.size ? `Left out, no two-letter code: ${bad.join(', ')}. ` : '') +
    'A Java file in a folder named after one of these, e.g. …/sg/…, is for that country. Write sg=Singapore, or just sg; separate with commas; empty: the usual list.';
}
showCountries();
$('countries').addEventListener('input', () => {
  store.set('countries', $('countries').value.trim());
  showCountries();
  apiFileList.draw();
  controllerFileList.draw();
  utilList.draw();
  if (repoScan) drawRepoTree();
});

// ---- Settings › File natures: what a file is by its name (shared/natures.js), shown in Repository › Folders ----

const natureRules = () => Natures.parseRules(store.get('natures')).rules;
function showNatures() {
  const { names, bad } = Natures.parseRules($('natures').value);
  $('natures-note').textContent = `${names.length} nature${names.length === 1 ? '' : 's'}: ${names.join(', ')}. ` +
    (bad.length ? `Not a rule, left out: ${bad.join(' · ')}. ` : '') +
    'Write Nature=pattern, pattern: *Processor.java is a file name (* for any characters), routes/*.xml an .xml file anywhere under a folder routes; {Folder} in a nature is the file\'s folder (mapper: Mapper). The first line that fits wins, except that of folder rules next to each other the folder nearest the file wins, and a file in a subfolder with no rule is matched by its name first (a/**/*.java: not for a); a nature can have several lines. Upper or lower case does not matter, but an ending written with a capital (*Base.java) must start a word: Database.java does not fit. A file that no rule fits is Others. Empty: the usual rules.';
}
// Saved rules that are only an older copy of the usual rules: the current ones from now on (said once, in Settings).
let naturesUpgraded = false;
if (store.get('natures') && Natures.isOldDefault(store.get('natures'))) { store.set('natures', ''); naturesUpgraded = true; }
// Rules of this browser's own: how they differ from the usual ones, with Restore next to it.
function showNaturesWarn() {
  const own = store.get('natures');
  const missing = own ? Natures.missingDefaults(own) : [];
  const text = own
    ? `You use your own rules, saved in this browser, not the usual ones${missing.length ? `: ${missing.length} rule line${missing.length === 1 ? '' : 's'} of the usual rules ${missing.length === 1 ? 'is' : 'are'} not in yours (${missing.slice(0, 3).join(' · ')}${missing.length > 3 ? ' · …' : ''})` : ''}. Click Restore the usual rules to use them.`
    : naturesUpgraded ? 'Your saved rules were an older copy of the usual rules: the current usual rules are used now.' : '';
  $('natures-warn').textContent = text;
  $('natures-warn').className = 'note' + (own ? ' error' : '');
  $('natures-warn').hidden = !text;
}
$('natures').value = store.get('natures') || Natures.DEFAULT;
showNatures();
showNaturesWarn();
const saveNatures = () => {
  const text = $('natures').value.trim();
  store.set('natures', text === Natures.DEFAULT ? '' : text);
  naturesUpgraded = false;
  showNatures();
  showNaturesWarn();
  if (repoScan) drawRepoTree();
};
$('natures').addEventListener('input', saveNatures);
// Settings › Skip folders: saved only when not the usual ones ('-' for none, the box left empty).
$('scan-skip').placeholder = Loc.SKIP_DEFAULT;
$('scan-skip').value = store.get('scanSkip') === '-' ? '' : store.get('scanSkip') || Loc.SKIP_DEFAULT;
function saveScanSkip() {
  const v = folderNames($('scan-skip').value).join(', ');
  if (v === Loc.SKIP_DEFAULT) store.remove('scanSkip'); else store.set('scanSkip', v || '-');
  finders.clear();  // the files listed for lookups follow the next listing
  familyFinders.clear();
}
$('scan-skip').addEventListener('input', saveScanSkip);
$('scan-skip-reset').addEventListener('click', () => { $('scan-skip').value = Loc.SKIP_DEFAULT; saveScanSkip(); });
$('natures-reset').addEventListener('click', () => { $('natures').value = Natures.DEFAULT; saveNatures(); });

const parts = [
  // Each has its own Path: the interface and the class implementing it can be in different folders.
  // The Command File is its third row (it was a box of its own): in another repository (a base) it is tagged with it (from).
  new Part('apictl', 'APIController', [
    // On screen: the Controller File first, then the API File it implements and the Command File it hands over to.
    { key: 'controller', title: 'Controller File', label: 'Controller', placeholder: 'CustomerPortfolioController', pathPlaceholder: 'src/main/java/…' },
    { key: 'api', title: 'API File', label: 'API', placeholder: 'CustomerPortfolioApi', pathPlaceholder: 'src/main/java/…' },
    { key: 'command', title: 'Command File', label: 'Command', placeholder: 'CustomerPortfolioCommand', pathPlaceholder: 'src/main/java/…' },
  ], { ownPath: true, branch: 'The branch of these files, e.g. develop (also a tag, refs/tags/v1, or a commit id); the Command and Validator found are pulled from it too. Empty: the default branch. A file of a base repository (tagged with its name) stays on its default branch.' }),
  // The Repository tab: which repository to scan (no files; Path is an optional folder).
  new Part('repoScan', 'Repository', [], { container: $('repo-box'), branch: true }),
];
// A new box starts with the project and repository of the APIController box (or of the old Endpoint box).
const firstSaved = store.json('part.apictl') || store.json('part.endpoint') || {};
for (const p of parts) p.restore(store.json('part.' + p.key) || { project: firstSaved.project, repo: firstSaved.repo });
// The Command box of before: its file moves into the Command File row of the APIController box (once).
{
  const old = store.json('part.command');
  const apictl = parts.find(p => p.key === 'apictl');
  const row = apictl.files.find(f => f.key === 'command');
  const was = old && old.files && old.files.command;
  if (was && was.fileName && !row.name.value.trim()) {
    row.name.value = was.fileName;
    row.path.value = old.path || '';
    if (typeof was.extension === 'string') { row.ext.value = was.extension; row.extSelect.value = EXTENSIONS.includes(was.extension) || !was.extension ? was.extension : OTHER; row.ext.hidden = row.extSelect.value !== OTHER; }
    const same = (old.project || '') === apictl.$('project').value.trim() && (old.repo || '') === apictl.$('repo').value.trim();
    row.from = same || !old.repo ? null : { project: old.project, repo: old.repo };
    apictl.save();
  }
  if (old) store.remove('part.command');
}
store.remove('part.endpoint');
const refreshAll = () => parts.forEach(p => p.refresh());

// ---- Excel list (Settings) ----

function setPickStatus(text, isError = false) {
  $('pick-status').textContent = text;
  $('pick-status').className = isError ? 'error' : '';
}

function setLoginUrl(url) {
  if (sameUrl(url, $('conn-url').value)) return;
  $('conn-url').value = url;
  store.set('baseUrl', url);
  loggedIn = false;
  updateState();
}

// Shows the Excel's Bitbucket URLs as a dropdown in Settings, with "Other URL…" for typing one.
// fromNewFile: a freshly loaded list replaces a URL that isn't in it.
function showUrlChoices(fromNewFile) {
  const urls = [...new Set(pickEntries.map(e => e.baseUrl))];
  const sel = $('conn-url-select');
  sel.innerHTML = urls.map(u => `<option value="${esc(u)}">${esc(u)}</option>`).join('') +
    `<option value="${OTHER}">Other URL…</option>`;
  let match = urls.find(u => sameUrl(u, $('conn-url').value));
  if (!match && (fromNewFile || !$('conn-url').value.trim())) {
    match = urls[0];
    setLoginUrl(match);
  }
  sel.value = match || OTHER;
  sel.hidden = false;
  $('conn-url').hidden = Boolean(match);
}

function loadPickList(list, fromNewFile = false) {
  pickEntries = list.entries;
  $('pick-clear').hidden = false;
  $('pick-state').textContent = `${list.entries.length} row${list.entries.length === 1 ? '' : 's'} from ${list.source}`;
  $('pick-state').className = 'state ok';
  showUrlChoices(fromNewFile);
  if (fromNewFile) parts.forEach(p => p.resetAfter('url'));
  refreshAll();
}

// Rows (header first) as tab-separated text, which pastes into Excel.
const tsv = table => table.map(cols => cols.join('\t')).join('\n');
function saveFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

$('pick-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  setPickStatus(`Reading ${file.name}…`);
  try {
    if (!/\.(csv|txt)$/i.test(file.name) && typeof DecompressionStream === 'undefined') {
      throw new Error('This browser is too old to read .xlsx files. Save the sheet as CSV in Excel, or use a current Edge or Chrome.');
    }
    const rows = await XL.readTable(file.name, await file.arrayBuffer());
    const list = { ...XL.toEntries(rows), source: file.name };
    store.set('pickList', JSON.stringify(list));
    loadPickList(list, true);
    setPickStatus('');
  } catch (err) {
    setPickStatus(err.message, true);
  }
});

$('conn-url-select').addEventListener('change', e => {
  if (e.target.value === OTHER) {
    $('conn-url').hidden = false;
    $('conn-url').value = '';
    $('conn-url').focus();
  } else {
    $('conn-url').hidden = true;
    setLoginUrl(e.target.value);
  }
  parts.forEach(p => p.resetAfter('url'));  // a new server: start again from its first project and repository
  refreshAll();
});
$('conn-url').addEventListener('input', refreshAll);

$('pick-template').addEventListener('click', () => saveFile('enterprisezline-list.csv', XL.TEMPLATE_CSV, 'text/csv'));

$('pick-clear').addEventListener('click', () => {
  store.remove('pickList');
  pickEntries = [];
  $('pick-clear').hidden = true;
  $('pick-state').textContent = '';
  $('conn-url-select').hidden = true;
  $('conn-url').hidden = false;
  refreshAll();
  setPickStatus('List forgotten. Load another Excel file any time.');
});

// ---- Repository tab: list every file of a repository and show its folders ----

// The results in sub-tabs (Folders, Endpoints, Components, DB Config): one shows at a time; the choice is
// remembered in this browser. Each sub-tab shows its count, taken from its card's state line.
const REPO_SUBS = ['folders', 'endpoints', 'components', 'dbconfig'];
function showRepoSub(name, focus = false) {
  if (name === 'util' || name === 'layers') name = 'components';  // the tabs before Components
  if (!REPO_SUBS.includes(name)) name = 'folders';
  for (const k of REPO_SUBS) {
    const on = k === name;
    $('sub-' + k).setAttribute('aria-selected', String(on));
    $('sub-' + k).tabIndex = on ? 0 : -1;
  }
  for (const card of document.querySelectorAll('#repo-subs .repo-sub')) card.hidden = card.dataset.sub !== name;
  store.set('repoSub', name);
  if (focus) $('sub-' + name).focus();
  if (name === 'dbconfig') dbConfig.open();
}
$('repo-subtabs').addEventListener('click', e => {
  const b = e.target.closest('.subtab');
  if (b) showRepoSub(b.dataset.sub);
});
$('repo-subtabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const now = REPO_SUBS.findIndex(k => $('sub-' + k).getAttribute('aria-selected') === 'true');
  showRepoSub(REPO_SUBS[(now + (e.key === 'ArrowRight' ? 1 : REPO_SUBS.length - 1)) % REPO_SUBS.length], true);
});
// The count on each sub-tab follows its card's state line ("17 files, …", "reading 2 of 6 files…").
for (const [k, id] of [['folders', 'repo-state'], ['apis', 'af-state'], ['controllers', 'cf-state'], ['util', 'um-state'], ['dbconfig', 'dbc-state']]) {
  const update = () => {
    const text = $(id).textContent;
    const n = /reading/.test(text) ? '…' : ((text.match(/\d[\d,]*/) || [''])[0]);
    $(`sub-${k}-count`).textContent = n;
    $(`sub-${k}-count`).hidden = !n;
  };
  new MutationObserver(update).observe($(id), { childList: true, characterData: true, subtree: true });
  update();
}

const repoBox = parts.find(p => p.key === 'repoScan');

// ---- Base repositories: the ones a repository extends, in priority order, remembered as
// { "url|PROJECT/repo": "spl-core, PROJ/spl-common" } (one row each on the page) ----

const baseKey = r => `${$('conn-url').value.trim().replace(/\/+$/, '').toLowerCase()}|${Family.nameOf(r)}`;
const baseTexts = () => store.json('bases') || {};
function baseOf(r) {
  return Family.parseRepos(baseTexts()[baseKey(r)], r.project);
}
const familyOf = r => Family.familyOf(r, baseOf);

// The family to trace in, for a file of a repository: when that is a base, the repository extending it
// that was traced last, else the one in the Repository tab, else the only one; else just the base.
function familyFor(where) {
  const has = r => familyOf(r).some(x => Family.sameRepo(x, where));
  const last = store.json('topRepo');
  if (last && last.repo && has(last)) return familyOf(last);
  const url = baseKey({ project: '', repo: '' }).slice(0, -1);
  const tops = Object.keys(baseTexts()).filter(k => k.startsWith(url)).map(k => Family.parseRepo(k.slice(url.length), '')).filter(r => r && has(r));
  const now = { project: repoBox.$('project').value.trim(), repo: repoBox.$('repo').value.trim() };
  return familyOf(tops.find(r => Family.sameRepo(r, now)) || (tops.length === 1 ? tops[0] : where));
}
const levelIn = (family, where) => { const i = family.findIndex(r => Family.sameRepo(r, where)); return i < 0 ? family.length : i; };

let baseShown = null;
const ownRepo = () => ({ project: repoBox.$('project').value.trim(), repo: repoBox.$('repo').value.trim() });
const baseInputs = () => [...$('base-list').querySelectorAll('.base-input')];
const splitBases = text => String(text || '').split(',').map(t => t.trim()).filter(Boolean);
// One row per base: the name (picked from the Excel list or typed), Move up / down (the first wins) and Remove.
function baseItem(text) {
  const d = document.createElement('div');
  d.className = 'base-item';
  d.innerHTML = '<input class="base-input" list="base-repos" autocomplete="off" placeholder="none; e.g. spl-core or PROJECT/spl-core" title="A repository this one extends. Whatever is not found here is looked up there; what both have, this one wins. With several bases, the one above wins.">' +
    '<button type="button" class="file-remove base-up" title="Move up: looked up before the one above" aria-label="Move up">↑</button>' +
    '<button type="button" class="file-remove base-down" title="Move down: looked up after the one below" aria-label="Move down">↓</button>' +
    '<button type="button" class="file-remove base-del" title="Remove this base" aria-label="Remove this base">×</button>';
  d.querySelector('input').value = text;
  return d;
}
function drawBaseItems(texts) {
  $('base-list').replaceChildren(...(texts.length ? texts : ['']).map(baseItem));
}
// Each row checked: a name, not the repository itself, not twice. Returns the good ones, as typed.
function checkBases(own) {
  const good = [], wrongs = [];
  const inputs = baseInputs();
  inputs.forEach((input, i) => {
    const text = input.value.trim();
    const b = text ? Family.parseRepo(text, own.project) : null;
    const wrong = !text ? '' : text.includes(',') ? 'One repository per row.' : !b || !b.repo ? 'Type a repository, or PROJECT/repository.'
      : Family.sameRepo(b, own) ? 'A repository can\'t be its own base.' : good.some(g => Family.sameRepo(g.repo, b)) ? `${b.repo} is there twice.` : '';
    if (wrong) wrongs.push(wrong);
    else if (text) good.push({ text, repo: b });
    input.classList.toggle('bad', !!wrong);
    input.setAttribute('aria-label', inputs.length > 1 ? `Base repository ${i + 1}` : 'Base repository');
    const item = input.closest('.base-item');
    item.querySelector('.base-up').disabled = i === 0;
    item.querySelector('.base-down').disabled = i === inputs.length - 1;
    item.querySelector('.base-up').hidden = item.querySelector('.base-down').hidden = inputs.length < 2;
    item.querySelector('.base-del').hidden = inputs.length < 2 && !text;
  });
  return { good, wrongs };
}
function drawBase() {
  const own = ownRepo();
  if (baseShown !== baseKey(own)) {
    baseShown = baseKey(own);
    drawBaseItems(splitBases(baseTexts()[baseShown]));
  }
  const known = pickEntries.filter(e => sameUrl(e.baseUrl, $('conn-url').value) && e.project && e.repo && !Family.sameRepo(e, own));
  $('base-repos').innerHTML = [...new Set(known.map(e => (e.project === own.project ? e.repo : Family.nameOf(e))))].map(x => `<option value="${esc(x)}"></option>`).join('');
  const { good, wrongs } = checkBases(own);
  const several = baseInputs().length > 1;
  $('base-label').textContent = several ? 'Base repositories' : 'Base repository';
  $('base-order').hidden = !several;
  $('base-scan-label').hidden = !good.length;
  $('base-scan-text').textContent = good.length > 1 ? 'Scan the bases first' : 'Scan the base first';
  const family = good.length && own.repo ? familyOf(own) : [];
  $('base-note').textContent = wrongs[0] || (family.length === 2 ? `${family[0].repo} extends ${family[1].repo}`
    : family.length > 2 ? `Looked up in this order: ${family.map(r => r.repo).join(' → ')}` : '');
  $('base-note').className = 'note' + (wrongs.length ? ' error' : '');
}
// The good rows are saved, in their order; a row with a problem is left out until it is right.
function saveBases() {
  const all = baseTexts();
  const own = ownRepo();
  const { good } = checkBases(own);
  if (good.length) all[baseKey(own)] = good.map(g => g.text).join(', ');
  else delete all[baseKey(own)];
  store.set('bases', JSON.stringify(all));
  drawBase();
}
$('base-list').addEventListener('input', saveBases);
// Names pasted with commas: a row each.
$('base-list').addEventListener('change', e => {
  if (!e.target.matches('.base-input') || !e.target.value.includes(',')) return;
  drawBaseItems(baseInputs().flatMap(i => splitBases(i.value)));
  saveBases();
});
$('base-list').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const item = b.closest('.base-item');
  if (b.matches('.base-del')) {
    const next = item.nextElementSibling || item.previousElementSibling;
    if (next) item.remove(); else item.querySelector('input').value = '';
    saveBases();
    (next || item).querySelector('input').focus();
    return;
  }
  const other = b.matches('.base-up') ? item.previousElementSibling : item.nextElementSibling;
  if (!other) return;
  if (b.matches('.base-up')) other.before(item); else other.after(item);
  saveBases();
  const same = item.querySelector(b.matches('.base-up') ? '.base-up' : '.base-down');
  (same.disabled ? item.querySelector('input') : same).focus();
});
$('base-add').addEventListener('click', () => {
  const empty = baseInputs().find(i => !i.value.trim());
  const input = empty || $('base-list').appendChild(baseItem('')).querySelector('input');
  drawBase();
  input.focus();
});
$('base-scan').checked = store.get('baseScan') !== 'no';
$('base-scan').addEventListener('change', () => store.set('baseScan', $('base-scan').checked ? 'yes' : 'no'));
repoBox.$('path').placeholder = 'optional: a folder, e.g. src/main';
let repoScan = null;  // { project, repo, folder, files: [paths], cfg }
const MAX_REPO_FILES = 50000;

// The status line, under the Pull button and at the top of the Results tab (only the one in the tab shown is seen).
function setRepoStatus(text, isError = false) {
  for (const id of ['repo-status', 'pulled-status']) {
    $(id).textContent = text;
    $(id).className = isError ? 'error' : '';
  }
  $('pulled-status').hidden = !text;
}

// ---- The Enterprise Trace tab's own tabs, as in the Repository tab: Source (pulling: the API, the Files, Pull from Bitbucket) and
// Results (pulled) ----
const TRACE_TABS = ['pulling', 'pulled'];
function showTraceTab(name, focus = false) {
  if (!TRACE_TABS.includes(name)) name = 'pulling';
  for (const k of TRACE_TABS) {
    $('ttab-' + k).setAttribute('aria-selected', String(k === name));
    $('ttab-' + k).tabIndex = k === name ? 0 : -1;
  }
  for (const el of document.querySelectorAll('#panel-api .trace-tab')) el.hidden = el.dataset.ttab !== name;
  if (focus) $('ttab-' + name).focus();
}
$('panel-api').addEventListener('click', e => {
  const b = e.target.closest('[data-ttab]:not(.trace-tab)');
  if (b) showTraceTab(b.dataset.ttab, b.matches('.subtab'));
});
$('trace-tabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const now = TRACE_TABS.findIndex(k => $('ttab-' + k).getAttribute('aria-selected') === 'true');
  showTraceTab(TRACE_TABS[(now + 1) % TRACE_TABS.length], true);
});
// Results: what was traced and how the Pull went (its status), and the number of files on its tab; '' text: nothing pulled.
function setPulled(api, text, isError, files) {
  $('trace-none').hidden = !!text;
  $('trace-pulled-status').hidden = !text;
  $('trace-pulled-status').innerHTML = text ? `${api ? `<code>${esc(api)}</code> · ` : ''}${esc(text)}` : '';
  $('trace-pulled-status').className = isError ? 'error' : '';
  $('ttab-pulled-count').textContent = files || '';
  $('ttab-pulled-count').hidden = !files;
}

// ---- The Repository tab's own tabs: Source (pull) and Results (pulled) ----
const REPO_TABS = ['pull', 'pulled'];
function showRepoTab(name, focus = false) {
  if (!REPO_TABS.includes(name)) name = 'pull';
  for (const k of REPO_TABS) {
    $('rtab-' + k).setAttribute('aria-selected', String(k === name));
    $('rtab-' + k).tabIndex = k === name ? 0 : -1;
  }
  for (const el of document.querySelectorAll('#panel-repo .repo-tab')) el.hidden = el.dataset.rtab !== name;
  if (focus) $('rtab-' + name).focus();
}
$('panel-repo').addEventListener('click', e => {
  const b = e.target.closest('[data-rtab]:not(.repo-tab)');
  if (b) showRepoTab(b.dataset.rtab, b.matches('.subtab'));
});
$('repo-tabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const now = REPO_TABS.findIndex(k => $('rtab-' + k).getAttribute('aria-selected') === 'true');
  showRepoTab(REPO_TABS[(now + 1) % REPO_TABS.length], true);
});

// A GET to Bitbucket through the local server. Too many requests (429) or busy (503): waits, longer each
// time, and asks again; the other requests wait along.
let busyUntil = 0;
async function getFromBitbucket(url, conn) {
  for (let attempt = 0; ; attempt++) {
    while (Date.now() < busyUntil) await new Promise(r => setTimeout(r, busyUntil - Date.now() + Math.random() * 300));
    const reply = await post('/api/get', { url, connection: conn });
    if ((reply.status !== 429 && reply.status !== 503) || attempt >= 5) return reply;
    busyUntil = Math.max(busyUntil, Date.now() + 1000 * 2 ** attempt);
  }
}

// Every file of a repository, or of a folder in it: { files, capped }. Throws an Error (with .status
// for a Bitbucket reply) when it can't be listed.
// The folders a scan leaves out (Settings › Skip folders); '-' saved: none.
const skipEntries = () => { const v = store.get('scanSkip'); return v === '-' ? [] : folderNames(v || Loc.SKIP_DEFAULT); };
// files: those not under a skipped folder (below the folder listed); skipped: how many were left out.
async function listFiles(where, conn, onPage = () => {}) {
  const r = await listAllFiles(where, conn, onPage);
  const { kept, skipped } = Loc.skipFolders(r.files, skipEntries(), where.folder || '');
  return { ...r, files: kept, skipped: skipped.length };
}
async function listAllFiles({ project, repo, ref = '', folder = '' }, conn, onPage = () => {}) {
  const cfg = { ...conn, project, repo };
  const off = copyOf({ project, repo });
  const fromCopy = () => ({ files: Off.filesIn(off.files, folder), capped: false, offline: true });
  if (off && offlineFirst(conn)) return fromCopy();
  if (offlineFirst(conn)) throw Object.assign(new Error(notInCopy({ project, repo }, conn)), { status: 404 });
  const files = [];
  let url = Loc.fileListUrl({ project, repo, ref, folder }, cfg);
  while (url && files.length < MAX_REPO_FILES) {
    onPage(files.length);
    let reply;
    try {
      reply = await getFromBitbucket(url, conn);
    } catch (err) {
      if (off) return fromCopy();  // Bitbucket can't be reached
      throw err;
    }
    const problem = Loc.responseProblem(reply, `Not found: ${project}/${repo}${folder ? '/' + folder : ''}${ref ? ` on branch ${ref.replace(/^refs\/heads\//, '')}` : ''}. Check Project, Repository${ref ? ', Path and Branch' : ' and Path'}.`);
    if (problem) throw Object.assign(new Error(problem), { status: reply.status });
    const page = Loc.parseFileList(reply.body, url, Loc.isCloud(cfg), folder);
    files.push(...page.files);
    url = page.next;
  }
  return { files, capped: files.length >= MAX_REPO_FILES };
}

// Finds classes anywhere in a repository: { files, find (see Loc.javaFinder), complete }. The file list is
// fetched once and kept until that repository is scanned again; complete is false when it is cut
// off or could not be fetched.
const finders = new Map();
const finderKey = (conn, project, repo, ref) => [conn.baseUrl, conn.user, project, repo, ref || ''].join('|');
function classFinder(where, conn) {
  const key = finderKey(conn, where.project, where.repo, where.ref);
  if (!finders.has(key)) {
    finders.set(key, listFiles({ ...where, folder: '' }, conn)
      .then(r => ({ files: r.files, find: Loc.javaFinder(r.files), complete: !r.capped }))
      .catch(() => { finders.delete(key); return { files: [], find: () => null, complete: false }; }));
  }
  return finders.get(key);
}

// The same for a repository and its base(s): files and paths are named as in shared/family.js. loc: a pulled
// file, whose branch is used for its repository.
const familyFinders = new Map();
async function familyFinder(family, conn, loc = null) {
  const where = family.map(r => ({ ...r, ref: (loc && Family.sameRepo(loc, r) && loc.ref) || '' }));
  if (where.length === 1) return classFinder(where[0], conn);
  const key = where.map(w => finderKey(conn, w.project, w.repo, w.ref)).join(' ');
  if (!familyFinders.has(key)) {
    familyFinders.set(key, Promise.all(where.map(w => classFinder(w, conn))).then(lists => {
      const files = Family.mergeFiles(lists.map((l, i) => ({ ...family[i], files: l.files })));
      const complete = lists.every(l => l.complete);
      if (!complete) familyFinders.delete(key);
      return { files, find: Loc.javaFinder(files), complete };
    }));
  }
  return familyFinders.get(key);
}

$('repo-form').addEventListener('submit', async e => {
  e.preventDefault();
  const conn = connection();
  if (!conn.baseUrl || (!offline.repos.size && (!conn.user || !conn.password))) {
    setRepoStatus('');
    showTab('settings');
    setConnStatus(`Fill in the ${!conn.baseUrl ? 'Bitbucket URL' : !conn.user ? 'user ID' : 'password'} to pull from Bitbucket.`, true);
    return;
  }
  const project = repoBox.$('project').value.trim();
  const repo = repoBox.$('repo').value.trim();
  const folder = repoBox.$('path').value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const branch = repoBox.$('branch').value.trim();
  if (!project || !repo) { setRepoStatus('Fill in Project and Repository.', true); return; }
  // Its base first (all its lists), so that this repository's lists can use them.
  const family = familyOf({ project, repo });
  const bases = $('base-scan').checked ? family.slice(1).reverse() : [];
  const problems = [];
  $('repo-go').disabled = true;
  try {
    for (const b of bases) {
      const error = await scanRepository({ ...b, folder: '' }, conn, 'Base repository first: ', true);
      if (!error) continue;
      problems.push(`Base repository ${Family.nameOf(b)}: ${error.message}`);
      if (error.status === 401) { setRepoStatus(error.message, true); return; }
    }
    await scanRepository({ project, repo, folder, branch }, conn, '', false, problems);
  } finally {
    $('repo-go').disabled = false;
  }
});

// The repositories scanned since the page was loaded, with the files read: "PROJECT/repo" -> scan.
const scans = new Map();

// Lists a repository's files and makes its lists. wait: until these are done. Returns an error, or null.
// branch: the Branch field ('' for the default branch): the files are listed, read and linked on it.
async function scanRepository({ project, repo, folder, branch = '' }, conn, before, wait, problems = []) {
  const ref = Loc.branchRef(branch, conn);
  const cfg = { ...conn, project, repo, ...(ref ? { branch: ref } : {}) };
  const where = `${project}/${repo}${folder ? '/' + folder : ''}${branch ? ` @ ${branch}` : ''}`;
  let files, capped, fromCopy, skipped;
  try {
    ({ files, capped, offline: fromCopy, skipped } = await listFiles({ project, repo, ref, folder }, conn, n => setRepoStatus(`${before}scanning ${where}… ${n} files`)));
  } catch (err) {
    if (err.status === 401) { loggedIn = false; updateState(); }
    setRepoStatus([...problems, err.message].join(' '), true);
    return err;
  }
  if (!fromCopy) loggedIn = true;
  updateState();
  const scan = { project, repo, folder, branch: fromCopy ? '' : branch, files, cfg: fromCopy ? { ...conn, project, repo } : cfg, open: new Set(), pulled: Date.now() };
  // Read from the offline copy (Bitbucket down, no password, or working offline): its files too.
  if (fromCopy) scan.copy = copyOf(scan);
  await prepare(scan, conn);
  // A scan of a branch is not used as the base of another repository (that one uses the default branch).
  if (!folder && !scan.branch) scans.set(`${conn.baseUrl}|${Family.nameOf(scan)}`, scan);
  familyFinders.clear();
  repoScan = scan;
  remember(scan);
  // A fresh list for class lookups: this one when it is the whole repository, else fetched when needed.
  for (const k of finders.keys()) if (k.startsWith(finderKey(conn, project, repo, ''))) finders.delete(k);
  if (!folder) finders.set(finderKey(conn, project, repo, scan.branch ? ref : ''), Promise.resolve({ files, find: Loc.javaFinder(files), complete: !capped }));
  const skips = skipped ? ` ${skipped} file${skipped === 1 ? '' : 's'} in skipped folders (${skipEntries().join(', ')}; Settings › Skip folders) left out.` : '';
  const offBranch = fromCopy && branch ? ` The offline copy has the default branch, not ${branch}.` : '';
  const base = scan.parents.length ? ` Base: ${scan.parents.map(p => `${Family.nameOf(p)}, ${p.files.length} file${p.files.length === 1 ? '' : 's'}`).join('; ')}.` : '';
  setRepoStatus(wait ? `${before}reading the lists of ${where}…`
    : [...problems, `${fromCopy ? 'From the offline copy' : 'Scanned'} ${where}: ${files.length} file${files.length === 1 ? '' : 's'}${capped ? ` (stopped at ${MAX_REPO_FILES}; scan a folder with Path)` : ''}.${skips}${offBranch}${base}`].join(' '), capped || problems.length > 0 || !!offBranch);
  const lists = openScan(scan);
  if (wait) await lists;
  return null;
}

// Its bases' files, to look up what is not here. names: the files of all of them (see shared/family.js).
async function prepare(scan, conn = connection()) {
  scan.family = familyOf(scan);
  scan.parents = await Promise.all(scan.family.slice(1).map(async r => {
    const key = `${conn.baseUrl}|${Family.nameOf(r)}`;
    return scans.get(key) || { ...r, files: (await classFinder({ ...r, ref: '' }, conn)).files, cfg: { ...conn, ...r } };
  }));
  scan.names = scan.parents.length ? Family.mergeFiles([scan, ...scan.parents]) : scan.files;
}

// Shows a scan in the Repository tab and makes its lists (files already read are not read again). Returns when they are done.
function openScan(scan) {
  repoScan = scan;
  familyFinders.clear();
  showRepoTab('pulled');
  $('repo-subs').hidden = false;
  showRepoSub(store.get('repoSub') || 'folders');
  drawRepoTree();
  drawPulled();
  const lists = Promise.all([apiFileList.map(), controllerFileList.map(), utilList.map(), mapLayers()]);
  suggestFolders();
  return lists;
}

// ---- The repositories pulled this session: shown again with a click, and exported as an offline copy ----

const MAX_PULLED = 20;
const pulled = [];  // newest first
const normUrl = url => String(url || '').trim().replace(/\/+$/, '').toLowerCase();
const scanName = s => `${s.repo}${s.folder ? '/' + s.folder : ''}${s.branch ? ` @ ${s.branch}` : ''}`;
function remember(scan) {
  const same = s => normUrl(s.cfg.baseUrl) === normUrl(scan.cfg.baseUrl) && Family.sameRepo(s, scan) && s.folder === scan.folder && (s.branch || '') === (scan.branch || '');
  const at = pulled.findIndex(same);
  if (at >= 0) pulled.splice(at, 1);
  pulled.unshift(scan);
  pulled.length = Math.min(pulled.length, MAX_PULLED);
  drawPulled();
}
function drawPulled() {
  $('repo-pulled').hidden = !pulled.length;
  $('repo-none').hidden = pulled.length > 0;
  $('rtab-pulled-count').textContent = pulled.length;
  $('rtab-pulled-count').hidden = !pulled.length;
  $('repo-pulled-list').innerHTML = pulled.map((s, i) => {
    const when = s.copy ? `from the offline copy ${offline.name}` : `pulled at ${new Date(s.pulled).toLocaleTimeString()}`;
    return `<button type="button" class="pulled-chip" data-pulled="${i}" aria-pressed="${s === repoScan}" title="${esc(`${s.project}/${scanName(s)}: ${s.files.length} files, ${when}. Click to show it again.`)}">${esc(scanName(s))} <span class="subtab-count">${s.files.length}</span>${s.copy ? ' <span class="rf-tag">offline</span>' : ''}</button>`;
  }).join('');
  if (!$('repo-export-box').hidden) drawExportBox();
}
$('repo-pulled-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-pulled]');
  if (!b) return;
  const scan = pulled[+b.dataset.pulled];
  if (!scan || scan === repoScan) return;
  if (!scan.family) await prepare(scan);
  setRepoStatus(`Showing ${scan.project}/${scanName(scan)}: ${scan.files.length} files, ${scan.copy ? 'from the offline copy' : `pulled at ${new Date(scan.pulled).toLocaleTimeString()}`}. Pull from Bitbucket to get it fresh.`);
  openScan(scan);
});

// Export: what the file will hold. Only the repositories of this Bitbucket URL (and the offline copy's).
const exportScans = () => pulled.filter(s => s.copy || normUrl(s.cfg.baseUrl) === normUrl(connection().baseUrl));
// The code files that were not read yet (not those under src/test, unless that is what was pulled).
function unreadCode(list) {
  const seen = new Set(), out = [];
  for (const s of list) {
    if (s.copy) continue;  // can only give what it has
    const isTest = Loc.isTestFile(s.folder + '/');
    const sameRepo = list.filter(x => Family.sameRepo(x, s));
    for (const file of s.files) {
      const k = `${Off.key(s.project, s.repo)}|${file}`;
      if (seen.has(k) || !Off.CODE_FILE.test(file) || (!isTest && Loc.isTestFile(file))) continue;
      seen.add(k);
      if (!sameRepo.some(x => x.texts && x.texts.has(file))) out.push({ scan: s, file });
    }
  }
  return out;
}
// The repositories ticked in the Export box (all at first).
const exportOff = new Set();
const exportChosen = () => exportScans().filter(s => !exportOff.has(s));
function drawExportBox() {
  const all = exportScans();
  const list = exportChosen();
  const n = unreadCode(list).length;
  $('export-what').innerHTML = all.length ? 'One Excel file per repository ticked: ' + all.map((s, i) => `<label class="check"><input type="checkbox" data-export="${i}"${exportOff.has(s) ? '' : ' checked'}> ${esc(`${s.project}/${scanName(s)}`)} <span class="subtab-count">${s.files.length}</span></label>`).join(' ')
    : 'Nothing pulled from this Bitbucket URL yet.';
  $('export-all-label').hidden = !n;
  $('export-all-text').textContent = `Also read the ${n} code file${n === 1 ? '' : 's'} not read yet (.java, .xml, .vm, .properties …), so Enterprise Trace can follow any class${n > 2000 ? '; this takes a while' : ''}`;
  $('export-go').disabled = !list.length;
}
$('export-what').addEventListener('change', e => {
  const s = exportScans()[+e.target.dataset.export];
  if (!s) return;
  if (e.target.checked) exportOff.delete(s); else exportOff.add(s);
  drawExportBox();
});
$('repo-export').addEventListener('click', () => {
  $('repo-export-box').hidden = !$('repo-export-box').hidden;
  $('repo-export').setAttribute('aria-expanded', String(!$('repo-export-box').hidden));
  if (!$('repo-export-box').hidden) drawExportBox();
});
// The lists saved for a repository (Endpoint, Routes, Beans, API File, Controller, Processor, Util): prefix -> list.
function listsOf(s) {
  const tail = `Index:${normUrl(s.cfg.baseUrl)}|${s.project}/${s.repo}`;
  const out = {};
  const take = (k, get) => {
    if (!k || !k.startsWith('enterprisezline.') || !k.endsWith(tail)) return;
    const prefix = k.slice('enterprisezline.'.length, k.length - tail.length);
    if (/^[a-z]+$/.test(prefix) && !out[prefix]) { try { out[prefix] = get(); } catch { /* skip a damaged entry */ } }
  };
  for (const [k, v] of pageIndexes) take(k, () => v);
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); take(k, () => JSON.parse(localStorage.getItem(k))); } } catch { /* storage unavailable */ }
  return out;
}
async function textsOf(s) {
  const out = new Map(s.copy ? s.copy.texts : []);
  for (const [file, read] of s.texts || []) {
    const res = await read;
    if (res && typeof res.content === 'string') out.set(file, res.content);
  }
  return out;
}
let exporting = null;
$('export-go').addEventListener('click', async () => {
  if (exporting) { exporting.stop = true; return; }
  const list = exportChosen();
  if (!list.length) return;
  const job = exporting = { stop: false };
  const say = (text, bad = false) => { $('export-status').textContent = text; $('export-status').className = bad ? 'error' : ''; };
  $('export-go').textContent = 'Stop';
  try {
    if ($('export-all').checked && !$('export-all-label').hidden) {
      const todo = unreadCode(list), queue = todo.slice(), conn = connection();
      let done = 0;
      await Promise.all(Array.from({ length: Math.min(LIST_PARALLEL, queue.length) }, async () => {
        while (queue.length && !job.stop) {
          const t = queue.shift();
          await readScanned(t.scan, t.file, conn);
          done++;
          if (done % 10 === 0 || !queue.length) say(`reading ${done} of ${todo.length} files…`);
        }
      }));
      if (job.stop) { say('Stopped: nothing was exported (the files read are kept for the next Export).'); return; }
    }
    // Each repository is shown in turn, so that its lists are made (from the files already read), and written as one Excel file.
    const back = repoScan;
    const done = [];
    for (const s of list) {
      if (job.stop) break;
      say(`Writing ${s.project}/${scanName(s)}…`);
      if (!s.family) await prepare(s);
      await openScan(s);
      await listsIdle();
      const now = new Date();
      const sheets = Off.workbook({ bitbucket: connection().baseUrl || offline.bitbucket, tables: repoTables(s), repo: {
        project: s.project, repo: s.repo, folder: s.folder, base: baseTexts()[baseKey(s)] || (s.copy ? s.copy.base : ''),
        pulled: new Date(s.pulled).toISOString(), files: s.files, texts: await textsOf(s), lists: { ...(s.copy ? s.copy.lists : {}), ...listsOf(s) } } }, now);
      const bytes = await XL.writeXlsx(sheets, now);
      const name = Off.fileName([{ repo: scanName(s).replace(/\//g, '-') }], now, '.xlsx');
      saveFile(name, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      done.push(`${name} (${bytes.length < 1048576 ? `${Math.max(1, Math.round(bytes.length / 1024))} KB` : `${(bytes.length / 1048576).toFixed(1)} MB`})`);
    }
    if (back && back !== repoScan) openScan(back);
    say(`Exported ${done.join(', ')}${job.stop ? '; stopped before the others' : ''}. Each has the sheets Summary, Folders, Controller, API File, the layers (Endpoint to Templates), Util, DB Config and Code. Load them in Settings › Offline copy when Bitbucket is down.`);
  } catch (err) {
    say(`Export failed: ${err.message}`, true);
  } finally {
    exporting = null;
    $('export-go').textContent = 'Download';
  }
});
// Until no list of the Repository tab is still reading.
async function listsIdle() {
  const busy = () => ['af', 'cf', 'um', ...LAYERS.map(d => 'ly-' + d.key)].some(p => /reading/.test($(p + '-state').textContent));
  for (let i = 0; i < 6000 && busy(); i++) await new Promise(r => setTimeout(r, 100));
}
// The lists of the scan shown, as sheets for Export: as Copy gives them, but every row (no filter).
function repoTables(scan) {
  return [
    { name: 'Folders', about: 'Every file, with its country (a folder named after one), its nature (Settings › File natures), the lists it is in, and Check', rows: folderTable(scan.files) },
    { name: 'Controller', about: 'The methods of the Controller files, with their Command handler and Command file', rows: controllerFileList.table() },
    { name: 'API File', about: 'The methods of the API files', rows: apiFileList.table() },
    ...layerLists.filter(l => l.def.group === 'endpoints').map(l => ({ name: l.def.label, about: `Endpoints › ${l.def.label}: ${l.def.about}`, rows: l.table() })),
    ...layerLists.filter(l => l.def.group === 'components').map(l => ({ name: l.def.label, about: `Components › ${l.def.label}: ${l.def.about}`, rows: l.table() })),
    { name: 'Util', about: 'Components › Util: the classes of the Util list', rows: utilList.table() },
    { name: 'DB Config', about: 'DB Config: the parameters kept in database tables, as typed in this browser (a reference table)', rows: dbConfig.table() },
  ];
}

// ---- The offline copy (Settings): files read from a file exported above instead of Bitbucket ----

const offlineOnly = () => offline.repos.size > 0 && $('offline-only').checked;
// Read from the copy first: when working offline, or without a password.
const offlineFirst = conn => offline.repos.size > 0 && (offlineOnly() || !conn.password);
const copyOf = where => offline.repos.get(Off.key(where.project, where.repo)) || null;
const notInCopy = (where, conn) => `${where.project}/${where.repo} is not in the offline copy.` +
  (offlineOnly() ? ' Untick "Work offline" (Settings) to pull it from Bitbucket.' : !conn.password ? ' Fill in the password to pull it from Bitbucket.' : '');
// A file of the copy as fetchFile gives it (offline: true). why: Bitbucket could not be reached.
function fromCopy(c, loc, off, why = '') {
  const text = off.texts.get(loc.path);
  if (text != null) return { ...c, loc, content: text, offline: true, ...(why ? { offlineWhy: why } : {}) };
  const error = off.fileSet.has(loc.path)
    ? `${loc.path.split('/').pop()} is in the offline copy of ${off.repo}, but without its text: export again with "Also read the code files".`
    : `File not found in the offline copy: ${loc.project}/${loc.repo}/${loc.path}.`;
  return { ...c, loc, offline: true, status: 404, error: error + (why ? ` Bitbucket: ${why}` : '') };
}
// For the status line after a Pull: how many files came from the copy.
function copyNote(results) {
  const n = results.filter(r => r.offline && r.content != null).length;
  if (!n) return '';
  return `${n} file${n === 1 ? '' : 's'} from the offline copy (exported ${new Date(offline.exported).toLocaleString()})${results.some(r => r.offlineWhy) ? ', as Bitbucket could not be reached' : ''}. `;
}
function setOfflineStatus(text, bad = false) {
  $('offline-status').textContent = text;
  $('offline-status').className = bad ? 'error' : '';
}
function drawOffline() {
  const repos = [...offline.repos.values()];
  $('offline-only').disabled = !repos.length;
  $('offline-forget').hidden = !repos.length;
  $('offline-state').textContent = repos.length ? `${repos.length} repositor${repos.length === 1 ? 'y' : 'ies'} loaded` : 'none loaded';
  const names = { af: 'API File', cf: 'Controller', um: 'Util' };
  $('offline-list').innerHTML = repos.map(r => `<li><b>${esc(r.project)}/${esc(r.repo)}</b>${r.base ? ` (base ${esc(r.base)})` : ''}: ${r.files.length} files, ${r.texts.size} with their text; from ${esc(r.source)}, exported ${esc(new Date(r.exported).toLocaleString())}` +
    `${Object.keys(r.lists).length ? `; lists: ${esc(Object.keys(r.lists).map(k => names[k] || k).join(', '))}` : ''}</li>`).join('');
  $('offline-use').textContent = !repos.length ? '' : offlineOnly() ? 'Everything is read from this copy; Bitbucket is not asked.'
    : 'Used for these repositories when there is no password or Bitbucket can\'t be reached; tick Work offline to use only it.';
  updateState();
}
function loadCopy(copy, name) {
  if (!$('conn-url').value.trim() && copy.bitbucket) {
    $('conn-url').value = copy.bitbucket;
    store.set('baseUrl', copy.bitbucket);
  }
  Object.assign(offline, { bitbucket: copy.bitbucket, exported: copy.exported, name: offline.repos.size && offline.name && offline.name !== name ? `${offline.name}, ${name}` : name });
  const conn = connection();
  const urls = [...new Set([copy.bitbucket, conn.baseUrl].filter(Boolean))];
  const bases = baseTexts();
  for (const r of copy.repos) {
    r.fileSet = new Set(r.files);
    r.source = name;
    r.exported = copy.exported;
    offline.repos.set(Off.key(r.project, r.repo), r);
    // Its lists, as if made here: the other tabs look them up. (An older copy's Endpoint, Routes, Beans and
    // Processor lists are no longer used.)
    for (const gone of ['ep', 'rm', 'bm', 'pm']) delete r.lists[gone];
    for (const url of urls) {
      for (const [prefix, data] of Object.entries(r.lists)) {
        if (!data || !Array.isArray(data.rows)) continue;
        const key = 'enterprisezline.' + indexKey(prefix, url, r.project, r.repo);
        pageIndexes.set(key, data);
        offline.keys.push(key);
      }
    }
    if (r.base && !bases[baseKey(r)]) bases[baseKey(r)] = r.base;
  }
  store.set('bases', JSON.stringify(bases));
  // In the Repository tab as pulled repositories.
  for (const r of copy.repos.slice().reverse()) {
    const scan = { project: r.project, repo: r.repo, folder: r.folders.length === 1 ? r.folders[0] : '', files: r.files, cfg: { ...conn, project: r.project, repo: r.repo },
      open: new Set(), pulled: Date.parse(r.pulled) || Date.parse(copy.exported) || Date.now(), copy: r };
    const key = `${conn.baseUrl}|${Family.nameOf(scan)}`;
    if (!scan.folder && (!scans.has(key) || scans.get(key).copy)) scans.set(key, scan);
    remember(scan);
  }
  finders.clear();
  familyFinders.clear();
  drawOffline();
}
$('offline-file').addEventListener('change', async e => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  setOfflineStatus('Loading…');
  const loaded = [], bad = [];
  for (const file of files) {
    try {
      const copy = /\.xlsx$/i.test(file.name) ? Off.parse(Off.fromSheets(await XL.readSheets(await file.arrayBuffer()))) : Off.parse(await file.text());
      loadCopy(copy, file.name);
      loaded.push(...copy.repos.map(r => r.repo));
    } catch (err) {
      bad.push(`${file.name}: ${err.message}`);
    }
  }
  setOfflineStatus([loaded.length ? `Loaded ${loaded.join(', ')}; also under Repository › Results.` : '', ...bad].filter(Boolean).join(' '), bad.length > 0);
});
$('offline-only').addEventListener('change', drawOffline);
$('offline-forget').addEventListener('click', () => {
  for (const k of offline.keys) pageIndexes.delete(k);
  for (let i = pulled.length - 1; i >= 0; i--) if (pulled[i].copy) pulled.splice(i, 1);
  for (const [k, s] of scans) if (s.copy) scans.delete(k);
  if (repoScan && repoScan.copy) { repoScan = null; $('repo-subs').hidden = true; }
  Object.assign(offline, { bitbucket: '', exported: '', name: '', keys: [] });
  offline.repos.clear();
  $('offline-only').checked = false;
  finders.clear();
  familyFinders.clear();
  drawPulled();
  drawOffline();
  setOfflineStatus('Forgotten.');
});

// A file of a scan or of its bases, named as in shared/family.js: its text, and its Bitbucket page.
function readNamed(scan, file, conn) {
  const w = Family.locate(file, scan);
  const home = Family.sameRepo(w, scan) ? scan : scan.parents.find(p => Family.sameRepo(p, w));
  return readScanned(home, w.path, conn);
}
function browseUrlOf(scan, file) {
  const w = Family.locate(file, scan);
  // A file of a base: on its default branch (only this repository is scanned on the Branch).
  try { return Loc.resolveLocation(w.path, { ...scan.cfg, project: w.project, repo: w.repo, ...(Family.sameRepo(w, scan) ? {} : { branch: '' }) }).browseUrl; } catch { return ''; }
}
const plainPath = file => Family.locate(file, {}).path;

// The rows of the bases' saved lists, for a list of the scan: level 1 for its base, and so on.
function baseRows(scan, indexes, convert = r => r) {
  return scan.family.slice(1).flatMap((b, i) => {
    const ix = indexes.find(x => Family.sameRepo(x, b));
    const named = (file) => { const w = Family.locate(file, b); return Family.nameFrom(scan, w, w.path); };
    return (ix ? ix.rows : []).map(r => {
      const file = named(r.file);
      return { ...convert(r), file, ...(r.chain ? { chain: r.chain.map(named) } : {}), level: i + 1, browse: browseUrlOf(scan, file) };
    });
  });
}
// For a list's state line and note: how many rows come from the bases, and bases without a saved list.
const baseCount = (scan, rows) => scan.family.slice(1).map((b, i) => { const n = rows.filter(r => r.level === i + 1).length; return n ? ` + ${n} from ${b.repo}` : ''; }).join('');
const baseMissing = (scan, indexes) => scan.family.slice(1).filter(b => !indexes.some(x => Family.sameRepo(x, b)))
  .map(b => `No saved list of the base ${b.repo}: tick "Scan the base first" and pull again.`).join(' ');
// What a row of a list has to do with the bases.
function levelTag(scan, r) {
  if (r.level) {
    const b = scan.family[r.level];
    return ` <span class="rf-tag base" title="From the base repository ${esc(Family.nameOf(b))}">${esc(b.repo)}</span>` +
      (r.overridden ? ` <span class="pill over" title="${esc(overriddenBy(scan, r))} has its own: that one is used">overridden</span>` : '');
  }
  return r.overrides && r.overrides.length ? ` <span class="rf-tag" title="Used instead of the one in the base repository">overrides ${esc(r.overrides.map(l => scan.family[l].repo).join(', '))}</span>` : '';
}
const levelText = (scan, r) => (r.level ? scan.family[r.level].repo + (r.overridden ? ` (overridden by ${overriddenBy(scan, r)})` : '') : scan.repo);
// The repository whose row wins over an overridden one: one that extends it, or a base listed before it.
function overriddenBy(scan, r) { const w = scan.family[r.by]; return w ? w.repo : 'A repository that extends it'; }

// ---- Repository tab: the lists, each reading the files that fit its folder box ----

const MAX_LIST_FILES = 10000;
const LIST_PARALLEL = 6;

// A file of the scanned repository, read once per scan: the lists share files, and mapping again with
// other folder names only reads the new ones.
function readScanned(scan, file, conn) {
  scan.texts = scan.texts || new Map();
  if (!scan.texts.has(file)) {
    const c = { key: 'list', label: 'File', url: file };
    const read = scan.copy ? Promise.resolve(fromCopy(c, { project: scan.project, repo: scan.repo, path: file, ref: '' }, scan.copy)) : fetchFile(c, scan.cfg, conn);
    scan.texts.set(file, read.then(res => {
      if (res.error) scan.texts.delete(file);
      return res;
    }));
  }
  return scan.texts.get(file);
}

// Runs each(file, i) for every file of a list, a few at a time, with the progress in the list's state
// line and its button (Map …) as a Stop button. current(): false once a newer run has started;
// failed: gets a line for a file that could not be understood, so the others go on.
// Returns how many files were read when it was stopped by the user, else null.
const reading = new Map();  // button id -> { stop }
async function readList(prefix, list, current, failed, each) {
  const button = $(prefix + '-go'), state = $(prefix + '-state');
  const queue = list.map((file, i) => ({ file, i }));
  const start = Date.now();
  let done = 0, stopped = false;
  const job = { stop() { stopped = true; queue.length = 0; } };
  reading.set(button.id, job);
  button.dataset.label = button.dataset.label || button.textContent;
  button.textContent = 'Stop';
  const progress = () => {
    const left = (Date.now() - start) / done * (list.length - done) / 1000;
    const time = Date.now() - start < 3000 || left < 5 ? '' : left < 90 ? `, about ${Math.ceil(left / 5) * 5} seconds left` : `, about ${Math.round(left / 60)} minutes left`;
    state.textContent = `reading ${done} of ${list.length} files…${time}${Date.now() < busyUntil ? ' (Bitbucket asked to slow down: waiting)' : ''}`;
  };
  const worker = async () => {
    while (queue.length) {
      const { file, i } = queue.shift();
      try {
        await each(file, i);
      } catch (err) {
        failed.push(`${file.split('/').pop()}: ${err.message}`);
      }
      if (!current()) return;
      done++;
      progress();
    }
  };
  await Promise.all(Array.from({ length: Math.min(LIST_PARALLEL, list.length) }, worker));
  if (reading.get(button.id) === job) {
    reading.delete(button.id);
    button.textContent = button.dataset.label;
  }
  return stopped ? done : null;
}

// The Map … buttons: stop the reading, or start it.
function mapButton(prefix, map) {
  $(prefix + '-go').addEventListener('click', () => { const job = reading.get(prefix + '-go'); if (job) job.stop(); else map(); });
}

// The parts of a list's note that are the same for every list.
const listNote = {
  incomplete: (all, list, stopped) => (stopped != null ? `Stopped after ${stopped} of ${list.length} files: this list is not complete.`
    : all.length > list.length ? `Only the first ${list.length} of ${all.length} files were read; use fewer folder names, or scan a folder with Path.` : ''),
  unsaved: saved => (saved ? '' : 'Too big to save in this browser: the Enterprise Trace tab can use it until the page is reloaded.'),
  failed: failed => (failed.length ? `Not read: ${failed.slice(0, 10).join('; ')}${failed.length > 10 ? `; and ${failed.length - 10} more` : ''}` : ''),
};
const folderNames = text => String(text || '').split(/[,;]/).map(s => s.trim().replace(/^\/+|\/+$/g, '')).filter(Boolean);
const quoteNames = text => folderNames(text).map(n => `"${n}"`).join(' or ');

// ---- Endpoints › API File and Controller: the methods of the Java files found by folder and file name, e.g.
// api/*Api.java: PaymentApi.java in a folder named api or any folder under it ----

// columns: [{ copy: [[title, text of a row], …] (one or more columns in Copy), html: of a row }, …], between the method
// and the file.
// read(file, text, mapper): the methods of a file, from its text or with a mapper (shared/mappings.js).
// order: the on-screen columns, by key: 'method', 'country', 'file', 'path' and the key of each of `columns` that has html (by
// default in their order after Country); Copy keeps its own order.
function methodList(prefix, folders, columns, read, order = null) {
  const el = id => $(`${prefix}-${id}`);
  const key = `${prefix}Folder`;
  const folderOf = r => plainPath(r.file).split('/').slice(0, -1).join('/');
  const nameOf = r => r.file.split('/').pop();
  // A class in the base too: the one of the extending repository is used (compared without the module).
  const classPath = r => plainPath(r.file).replace(/^.*?(?:^|\/)src\/main\/java\//, '');
  let rows = [];
  let runs = 0;
  function draw() {
    if (!repoScan || !rows.length) return;
    const scan = repoScan;
    const mark = Loc.isCloud(scan.cfg) ? '#lines-' : '#';
    const shown = columns.filter(c => c.html);
    const cells = {
      method: r => `<td title="${esc(`${r.type}.${r.name}(${r.types.join(', ')})`)}"><b>${esc(r.name)}</b>${levelTag(scan, r)}</td>`,
      country: r => `<td>${folderTag(plainPath(r.file)) || regionalTag('No country in the file path')}</td>`,
      ...Object.fromEntries(shown.map((c, i) => [c.key || `col${i}`, r => `<td>${c.html(r)}</td>`])),
      file: r => `<td><a href="${esc(browseUrlOf(scan, r.file))}${mark}${r.line}" target="_blank" rel="noopener" title="${esc(plainPath(r.file))}">${esc(nameOf(r))}:${r.line}</a></td>`,
      path: r => `<td><code class="file-path">${esc(folderOf(r)) || '/'}</code></td>`,
    };
    const keys = order || ['method', 'country', ...shown.map((c, i) => c.key || `col${i}`), 'file', 'path'];
    el('table').querySelector('tbody').innerHTML = rows.map(r => `
    <tr${r.overridden ? ' class="overridden"' : ''}>${keys.map(k => cells[k](r)).join('')}</tr>`).join('');
  }
  async function map() {
    if (!repoScan) return;
    const scan = repoScan;
    const run = ++runs;
    const entries = el('folder').value.trim() || folders;
    const isTest = Loc.isTestFile(scan.folder + '/');
    // This repository: by the list rule (listMembers: also every file of its nature, in any folder); its bases: by folder.
    const inFolders = s => Loc.filesInFolders(s.files, folderNames(entries), '.java');
    const files = [scan, ...scan.parents].flatMap((s, level) => (level ? inFolders(s) : listMembers(scan, prefix, inFolders(s), '.java').files).filter(p => isTest || !Loc.isTestFile(p))
      .map(p => ({ file: Family.nameFrom(scan, s, p), level })));
    Family.markOverrides(files, r => [classPath(r)]);
    const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    files.sort((a, b) => byText(nameOf(a), nameOf(b)) || a.level - b.level || byText(a.file, b.file));
    const failed = [];
    const toRead = files.slice(0, MAX_LIST_FILES);
    const found = new Map();  // file -> its methods
    rows = [];
    el('table').hidden = el('copy').hidden = el('note').hidden = true;
    el('state').className = 'state';
    const conn = connection();
    const text = async file => {
      if (run !== runs) return null;
      const res = await readNamed(scan, file, conn);
      if (res.error) failed.push(`${file.split('/').pop()}: ${res.error}`);
      return res.error ? null : res.content;
    };
    const mapper = Mappings.createMapper({ files: scan.names, read: text });
    const stopped = await readList(prefix, toRead.map(r => r.file), () => run === runs, failed, async file => {
      const list = await read(file, text, mapper);
      if (list) found.set(file, list);
    });
    if (run !== runs || repoScan !== scan) return;
    const listed = files.flatMap(r => (found.get(r.file) || []).map(m => ({ ...m, ...r })));
    if (prefix === 'cf') await attachCommands(scan, listed, conn);
    if (run !== runs || repoScan !== scan) return;
    rows = listed;
    const saved = saveMethodIndex(prefix, scan, rows);
    draw();
    if (prefix === 'cf') redrawUsedBy();
    el('table').hidden = el('copy').hidden = !rows.length;
    const own = rows.filter(r => !r.level);
    const ownFiles = new Set(own.map(r => r.file)).size;
    el('state').textContent = `${own.length} method${own.length === 1 ? '' : 's'} in ${ownFiles} file${ownFiles === 1 ? '' : 's'}${baseCount(scan, rows)}`;
    el('state').className = 'state' + (rows.length ? ' ok' : '');
    const empty = [...found.values()].filter(list => !list.length).length;
    el('note').textContent = files.length ? [
      !rows.length ? '' : saved ? 'Saved: Pull in the Enterprise Trace tab fills the APIController box from it, by the API method.' : listNote.unsaved(false),
      empty ? `${empty} file${empty === 1 ? ' declares' : 's declare'} no method.` : '',
      listNote.incomplete(files, toRead, stopped), listNote.failed(failed),
    ].filter(Boolean).join(' ') : `No Java file fits ${quoteNames(entries)} here. Change the folder or file name (separate several with commas) and click Find files.`;
    el('note').className = 'note' + (failed.length ? ' error' : '');
    el('note').hidden = !el('note').textContent;
  }
  el('folder').value = store.get(key) || folders;
  el('folder').addEventListener('input', () => store.set(key, el('folder').value.trim()));
  el('folder').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); map(); } });
  mapButton(prefix, map);
  const table = () => [['Class', 'API Method', 'Country', ...columns.flatMap(c => c.copy.map(x => x[0])), 'File', 'Line', 'File path', 'Repository'],
      ...rows.map(r => [r.type, r.name, (Country.ofFolder(plainPath(r.file), countryCodes()) || {}).code || (countryCodes().size ? 'Regional' : ''), ...columns.flatMap(c => c.copy.map(x => x[1](r))), nameOf(r), r.line, folderOf(r), levelText(repoScan, r)])];
  el('copy').addEventListener('click', async () => {
    const text = tsv(table());
    try {
      await navigator.clipboard.writeText(text);
      setRepoStatus(`${rows.length} methods copied (tab-separated, pastes into Excel).`);
    } catch {
      setRepoStatus('Clipboard not available in this browser.', true);
    }
  });
  return { map, draw, table, rows: () => rows };
}

const noValue = title => `<span class="none" title="${title}">—</span>`;
const requestOf = r => r.types.join(', ');
const apiFileList = methodList('af', 'api/*Api.java', [
  { key: 'request', copy: [['Request', requestOf]], html: r => (r.types.length ? `<code>${esc(requestOf(r))}</code>` : noValue('No parameters')) },
  { key: 'response', copy: [['Response', r => r.returns]], html: r => `<code>${esc(r.returns)}</code>` },
], async (file, text) => { const src = await text(file); return src == null ? null : Java.declaredMethods(src); },
// On screen: the file first, as in the Controller list.
['file', 'country', 'method', 'request', 'response', 'path']);

// The RequestMapping column: the class's @RequestMapping path(s), the part every method's path starts with.
// The PostMapping column: the path; of another mapping (GET, …) with its HTTP method before it.
// A handler as written, under the Command file in the Command column: @CommandHandler "orders.submit", and the other
// attributes but the validator (it has its own column); hold the mouse over it for the annotation. sameAsClass: the name is the
// class of the file found, so only the annotation is shown.
const handlerLine = (h, sameAsClass = false) => `<div class="handler-line" title="${esc(h.text)}">@${esc(h.kind || '')}Handler${sameAsClass || !h.handler ? '' : ` <code>${esc(h.handler)}</code>`}` +
  `${h.more.filter(([k]) => k !== 'validator').map(([k, v]) => `<div class="handler-more">${esc(k)}: <code>${esc(v)}</code></div>`).join('')}</div>`;
const handlerText = part => r => r.handlers.map(part).filter(Boolean).join('; ');
const requestMappingOf = r => (r.requestMapping ? r.requestMapping.paths.map(p => p || '(empty)').join(', ') : '');
const postMappingOf = r => (r.mapping ? r.mapping.paths.map(p => (r.mapping.methods.includes('POST') ? '' : `${r.mapping.methods.join(', ')} `) + (p || '(empty)')).join(', ') : '');
const controllerFileList = methodList('cf', 'api/*ApiController.java', [
  {
    copy: [['Handler', handlerText(h => h.handler)], ['Handler kind', handlerText(h => h.kind)],
      ['Other', handlerText(h => h.more.filter(([k]) => k !== 'validator').map(x => x.join(': ')).join(', '))]],
    html: null,  // on screen, in the Command column (Copy and Export keep these columns)
  },
  {
    key: 'request',
    copy: [['RequestMapping', requestMappingOf]],
    html: r => (r.requestMapping ? `<code>${esc(requestMappingOf(r))}</code>` +
      (r.requestMapping.from ? ` <span class="rf-tag" title="The @RequestMapping is written on ${esc(r.requestMapping.from)}">from ${esc(r.requestMapping.from)}</span>` : '') : noValue('No @RequestMapping on the class')),
  },
  {
    key: 'post',
    copy: [['PostMapping', postMappingOf]],
    html: r => (r.mapping ? `<code title="Whole path: ${esc(r.mapping.full.join(', '))}">${esc(postMappingOf(r))}</code>` +
      (r.mapping.from ? ` <span class="rf-tag" title="The mapping is written on ${esc(r.mapping.from)}">from ${esc(r.mapping.from)}</span>` : '') : noValue('No mapping')),
  },
  {
    key: 'command',
    copy: [['Command', r => (r.command ? r.command.files.map(plainPath).join(', ') : '')], ['Command found by', r => (r.command ? COMMAND_BY[r.command.files.length ? r.command.by : 'none'] : '')]],
    html: r => commandCell(r),
  },
  {
    key: 'validator',
    copy: [['Validator', r => (r.validator ? r.validator.name : '')], ['Validator file', r => (r.validator ? r.validator.files.map(plainPath).join(', ') : '')],
      ['Validator found by', r => (r.validator ? COMMAND_BY[r.validator.files.length ? r.validator.by : 'none'] : '')]],
    html: r => validatorCell(r),
  },
], (file, text, mapper) => mapper.controllerMethods(file),
// On screen: the file first, then where it is mapped, the method, and what its handler leads to.
['file', 'country', 'request', 'post', 'method', 'command', 'validator', 'path']);

// ---- The Command a Controller method's handler names: @CommandHandler(command = "orders.submit") ----
// The bean of that name first (@Component("orders.submit"), also @Service, @Named, …; a class without a name
// has Spring's default one, orderSubmitCommand), else the file of the class the name gives (handlerFiles: GetPaymentCommand.java,
// in the Controller's folder without api + processing/impl first). Read from the files that can be a Command: their nature
// (Command, Processor, Validator) in this repository, their name in its bases; once per scan.
const BEAN_NATURES = new Set(['Command', 'Processor', 'Validator']);
const COMMAND_BY = { component: 'by @Component', name: 'by class name', path: 'by API path', none: 'not found' };
function beanIndex(scan, conn) {
  if (scan.beans) return scan.beans;
  const own = new Set(scan.files);
  const nature = p => ((natureOfFile(scan, p) || {}).name || '');
  const files = scan.names.filter(p => /\.java$/i.test(p) && !Loc.isTestFile(p) && (own.has(p) ? BEAN_NATURES.has(nature(p)) : /(Command|Processor|Validator)[^/]*\.java$/.test(p)));
  scan.beans = (async () => {
    const out = new Map();
    const queue = files.slice(0, MAX_LIST_FILES);
    // A name written as a constant, @Component(RefundValidator.BEAN_ID), @Component(BEAN_ID) or @Component(BeanIds.REFUND), is
    // looked up by the mapper: in the class itself, or in the class the constant is in (also another file of the repository).
    const mapper = Mappings.createMapper({ files: scan.names, read: async p => { const r = await readNamed(scan, p, conn); return r.error ? null : r.content; } });
    const unresolved = name => /\$\{/.test(name);
    await Promise.all(Array.from({ length: Math.min(LIST_PARALLEL, queue.length) }, async () => {
      while (queue.length) {
        const file = queue.shift();
        const res = await readNamed(scan, file, conn);
        if (res.error) continue;
        let types = Java.componentTypes(res.content).filter(t => t.component).map(t => ({ cls: t.qualified, component: t.component }));
        if (types.some(t => unresolved(t.component.name))) {
          const rows = await mapper.componentsOf(file);
          if (rows) types = rows.filter(r => r.component).map(r => ({ cls: r.cls, component: r.component }));
        }
        for (const t of types) {
          if (unresolved(t.component.name)) continue;  // a constant that is nowhere in the repository
          if (!out.has(t.component.name)) out.set(t.component.name, []);
          out.get(t.component.name).push({ file, cls: t.cls, explicit: t.component.explicit });
        }
      }
    }));
    return out;
  })();
  return scan.beans;
}
// { files, by: 'component' | 'name' } for a handler name; files: [] when none is found. kind: 'command' or 'validator'
// (by class name, a Validator in the Controller's validator folder comes first, see Loc.handlerFiles).
function handlerTargets(beans, byName, controllerFile, name, kind = 'command') {
  const beansNamed = beans.get(name) || [];
  if (beansNamed.length) return { files: [...new Set(beansNamed.map(b => b.file))].slice(0, 30), by: 'component' };
  const cls = Java.handlerClass(name);
  return { files: cls ? Loc.handlerFiles(byName.get(`${cls}.java`) || [], controllerFile, cls, kind).slice(0, 30) : [], by: 'name' };
}
// The bean name an API path gives: /orders/submit -> orders.submit (the path without its first "/", each other "/" a ".");
// '' for a path with a variable ({id}) or a wildcard.
const beanOfPath = path => { const p = String(path || '').split('?')[0].replace(/^\/+|\/+$/g, ''); return !p || /[{}*\s]/.test(p) ? '' : p.split('/').filter(Boolean).join('.'); };
// The Command found by the method's API path (class and method joined): the class whose @Component is that bean name
// (not a Validator). { files, by: 'path', bean, path } or null.
function pathTargets(scan, beans, r) {
  for (const path of (r.mapping && r.mapping.full) || []) {
    const bean = beanOfPath(path);
    const files = bean ? [...new Set((beans.get(bean) || []).map(b => b.file))].filter(p => ((natureOfFile(scan, p) || {}).name || '') !== 'Validator') : [];
    if (files.length) return { files: files.slice(0, 30), by: 'path', bean, path };
  }
  return null;
}
async function attachCommands(scan, rows, conn) {
  if (!rows.some(r => Java.mainHandler(r.handlers) || (r.mapping && r.mapping.full.length))) return;
  const beans = await beanIndex(scan, conn);
  const byName = new Map();
  for (const p of scan.names) if (p.endsWith('.java')) { const n = p.split('/').pop(); byName.set(n, [...(byName.get(n) || []), p]); }
  for (const r of rows) {
    const main = Java.mainHandler(r.handlers);
    // Else, or without a handler: the class whose @Component is the API path as a bean name (/orders/submit -> orders.submit).
    if (!main) { const p = pathTargets(scan, beans, r); if (p) r.command = { ...p, name: p.bean }; continue; }
    r.command = { ...handlerTargets(beans, byName, r.file, main.handler), name: main.handler };
    if (!r.command.files.length) { const p = pathTargets(scan, beans, r); if (p) r.command = { ...p, name: main.handler }; }
    // The validator named by the handler (validator = "…"): looked up the same way, by @Component, else by class name.
    const validator = (main.more.find(([k]) => k === 'validator') || [])[1];
    if (validator) r.validator = { ...handlerTargets(beans, byName, r.file, validator, 'validator'), name: validator, kind: 'validator' };
  }
}
// The Validator column: the class the handler's validator names, with the name as written above it when it differs.
function validatorCell(r) {
  if (!r.validator) return noValue('The handler names no validator');
  const v = r.validator;
  const shown = v.files.length && Java.handlerClass(v.name) === v.files[0].split('/').pop().replace(/\.java$/, '') ? '' : `<code>${esc(v.name)}</code><br>`;
  return shown + fileCell(v);
}
// The Command column: the file the main handler (@CommandHandler, else @MultipartHandler) leads to, linked, with how it was found
// (the name looked for when not found), and below it each handler of the method as written.
function commandCell(r) {
  const c = r.command;
  if (!r.handlers.length) return c ? fileCell(c) : noValue('No @CommandHandler, @MultipartHandler or other @…Handler, and no class has @Component of the API path (/orders/submit: orders.submit)');
  const found = c && c.files.length ? c.files[0].split('/').pop().replace(/\.java$/i, '') : '';
  const file = !c ? '' : c.files.length ? fileCell(c) : `<code>${esc(c.name)}</code> ${fileCell(c)}`;
  return file + r.handlers.map(h => handlerLine(h, !!c && h.handler === c.name && !!found && Java.handlerClass(h.handler) === found && h.handler === found)).join('');
}
// The file(s) a handler name leads to (Command or Validator), linked, with how they were found.
function fileCell(c) {
  if (!c.files.length) {
    const cls = Java.handlerClass(c.name);
    return `<span class="none" title="No class has @Component(&quot;${esc(c.name)}&quot;)${cls ? `, and no file is named ${esc(cls)}.java` : ''}${c.kind === 'validator' ? '' : ', nor @Component of the API path'}">not found</span>`;
  }
  const tag = `<span class="rf-tag" title="${c.by === 'path' ? `The class with @Component(&quot;${esc(c.bean)}&quot;): the API path ${esc(c.path)} with each / as a dot${c.name !== c.bean ? ` (the handler's ${esc(c.name)} is no @Component and no file)` : ''}` : c.by === 'component' ? `The class with @Component(&quot;${esc(c.name)}&quot;)` : `No class has @Component(&quot;${esc(c.name)}&quot;): the file named ${esc(Java.handlerClass(c.name))}.java`}">${COMMAND_BY[c.by]}</span>`;
  return c.files.slice(0, 5).map(f => `<a href="${esc(browseUrlOf(repoScan, f))}" target="_blank" rel="noopener" title="${esc(plainPath(f))}">${esc(f.split('/').pop())}</a>${folderTag(plainPath(f)) ? ' ' + folderTag(plainPath(f)) : ''}`).join('<br>') +
    (c.files.length > 5 ? `<br><small>and ${c.files.length - 5} more</small>` : '') + ` ${tag}`;
}

// ---- The saved lists: each list remembered in this browser per Bitbucket URL and repository, under
// enterprisezline.<prefix>Index:<url>|<project>/<repo>, so the Enterprise Trace tab can use it without scanning again ----

const indexKey = (prefix, baseUrl, project, repo) => `${prefix}Index:${baseUrl.trim().replace(/\/+$/, '').toLowerCase()}|${project}/${repo}`;
// The Endpoint File, Routes, Beans and Processor lists are gone: their saved copies (epIndex, rmIndex, bmIndex, pmIndex) are removed.
try {
  const old = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^enterprisezline\.(ep|rm|bm|pm)Index:/.test(k)) old.push(k); }
  for (const k of old) localStorage.removeItem(k);
} catch { /* storage unavailable */ }

// The API File and Controller lists, saved the same way (afIndex, cfIndex), with the files of the bases but
// without overridden ones: Pull uses them to fill the APIController box. Files are named as in shared/family.js.
const methodIndexKey = indexKey;
function saveMethodIndex(prefix, scan, rows) {
  // The Controller's handlers, with the files of the class of the one that names the Command (commandFiles; which one depends on the
  // country traced, see commandOf).
  const files = new Map();
  const fileOf = (file, cls) => {
    const key = `${file} ${cls}`;
    if (!files.has(key)) files.set(key, Loc.handlerFiles(byName.get(`${cls}.java`) || [], file, cls).slice(0, 30));
    return { commandFiles: files.get(key) };
  };
  const byName = new Map();
  for (const p of prefix === 'cf' ? scan.names : []) if (p.endsWith('.java')) { const n = p.split('/').pop(); byName.set(n, [...(byName.get(n) || []), p]); }
  const handlersOf = r => {
    const main = Java.mainHandler(r.handlers);
    // Without a handler, a Command found by the API path is kept as one (byPath), so Enterprise Trace can follow it.
    if (!main) return r.command && r.command.by === 'path' ? { handler: { kind: 'Command', handler: r.command.bean, validator: null, byPath: true }, commandFiles: r.command.files, commandBy: 'path', commandBean: r.command.bean } : { handler: null };
    const validator = (main.more.find(([k]) => k === 'validator') || [])[1];
    return { handler: { kind: main.kind, handler: main.handler, validator }, ...(r.command && (r.command.by === 'component' || r.command.by === 'path') ? { commandFiles: r.command.files, commandBy: r.command.by, ...(r.command.by === 'path' ? { commandBean: r.command.bean } : {}) } : fileOf(r.file, Java.handlerClass(main.handler))),
      // The Validator's files, in the order of Loc.handlerFiles (its validator folder first); which one depends on the country (validatorOf).
      ...(r.validator ? { validatorFiles: r.validator.files, validatorBy: r.validator.by } : {}) };
  };
  // The Controller's paths (class and method joined, e.g. /orders/submit) and HTTP methods: Enterprise Trace finds a method by
  // its API path with them. paths: [] for a method without a mapping.
  const pathsOf = r => ({ paths: r.mapping ? r.mapping.full : [], http: r.mapping ? r.mapping.methods : [] });
  // branch: the Branch it was scanned on ('' for the default one): Enterprise Trace says so when its box has another.
  const data = { project: scan.project, repo: scan.repo, scanned: scan.folder, branch: scan.branch || '', at: Date.now(), version: 2,
    rows: rows.filter(r => !r.overridden).map(r => ({ type: r.type, name: r.name, line: r.line, file: r.file, supers: r.supers, ...(prefix === 'cf' ? { ...handlersOf(r), ...pathsOf(r) } : {}) })) };
  return saveIndex(methodIndexKey(prefix, scan.cfg.baseUrl, scan.project, scan.repo), data);
}
// The rows of one of these lists for a family: those of its repositories, else of every other one; each with
// where its file is ({ project, repo, file, level }). null when there is no such list at all.
function methodRows(prefix, family) {
  const indexes = savedIndexes('enterprisezline.' + methodIndexKey(prefix, $('conn-url').value, '', '').slice(0, -1));
  if (!indexes.length) return null;
  const rows = indexes.flatMap(ix => ix.rows.map(x => { const w = Family.locate(x.file, ix); return { ...x, file: w.path, project: w.project, repo: w.repo, level: levelIn(family, w), ix, listed: x.file }; }));
  return { mine: rows.filter(x => x.level < family.length), others: rows.filter(x => x.level >= family.length) };
}

// The Processing list (Endpoints › Processing), saved the same way (prIndex): Enterprise Trace › Processing finds the class whose
// @Component is the API path as a bean name in it.
function saveProcessingIndex(scan, rows) {
  const data = { project: scan.project, repo: scan.repo, scanned: scan.folder, branch: scan.branch || '', at: Date.now(),
    rows: rows.map(r => ({ name: r.name, fqcn: r.fqcn, component: r.component, file: r.file, line: r.line })) };
  return saveIndex(indexKey('pr', scan.cfg.baseUrl, scan.project, scan.repo), data);
}

// The Util list, saved the same way (Util index).
// name is null for a class without @Component; all: false/missing = saved before those were kept.
const componentIndexKey = indexKey;
function saveComponentIndex(prefix, scan, rows) {
  const data = { project: scan.project, repo: scan.repo, scanned: scan.folder, at: Date.now(),
    all: true,
    rows: rows.filter(r => r.cls).map(r => ({ name: r.component ? r.component.name : null, explicit: !!r.component && r.component.explicit, annotation: r.component ? r.component.annotation : null, cls: r.pkg ? `${r.pkg}.${r.cls}` : r.cls, file: r.file, line: r.line, kind: r.kind, processor: r.processor })) };
  return saveIndex(componentIndexKey(prefix, scan.cfg.baseUrl, scan.project, scan.repo), data);
}

// The Util list of each repository. Each row has list: 'Util'. all: the list is there, of this version.
const listIndexes = (prefix, baseUrl) => savedIndexes('enterprisezline.' + componentIndexKey(prefix, baseUrl, '', '').slice(0, -1));
const pageIndexes = new Map();  // key -> the index, of the lists made since the page was loaded
function saveIndex(key, data) {
  pageIndexes.set('enterprisezline.' + key, data);
  if (store.set(key, JSON.stringify(data))) return true;
  store.remove(key);  // an older one would be wrong
  return false;
}
function savedIndexes(prefix) {
  const out = [...pageIndexes.entries()].filter(([k]) => k.startsWith(prefix)).map(([, x]) => x);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(prefix) || pageIndexes.has(k)) continue;
      try { out.push(JSON.parse(localStorage.getItem(k))); } catch { /* skip a damaged entry */ }
    }
  } catch { /* storage unavailable */ }
  return out.filter(x => x && Array.isArray(x.rows));
}

// ---- Files filled in by the tool (not typed), so they can be looked up again for another API ----

// Remembered as { api, files }: the API method they were found for, and each file as "box|file|URL". A file
// whose URL is no longer the same was changed by the user: it counts as typed.
const fileMark = (box, f) => [box.key, f.key, f.url.value.trim()].join('|');

// Call after the box is refreshed: these files of it are the tool's.
function rememberFilled(box, rows) {
  const last = store.json('filled') || { files: [] };
  const mine = box.files.map(f => fileMark(box, f));
  const files = [...last.files.filter(m => !m.startsWith(box.key + '|') || mine.includes(m)), ...rows.filter(f => f.name.value.trim()).map(f => fileMark(box, f))];
  store.set('filled', JSON.stringify({ api: $('api').value.trim(), files: [...new Set(files)] }));
}

// Rebuilds a box after some of its files changed; a URL pasted or edited in another row stays.
function refreshBox(box, changed) {
  const keep = box.files.filter(f => !changed.includes(f)).map(f => [f, f.url.value]);
  box.refresh();
  for (const [f, url] of keep) f.url.value = url;
}

// With another API method: takes out the files the tool filled in for the one before. Without one, they stay
// (every method of those files is listed).
function clearFilled() {
  const last = store.json('filled');
  const api = $('api').value.trim();
  if (!last || last.api === api || !api) return;
  for (const box of parts) {
    const old = box.files.filter(f => f.name.value.trim() && last.files.includes(fileMark(box, f)));
    for (const f of old) {
      if (f.row && f.row.querySelector('.file-remove')) box.removeFile(f, true);
      else f.name.value = '';
    }
    if (old.length) refreshBox(box, old);
  }
  store.remove('filled');
}

// ---- Repository › Util: the components and classes of the Java files under folders of some names ----

// prefix: of the element ids and the saved index; folders: the default names; oldFolders: an earlier
// default, which moves to the new one. Returns { rows, map } (map: reads the files and draws the list).
function componentList(prefix, folders, oldFolders = '') {
  const self = { rows: [], map, draw };
  function draw() {
    if (!repoScan || !self.rows.length) return;
    const scan = repoScan;
    const cloud = Loc.isCloud(scan.cfg);
    const at = (r, line) => `${esc(r.browse)}${line ? (cloud ? '#lines-' : '#') + line : ''}`;
    $(prefix + '-table').querySelector('tbody').innerHTML = self.rows.map(r => `
      <tr${r.overridden ? ' class="overridden"' : ''}>
        <td>${r.component ? `<code>${esc(r.component.name)}</code>${r.component.explicit ? '' : ' <small>(default)</small>'}${r.component.annotation !== 'Component' ? ` <small>@${esc(r.component.annotation)}</small>` : ''}${r.dup ? ' <span class="pill dup" title="Another class has the same component name">duplicate</span>' : ''}` : '<span class="none" title="No @Component, @Service, @Named or similar on this class">N/A</span>'}</td>
        <td>${folderTag(plainPath(r.file)) || regionalTag('No country in the file path')}</td>
        <td>${r.fqcn ? `<code>${esc(r.fqcn)}</code>${r.kind !== 'class' ? ` <small>${esc(r.kind)}</small>` : ''}${r.processor ? ' <span class="rf-tag" title="Implements Camel Processor">Processor</span>' : ''}` : '<span class="none">—</span>'}${levelTag(scan, r)}</td>
        <td><a href="${at(r, r.line)}" target="_blank" rel="noopener" title="${esc(plainPath(r.file))}">${esc(r.file.split('/').pop())}</a></td>
        <td><code class="file-path">${esc(plainPath(r.file).split('/').slice(0, -1).join('/')) || '/'}</code></td>
      </tr>`).join('');
  }
  let current = 0;
  const key = prefix + 'Folder';
  $(prefix + '-folder').value = !store.get(key) || store.get(key) === oldFolders ? folders : store.get(key);
  $(prefix + '-folder').addEventListener('input', () => store.set(key, $(prefix + '-folder').value.trim()));
  $(prefix + '-folder').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); map(); } });
  mapButton(prefix, () => map());

  async function map() {
    if (!repoScan) return;
    const scan = repoScan;
    const run = ++current;
    const folder = $(prefix + '-folder').value.trim() || folders;
    // The folders and every folder under them; test files only when the scan is of a test folder.
    const everything = listMembers(scan, prefix, Loc.filesInFolders(scan.files, folderNames(folder), '.java'), '.java').files;
    const all = Loc.isTestFile(scan.folder + '/') ? everything : everything.filter(p => !Loc.isTestFile(p));
    const tests = everything.length - all.length;
    const list = all.slice(0, MAX_LIST_FILES);
    $(prefix + '-copy').hidden = true;
    $(prefix + '-table').hidden = true;
    $(prefix + '-state').textContent = 'reading…';
    $(prefix + '-state').className = 'state';
    self.rows = [];
    const note = (text, bad = false) => { $(prefix + '-note').textContent = text; $(prefix + '-note').className = 'note' + (bad ? ' error' : ''); $(prefix + '-note').hidden = !text; };
    if (!list.length && !scan.parents.length) {
      $(prefix + '-state').textContent = '';
      note(`No .java file is under a folder named ${quoteNames(folder)} here${tests ? ` (except ${tests} under src/test)` : ''}. Change the folder name (several: separate with commas) and click ${$(prefix + '-go').textContent}.`);
      saveComponentIndex(prefix, scan, []);
      return;
    }
    note('');
    const conn = connection();
    const failed = [];
    let filesRead = 0;
    // The mapper also reads files these refer to: constants with names, and parent classes.
    const mapper = Mappings.createMapper({
      files: scan.names,
      read: async file => {
        if (run !== current) return null;
        const res = await readNamed(scan, file, conn);
        if (res.error) failed.push(`${file.split('/').pop()}: ${res.error}`);
        return res.error ? null : res.content;
      },
    });
    const stopped = await readList(prefix, list, () => run === current, failed, async file => {
      const found = await mapper.componentsOf(file);
      if (run !== current || !found) return;
      filesRead++;
      const browse = browseUrlOf(scan, file);
      for (const c of found) self.rows.push({ ...c, level: 0, browse });
    });
    if (run !== current) return;
    const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    // As in Bean: by Component (like Bean Id); then Processors without one; other classes last.
    const inOrder = (a, b) => (!a.component - !b.component) || byText(a.component ? a.component.name : '', b.component ? b.component.name : '') || (!a.processor - !b.processor) || a.level - b.level || byText(a.file, b.file);
    self.rows.sort(inOrder);
    // The same component name on two classes: Spring would refuse to start. Those of different countries are not loaded together.
    const nameKey = r => `${(Country.ofFolder(plainPath(r.file), countryCodes()) || {}).code || ''} ${r.component.name}`;
    const count = new Map();
    for (const r of self.rows) if (r.component) count.set(nameKey(r), (count.get(nameKey(r)) || 0) + 1);
    for (const r of self.rows) {
      r.dup = !!r.component && count.get(nameKey(r)) > 1;
      r.fqcn = r.cls ? (r.pkg ? `${r.pkg}.${r.cls}` : r.cls) : '';
    }
    // The bases' classes, from their saved lists. A class or component name that is also here is overridden.
    const own = self.rows;
    const saved = saveComponentIndex(prefix, scan, own);
    const baseIndexes = listIndexes(prefix, scan.cfg.baseUrl);
    self.rows = Family.markOverrides([...own, ...baseRows(scan, baseIndexes, r => ({
      component: r.name ? { name: r.name, explicit: r.explicit, annotation: r.annotation || 'Component' } : null,
      pkg: '', cls: r.cls, fqcn: r.cls, kind: r.kind || 'class', processor: !!r.processor, line: r.line,
    }))], r => [r.component && `name ${nameKey(r)}`, r.fqcn && `class ${r.fqcn}`].filter(Boolean)).sort(inOrder);
    draw();
    $(prefix + '-table').hidden = !self.rows.length;
    $(prefix + '-copy').hidden = !self.rows.length;
    const components = own.filter(r => r.component).length;
    const processors = own.filter(r => r.processor).length;
    $(prefix + '-state').textContent = `${filesRead} file${filesRead === 1 ? '' : 's'}, ${components} component${components === 1 ? '' : 's'}, ${processors} Processor${processors === 1 ? '' : 's'}${baseCount(scan, self.rows)}`;
    $(prefix + '-state').className = 'state' + (self.rows.length ? ' ok' : '');
    const unknown = own.filter(r => r.component && r.component.name.includes('${')).length;
    const dups = new Set(self.rows.filter(r => r.dup).map(r => r.component.name)).size;
    note([
      baseMissing(scan, baseIndexes),
      listNote.unsaved(saved),
      listNote.incomplete(all, list, stopped),
      dups ? `${dups} component name${dups === 1 ? ' is' : 's are'} used by more than one class (marked).` : '',
      unknown ? `${unknown} component name${unknown === 1 ? ' is' : 's are'} in a constant that is not in the scanned files.` : '',
      tests ? `${tests} test file${tests === 1 ? '' : 's'} (src/test) left out.` : '',
      listNote.failed(failed),
    ].filter(Boolean).join(' '), failed.length > 0);
  }

  self.table = () => [['Component', 'Default name', 'Annotation', 'Country', 'Class', 'Camel Processor', 'Java file', 'File path', 'Repository'],
      ...self.rows.map(r => [r.component ? r.component.name : 'N/A', r.component && !r.component.explicit ? 'yes' : '', r.component ? r.component.annotation : '', (Country.ofFolder(plainPath(r.file), countryCodes()) || {}).code || (countryCodes().size ? 'Regional' : ''), r.fqcn, r.processor ? 'yes' : '', r.file.split('/').pop(), plainPath(r.file).split('/').slice(0, -1).join('/'), levelText(repoScan, r)])];
  $(prefix + '-copy').addEventListener('click', async () => {
    const text = tsv(self.table());
    try {
      await navigator.clipboard.writeText(text);
      setRepoStatus(`${self.rows.length} classes copied (tab-separated, pastes into Excel).`);
    } catch {
      setRepoStatus('Clipboard not available in this browser.', true);
    }
  });

  return self;
}
const utilList = componentList('um', 'util, utils');

// Under Util: the folders with …Processor.java and …Util(s).java, …Utility.java or …Utilities.java files that are not in the list, known
// from the file names alone. A click adds the folder to Util and reads it.
const MAX_SUGGESTED = 10;
function suggestFolders() {
  const entries = folderNames($('um-folder').value);
  const found = repoScan ? Loc.helperFolders(repoScan.files, entries) : [];
  const total = found.reduce((n, x) => n + x.count, 0);
  const kinds = [...new Set(found.flatMap(x => x.kinds))].sort();
  const named = kinds.map(k => k.replace('*', '…')).join(' or ');
  $('um-more').hidden = !found.length;
  $('um-more').innerHTML = !found.length ? '' : `${total} more file${total === 1 ? '' : 's'} named ${named} in other folders. Add: ` +
    found.slice(0, MAX_SUGGESTED).map(x => `<button type="button" data-folder="${esc(x.entry)}" title="Adds ${esc(x.entry)}">+ ${esc(x.name)} (${x.count})</button>`).join('') +
    (found.length > 1 ? `<button type="button" data-folder="${kinds.join(', ')}" title="Every file named ${named}, in any folder">+ all${found.length > MAX_SUGGESTED ? ` (${found.length} folders)` : ''}</button>` : '');
}
$('um-more').addEventListener('click', e => {
  const b = e.target.closest('[data-folder]');
  if (!b) return;
  $('um-folder').value = [...folderNames($('um-folder').value), b.dataset.folder].join(', ');
  store.set('umFolder', $('um-folder').value);
  suggestFolders();
  utilList.map();
});
$('um-folder').addEventListener('input', suggestFolders);

// The sub-sub-tabs inside a sub-tab's card: the chosen one is remembered in this browser (key).
function innerTabs(rowId, cardId, key, first) {
  const tabs = [...$(rowId).querySelectorAll('[data-bmsub]')];
  const names = tabs.map(b => b.dataset.bmsub);
  const show = (name, focus = false) => {
    if (!names.includes(name)) name = first;
    for (const b of tabs) {
      const on = b.dataset.bmsub === name;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    }
    for (const p of $(cardId).querySelectorAll('.bm-sub')) p.hidden = p.dataset.bmsub !== name;
    store.set(key, name);
  };
  $(rowId).addEventListener('click', e => {
    const b = e.target.closest('[data-bmsub]');
    if (b) show(b.dataset.bmsub);
  });
  $(rowId).addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const now = tabs.findIndex(b => b.getAttribute('aria-selected') === 'true');
    show(names[(now + (e.key === 'ArrowRight' ? 1 : names.length - 1)) % names.length], true);
  });
  show(store.get(key) || first);
}

// ---- Repository › Results › Endpoints and Components: one list per usual Enterprise folder, with what its classes are and do ----
// Each list (a "layer") has its own folder box (a folder name anywhere in the path; data/mapper: mapper inside data), and
// reads the scan's own files with shared/layers.js. group: the sub-tab it is under. Endpoints also has API File and
// Controller (methodList above), Components also has Util (componentList above), last.
const Layers = window.EnterpriseZLayers;
const STEREOTYPE = /^(Service|Component|Repository|Mapper|Controller|RestController|Configuration|Entity|Table|Embeddable|MappedSuperclass|Document|FeignClient|ConfigurationProperties|Data|Value|Builder|Getter|Setter|NoArgsConstructor|AllArgsConstructor|RequiredArgsConstructor|Transactional|Slf4j|Named|Singleton|ApplicationScoped|Stateless)$/;
const oneLine = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const fqcnOf = info => (info.pkg ? `${info.pkg}.${info.name}` : info.name);
const sig = m => `${m.name}(${m.params.map(p => Layers.simpleType(p.type)).join(', ')})`;
// What a class is: its kind (when not a class), its usual annotations, extends and implements.
function typeOf(info) {
  const ann = info.annotations.filter(a => STEREOTYPE.test(a.name)).map(a => `@${a.name}${/^(Table|FeignClient|ConfigurationProperties)$/.test(a.name) && a.args ? `(${a.args})` : ''}`);
  return [info.kind !== 'class' ? info.kind : '', ...ann, info.extends.length ? `extends ${info.extends.join(', ')}` : '', info.implements.length ? `implements ${info.implements.join(', ')}` : ''].filter(Boolean).join(' ');
}
// The methods others call: the public ones (all of an interface), else all.
const methodsOf = info => {
  const pub = info.methods.filter(m => m.visibility === 'public' || info.kind === 'interface');
  return pub.length ? pub : info.methods;
};
const MAX_SHOWN = 8;
// A list in a cell: the first few, the rest behind "+N more" (all of them in its tooltip).
function cellList(items, show = x => `<code>${esc(x)}</code>`, text = x => x) {
  if (!items.length) return '<span class="none">—</span>';
  const more = items.length - MAX_SHOWN;
  return items.slice(0, MAX_SHOWN).map(show).join(', ') + (more > 0 ? ` <small title="${esc(items.map(text).join(', '))}">+${more} more</small>` : '');
}
const lineLink = (r, line, label) => `<a href="${esc(r.browse)}${line ? (Loc.isCloud(repoScan.cfg) ? '#lines-' : '#') + line : ''}" target="_blank" rel="noopener" title="${esc(plainPath(r.file))}${line ? ` line ${line}` : ''}">${esc(label)}</a>`;
const classCell = r => `<code title="${esc(r.fqcn)}">${esc(r.name)}</code>`;
const fileCells = (r, line) => `<td>${lineLink(r, line, r.file.split('/').pop())}</td><td><code class="file-path">${esc(plainPath(r.file).split('/').slice(0, -1).join('/')) || '/'}</code></td>`;
const fileCols = r => [r.file.split('/').pop(), plainPath(r.file).split('/').slice(0, -1).join('/')];
// The bean name of the class a list row is for (@Component("…"), @Service, @Named, …): { name, explicit } or null.
const componentOfClass = (info, text) => { const t = Java.componentTypes(text).find(x => x.qualified === info.name); return t && t.component ? { name: t.component.name, explicit: t.component.explicit } : null; };
// The usual row of a class: name, type, and what read() adds. kind, impl and ext (simple names), inject (Layers' injects, each
// given its bean below) and primary (@Primary) are for the Uses column.
const classRow = (info, extra = {}) => ({ name: info.name, fqcn: fqcnOf(info), type: typeOf(info), line: info.line, kind: info.kind,
  impl: info.implements.map(Layers.simpleType), ext: info.extends.map(Layers.simpleType), inject: info.injects || [],
  primary: info.annotations.some(a => a.name === 'Primary'), ...extra });
// The bean name of a class as written: @Service(OrderService.BEAN_ID + "V1.1") -> OrderService.BEAN_ID + "V1.1"; '' for none.
const beanExprOf = info => {
  const a = info.annotations.find(x => /^(Service|Component|Named|Repository)$/.test(x.name));
  if (!a || !a.args) return '';
  const m = a.args.match(/^\s*value\s*=\s*([\s\S]+)$/);
  return (m ? m[1] : a.args).trim();
};
// One mapper (shared/mappings.js) per scan, for what needs other files: constants, parent types.
function mapperOf(scan, conn) {
  if (!scan.mapper) scan.mapper = Mappings.createMapper({ files: scan.names, read: async p => { const r = await readNamed(scan, p, conn); return r.error ? null : r.content; } });
  return scan.mapper;
}
const hasUnknown = name => /\$\{/.test(String(name || ''));
const lineHash = line => (line ? (Loc.isCloud(repoScan.cfg) ? '#lines-' : '#') + line : '');

// ---- Service list: each interface with the classes that implement it under it ----
// A class is under the nearest interface among its parent types (OrderServiceV11Impl extends OrderServiceImpl implements
// OrderService: under OrderService), one of this list first; an interface in another folder (or a base) is read and added,
// tagged "other folder". The bean names are read with the interface's constants (@Service(OrderService.BEAN_ID + "V1.1")),
// the classes under an interface by bean name, numbers as numbers (orderService, orderServiceV1.1, orderServiceV1.2, orderServiceV2;
// also when a version has its own constant: BEAN_ID_V1 = "x_V1" comes before BEAN_ID + "_V2"). Also: what a class inherits from its parent classes,
// a bean name two classes have ("same name"), a bean-name constant no class uses ("no class").
async function groupServices(rows, scan, conn) {
  const mapper = mapperOf(scan, conn);
  const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const facts = new Map();
  const queue = [...new Set(rows.map(r => r.file))];
  await Promise.all(Array.from({ length: Math.min(LIST_PARALLEL, queue.length) }, async () => {
    while (queue.length) { const f = queue.shift(); facts.set(f, await mapper.serviceOf(f).catch(() => null)); }
  }));
  const readInfo = async path => { const res = await readNamed(scan, path, conn); return res.error ? null : Layers.javaClass(res.content); };
  const inList = new Map(rows.map(r => [r.file, r]));
  const headers = new Map();
  for (const r of rows) {
    const f = facts.get(r.file);
    if (!f) continue;
    if (f.component && (!r.component || hasUnknown(r.component.name))) r.component = { name: f.component.name, explicit: f.component.explicit };
    r.parents = f.parents;
    if (r.kind === 'interface') { r.constants = f.constants; headers.set(r.file, r); }
  }
  const headerOf = new Map();
  for (const r of rows) {
    if (r.kind === 'interface' || !r.parents) continue;
    const ifaces = r.parents.filter(p => p.kind === 'interface');
    const p = ifaces.find(x => inList.has(x.path)) || ifaces.find(x => /Service$/.test(x.cls)) || ifaces[0];
    if (!p) continue;
    let h = headers.get(p.path);
    if (!h) {
      const info = await readInfo(p.path);
      if (!info) continue;
      const f = await mapper.serviceOf(p.path).catch(() => null);
      h = { ...classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses }), file: p.path, browse: browseUrlOf(scan, p.path), elsewhere: true,
        constants: f ? f.constants : [], parents: f ? f.parents : [] };
      headers.set(p.path, h);
    }
    (h.members = h.members || []).push(r);
    r.under = h.name;
    headerOf.set(r, h);
  }
  // What a class inherits: the methods of its parent classes it doesn't have itself, nearest first.
  const sigsOf = new Map(rows.map(r => [r.file, r.methods]));
  for (const r of rows) {
    if (r.kind === 'interface' || !r.parents) continue;
    const own = new Set(r.methods);
    r.inherits = [];
    for (const p of r.parents.filter(x => x.kind === 'class')) {
      if (!sigsOf.has(p.path)) { const info = await readInfo(p.path); sigsOf.set(p.path, info ? methodsOf(info).map(sig) : []); }
      const got = sigsOf.get(p.path).filter(s => !own.has(s));
      got.forEach(s => own.add(s));
      if (got.length) r.inherits.push({ from: p.cls, sigs: got });
    }
  }
  // The constant a class's bean name starts from (its index in the interface).
  const constantAt = (h, r) => {
    const i = (h.constants || []).findIndex(c => r.beanExpr && new RegExp(`(^|[^\\w$])${c.name}(?![\\w$])`).test(r.beanExpr));
    return i < 0 ? (h.constants || []).findIndex(c => r.component && c.value === r.component.name) : i;
  };
  const beanOf = r => (r.component ? r.component.name : '');
  for (const h of headers.values()) {
    const members = h.members || [];
    members.sort((a, b) => byText(beanOf(a), beanOf(b)) || byText(a.name, b.name));
    h.beanConstants = (h.constants || []).filter(c => /BEAN/i.test(c.name) || members.some(m => beanOf(m) === c.value))
      .map(c => ({ ...c, used: members.some(m => beanOf(m) === c.value || constantAt(h, m) === h.constants.indexOf(c)) }));
  }
  // A bean name two classes have.
  const named = new Map();
  for (const r of rows) if (r.kind !== 'interface' && r.component && !hasUnknown(r.component.name)) named.set(r.component.name, [...(named.get(r.component.name) || []), r]);
  for (const list of named.values()) if (list.length > 1) for (const r of list) r.clash = list.filter(x => x !== r).map(x => plainPath(x.file));
  // The order: an interface and the classes under it where the interface is (or its first class, for one in another folder).
  const out = [];
  const done = new Set();
  const emit = h => { if (done.has(h)) return; done.add(h); out.push(h); for (const m of h.members || []) if (!done.has(m)) { done.add(m); out.push(m); } };
  for (const r of rows) {
    if (done.has(r)) continue;
    if (headerOf.has(r)) emit(headerOf.get(r));
    else if (r.members) emit(r);
    else { done.add(r); out.push(r); }
  }
  return out;
}
const serviceClassCell = r => (r.under ? `<span class="sv-member"><span class="sv-branch" aria-hidden="true">└</span> ${classCell(r)}</span>` : classCell(r)) +
  (r.elsewhere ? ' <span class="rf-tag" title="Not in this list\'s folders: read for the classes that implement it">other folder</span>' : '');
const beanConstantsOf = r => r.beanConstants || (r.constants || []).filter(c => /BEAN/i.test(c.name));
const CLASH_NOTE = 'Spring fails at start-up when both are in one build, unless profiles (or country folders) keep them apart.';
function beanCell(r) {
  if (r.kind === 'interface') {
    const list = beanConstantsOf(r);
    if (!list.length) return noValue('No bean-name constant in this interface (a String constant named …BEAN…)');
    return list.map(c => `<div><code>${esc(c.name)}</code> = <code>${esc(c.value)}</code>${c.used === false ? ' <span class="rf-tag warn" title="No class of this list is given this bean name">no class</span>' : ''}</div>`).join('');
  }
  if (!r.component) return noValue('No @Service, @Component or @Named');
  const literal = r.beanExpr === JSON.stringify(r.component.name);
  return `<code>${esc(r.component.name)}</code>${r.component.explicit ? '' : ' <small>(default)</small>'}` +
    (hasUnknown(r.component.name) ? ' <span class="rf-tag warn" title="A constant in it is not in this repository (nor its bases)">constant not found</span>' : '') +
    (r.primary ? ' <span class="rf-tag">@Primary</span>' : '') +
    (r.clash ? ` <span class="rf-tag warn" title="${esc(`Also the bean name of ${r.clash.join(', ')}. ${CLASH_NOTE}`)}">same name</span>` : '') +
    (r.beanExpr && !literal ? `<div><small><code>${esc(r.beanExpr)}</code></small></div>` : '');
}
function beanText(r) {
  if (r.kind === 'interface') return beanConstantsOf(r).map(c => `${c.name} = ${c.value}${c.used === false ? ' (no class)' : ''}`).join('; ');
  if (!r.component) return '';
  return r.component.name + (r.component.explicit ? '' : ' (default)') + (r.beanExpr && r.beanExpr !== JSON.stringify(r.component.name) ? ` (${r.beanExpr})` : '') +
    (r.primary ? ' @Primary' : '') + (r.clash ? ` (same name as ${r.clash.join(', ')})` : '');
}
function inheritsNote(r) {
  if (!r.inherits || !r.inherits.length) return '';
  return `<div><small>${r.inherits.map(h => `inherits ${h.sigs.length <= 3 ? h.sigs.map(s => `<code>${esc(s)}</code>`).join(', ') : `<span title="${esc(h.sigs.join(', '))}">${h.sigs.length} methods</span>`} from <code>${esc(h.from)}</code>`).join('; ')}</small></div>`;
}

// ---- Uses: the beans a class is given (Layers' injects), each a link to its file, with the list it is in, and the class Spring
// gives (→): the one whose bean name the @Qualifier (or @Resource name, @Named) gives, constants read; else the @Primary one; else the
// one whose bean name is the field's (or parameter's) name; else the only one. The classes of an interface: those under it in
// the Service list, else the classes of the lists that implement or extend it. Only the lists made so far are looked in; a
// type in none of them, by its file name in the repository (when it has one such file). ----
let usesVersion = 0;
let usesIdx = null;
function usesIndex() {
  if (usesIdx && usesIdx.version === usesVersion && usesIdx.scan === repoScan) return usesIdx;
  const byName = new Map(), impls = new Map(), files = new Map();
  for (const l of layerLists) for (const r of l.rows) {
    if (!r.file || !r.name || !r.kind) continue;
    if (!byName.has(r.name) || (r.members && !byName.get(r.name).row.members)) byName.set(r.name, { row: r, list: l.def.label });
    if (r.kind !== 'interface') for (const t of [...(r.impl || []), ...(r.ext || [])]) impls.set(t, [...(impls.get(t) || []), r]);
  }
  for (const p of (repoScan && repoScan.names) || []) {
    if (!/\.java$/i.test(p)) continue;
    const n = p.split('/').pop().slice(0, -5);
    files.set(n, [...(files.get(n) || []), p]);
  }
  return (usesIdx = { version: usesVersion, scan: repoScan, byName, impls, files });
}
const springName = r => (r.component ? r.component.name : r.name[0].toLowerCase() + r.name.slice(1));
function usesOf(r) {
  const out = [];
  const seen = new Set();
  const list = r.inject && r.inject.length ? r.inject : (r.uses || []).map(type => ({ type }));
  for (const x of list) {
    const key = `${x.type}|${x.bean || x.qualifier || ''}|${x.many ? 1 : 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...x, ...beanTarget(x) });
  }
  return out;
}
function beanTarget(x) {
  if (!repoScan) return {};
  const idx = usesIndex();
  const hit = idx.byName.get(x.type);
  const paths = idx.files.get(x.type) || [];
  const at = hit ? { file: hit.row.file, line: hit.row.line, list: hit.list } : paths.length === 1 ? { file: paths[0], line: 0, list: '' } : null;
  const members = hit && hit.row.members ? hit.row.members : (idx.impls.get(x.type) || []);
  if (x.many) return { at, all: members.length };
  if (!members.length) return { at };
  if (x.qualifier) {
    if (hasUnknown(x.bean)) return { at, short: 'constant not found', note: `A constant in @Qualifier(${x.qualifier}) is not in this repository (nor its bases)` };
    const to = members.find(m => springName(m) === x.bean);
    return to ? { at, to } : { at, short: 'no such bean', note: `No class of the lists made so far is given the bean name ${x.bean}` };
  }
  if (members.length === 1) return { at, to: members[0] };
  const to = members.find(m => m.primary) || members.find(m => springName(m) === x.name);
  return to ? { at, to } : { at, short: `${members.length} classes`, note: `${members.map(m => m.name).join(', ')} all fit: Spring needs a @Qualifier or @Primary (or only one of them in the build)` };
}
function usesCell(r) {
  const list = usesOf(r);
  if (!list.length) return '<span class="none">—</span>';
  const link = (file, line, inner) => `<a href="${esc(browseUrlOf(repoScan, file))}${lineHash(line)}" target="_blank" rel="noopener" title="${esc(plainPath(file))}">${inner}</a>`;
  const one = u => `<div class="use">${u.at ? link(u.at.file, u.at.line, `<code>${esc(u.type)}</code>`) : `<code>${esc(u.type)}</code>`}` +
    (u.at && u.at.list ? ` <span class="rf-tag" title="In the ${esc(u.at.list)} list">${esc(u.at.list)}</span>` : '') +
    (u.qualifier ? ` <small title="${esc(`${u.via === 'field' ? 'Field' : u.via === 'setter' ? 'Setter' : 'Constructor'} ${u.name}: @Qualifier(${u.qualifier})`)}">@${esc(u.bean && !hasUnknown(u.bean) ? u.bean : u.qualifier)}</small>` : '') +
    (u.to ? ` → ${link(u.to.file, u.to.line, `<code>${esc(u.to.name)}</code>`)}` : '') +
    (u.many ? ` <small title="Every bean of this type (a List, Set, Map or array)">all${u.all ? ` ${u.all}` : ''}</small>` : '') +
    (u.short ? ` <span class="rf-tag warn" title="${esc(u.note)}">${esc(u.short)}</span>` : '') + '</div>';
  const more = list.length - MAX_SHOWN;
  return list.slice(0, MAX_SHOWN).map(one).join('') + (more > 0 ? `<small title="${esc(list.map(u => u.type).join(', '))}">+${more} more</small>` : '');
}
const usesText = r => usesOf(r).map(u => u.type + (u.qualifier ? ` @${u.bean && !hasUnknown(u.bean) ? u.bean : u.qualifier}` : '') +
  (u.to ? ` -> ${u.to.name}` : '') + (u.many ? ' (all)' : '') + (u.short ? ` (${u.short})` : '')).join(', ');
// The bean of each @Qualifier: its text, constants read (also from other files).
async function resolveQualifiers(rows, scan, conn) {
  const todo = [];
  for (const r of rows) for (const x of r.inject || []) {
    if (!x.qualifier || x.bean != null) continue;
    x.bean = Java.textOf(x.qualifier, () => null);
    if (hasUnknown(x.bean)) todo.push([r, x]);
  }
  if (!todo.length) return;
  const mapper = mapperOf(scan, conn);
  for (const [r, x] of todo) { const v = await mapper.valueIn(r.file, x.qualifier).catch(() => null); if (v != null) x.bean = v; }
}

// Used by (Processing): the Controller methods whose Command is the row's file, from the Controller list (its Command column):
// [{ text: 'OrderApiController.submit() POST /orders/submit', by, row }].
const usedByOf = r => controllerFileList.rows().filter(c => !c.overridden && c.command && c.command.files.includes(r.file)).map(c => ({
  text: `${c.type}.${c.name}()${c.mapping && c.mapping.full.length ? ` ${c.mapping.methods.join(', ') || 'any'} ${c.mapping.full[0]}` : ''}`, by: c.command.by, row: c }));
function usedByCell(r) {
  if (!controllerFileList.rows().length) return noValue('Make the Controller list (Endpoints › Controller) to see which methods lead here');
  const list = usedByOf(r);
  if (!list.length) return noValue('No Controller method leads here: no handler names it, and no API path is its @Component');
  return list.slice(0, MAX_SHOWN).map(u => {
    const c = u.row;
    const link = `<a href="${esc(browseUrlOf(repoScan, c.file))}${c.line ? (Loc.isCloud(repoScan.cfg) ? '#lines-' : '#') + c.line : ''}" target="_blank" rel="noopener" title="${esc(plainPath(c.file))} line ${c.line}"><code>${esc(c.type)}.${esc(c.name)}()</code></a>`;
    const path = c.mapping && c.mapping.full.length ? ` <small>${esc(c.mapping.methods.join(', ') || 'any')} <code>${esc(c.mapping.full[0])}</code></small>` : '';
    return `<div>${link}${path} <span class="rf-tag">${COMMAND_BY[u.by]}</span></div>`;
  }).join('') + (list.length > MAX_SHOWN ? `<small>and ${list.length - MAX_SHOWN} more</small>` : '');
}
// The Controller list was made again: the Used by column of Processing follows it.
function redrawUsedBy() { const p = layerLists.find(l => l.def.key === 'processing'); if (p) p.draw(); }

const LAYERS = [
  {
    key: 'endpoint', label: 'Endpoint', group: 'endpoints', folders: 'endpoint, endpoints', takes: ['Endpoint'],
    about: 'The classes where a request comes in (a name ending in Endpoint): their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'router', label: 'Router', group: 'endpoints', folders: 'router, routers', takes: ['Router'],
    about: 'The classes that send a request on (a name ending in Router, or under a router folder): their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'validator', label: 'Validator', group: 'endpoints', folders: 'api/validator, validator, validators', takes: ['Validator'],
    about: 'The classes that check a request before it is handled: their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'processing', label: 'Processing', group: 'endpoints', folders: 'processing, processor, processors', takes: ['Command', 'Processor'],
    about: 'The classes that run a step of the business flow: their methods, what they use, and the Controller methods that lead to them (Used by, from the Controller list)',
    head: ['Class', 'Component', 'Used by', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: (info, text) => [classRow(info, { component: componentOfClass(info, text), methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td>${r.component ? `<code>${esc(r.component.name)}</code>${r.component.explicit ? '' : ' <small>(default)</small>'}` : noValue('No @Component, @Service or @Named')}</td><td>${usedByCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.component ? r.component.name + (r.component.explicit ? '' : ' (default)') : '', usedByOf(r).map(u => `${u.text} (${COMMAND_BY[u.by]})`).join('; '), r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'service', label: 'Service', group: 'components', folders: 'service, services', takes: ['Service'],
    about: 'The service interfaces, each with the classes that implement it (also through a parent class) under it: the bean name each class is given (@Service(OrderService.BEAN_ID + "V1.1"), constants read from the interface), their methods and what they use',
    head: ['Class', 'Bean', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: (info, text) => [classRow(info, { component: componentOfClass(info, text), beanExpr: beanExprOf(info), methods: methodsOf(info).map(sig), uses: info.uses })],
    after: groupServices,
    cells: r => `<td>${serviceClassCell(r)}</td><td>${beanCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}${inheritsNote(r)}</td><td>${usesCell(r)}</td>`,
    cols: r => [(r.under ? '  └ ' : '') + r.fqcn + (r.elsewhere ? ' (other folder)' : ''), beanText(r), r.type,
      r.methods.join('; ') + (r.inherits && r.inherits.length ? ` (inherits ${r.inherits.map(h => `${h.sigs.join(', ')} from ${h.from}`).join('; ')})` : ''), usesText(r)],
    count: rows => { const i = rows.filter(r => r.members).length, c = rows.filter(r => r.under).length; return i ? `${i} interface${i === 1 ? '' : 's'} with ${c} class${c === 1 ? '' : 'es'} under ${i === 1 ? 'it' : 'them'}` : ''; },
  },
  {
    key: 'dao', label: 'DAO', group: 'components', folders: 'dao, data/mapper, mapper, repository', ext: ['.java', '.xml'], takes: ['DAO', 'DAOImpl', 'Mapper', 'Mapper[XML]', 'Mapper[Helper]'],
    about: 'The data access classes and MyBatis mapper XML files: their methods or SQL ids, and the tables they name',
    head: ['Name', 'Type', 'Methods / SQL ids', 'Tables', 'File', 'File path'],
    read: (info, text, file) => {
      if (/\.xml$/i.test(file)) {
        const x = Layers.mapperXml(text);
        if (!x) return [];
        const name = x.namespace.split('.').pop() || file.split('/').pop().replace(/\.xml$/i, '');
        return [{ name, fqcn: x.namespace || name, type: 'MyBatis XML', line: 1, ops: x.statements.map(s => ({ text: `${s.kind} ${s.id}`, line: s.line })), tables: [...new Set(x.statements.flatMap(s => s.tables))] }];
      }
      const sql = Layers.annotatedSql(info);
      const ops = methodsOf(info).map(m => ({ text: sig(m), line: m.line }));
      // A Spring Data repository: the entity is its first type argument.
      const entity = info.extends.concat(info.implements).map(t => (t.match(/^\w*(?:Repository|Mapper)<\s*(\w+)/) || [])[1]).find(Boolean);
      return [classRow(info, { ops, tables: [...new Set(sql.flatMap(s => s.tables)), ...(entity ? [`${entity} (entity)`] : [])] })];
    },
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.ops, o => lineLink(r, o.line, o.text), o => o.text)}</td><td>${cellList(r.tables)}</td>`,
    cols: r => [r.fqcn, r.type, r.ops.map(o => o.text).join('; '), r.tables.join(', ')],
  },
  {
    key: 'domain', label: 'Domain', group: 'components', folders: 'domain/entity, domain/repo, entity, entities', takes: ['Repo'],
    about: 'The entities and repositories (domain/entity, domain/repo): the fields of an entity, the methods of a repository',
    head: ['Class', 'Type', 'Fields / methods', 'Java file', 'File path'],
    read: info => {
      const fields = info.fields.filter(f => !f.static).map(f => `${f.name}: ${f.type}`);
      return [classRow(info, { items: fields.length || info.kind !== 'interface' ? fields : methodsOf(info).map(sig) })];
    },
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.items)}</td>`,
    cols: r => [r.fqcn, r.type, r.items.join('; ')],
  },
  {
    key: 'integration', label: 'Integration', group: 'components', folders: 'integration, client, clients, gateway', takes: ['Integration', 'Generator'],
    about: 'The classes that call other systems: the calls, the URLs and settings they use',
    head: ['Class', 'Type', 'Calls', 'URLs / settings', 'Uses', 'Java file', 'File path'],
    read: (info, text) => {
      const h = Layers.httpCalls(text, info);
      return [classRow(info, { calls: h.calls, urls: [...h.urls, ...h.keys.map(k => ({ text: '${' + k.text + '}', line: k.line }))], uses: info.uses })];
    },
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.calls, o => lineLink(r, o.line, o.text), o => o.text)}</td><td>${cellList(r.urls, o => lineLink(r, o.line, o.text), o => o.text)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.calls.map(o => o.text).join('; '), r.urls.map(o => o.text).join('; '), usesText(r)],
  },
  {
    key: 'config', label: 'Config', group: 'components', folders: 'config, configuration', takes: ['Config', 'Resolver'],
    about: 'The configuration classes: the beans they make and the settings they read',
    head: ['Class', 'Type', 'Beans', 'Settings', 'Java file', 'File path'],
    read: (info, text) => {
      const c = Layers.configOf(info, text);
      return [classRow(info, { beans: c.beans, keys: c.keys })];
    },
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.beans, b => `${lineLink(r, b.line, b.name)} <small>${esc(b.type)}</small>`, b => `${b.name} ${b.type}`)}</td><td>${cellList(r.keys, k => `<code>${esc(k.text)}</code>`, k => k.text)}</td>`,
    cols: r => [r.fqcn, r.type, r.beans.map(b => `${b.name} (${b.type})`).join('; '), r.keys.map(k => k.text).join(', ')],
  },
  {
    key: 'constants', label: 'Constants', group: 'components', folders: 'constants, constant', takes: ['Constants'],
    about: 'The constants and enum values, one row each',
    head: ['Class', 'Constant', 'Value', 'Java file', 'File path'],
    read: info => {
      const list = Layers.constantsOf(info);
      return list.length ? list.map(c => classRow(info, { constant: c.name, value: oneLine(c.value), line: c.line }))
        : [classRow(info, { constant: '', value: '' })];
    },
    cells: r => `<td>${classCell(r)}${r.type ? ` <small>${esc(r.type)}</small>` : ''}</td><td>${r.constant ? `<code>${esc(r.constant)}</code>` : '<span class="none">—</span>'}</td><td>${r.value ? `<code>${esc(r.value)}</code>` : ''}</td>`,
    cols: r => [r.fqcn, r.constant, r.value],
    count: rows => `${rows.filter(r => r.constant).length} constants`,
  },
  {
    key: 'model', label: 'Model', group: 'components', folders: 'model, vo, dto', takes: ['Data'],
    about: 'The classes the API takes and returns (model, vo, dto: Request, RequestBody, Info, VO, …): their fields',
    head: ['Class', 'Type', 'Fields', 'Java file', 'File path'],
    read: info => [classRow(info, { fields: info.fields.filter(f => !f.static).map(f => `${f.name}: ${f.type}`), constants: info.constants.map(c => c.name) })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.fields.length ? r.fields : r.constants)}</td>`,
    cols: r => [r.fqcn, r.type, (r.fields.length ? r.fields : r.constants).join('; ')],
  },
  {
    key: 'web', label: 'Web', group: 'components', folders: 'filter, filters, interceptor, interceptors, aspect, aspects, handler, handlers, exception, exceptions', takes: ['Filter', 'Interceptor', 'Aspect', 'Handler', 'Exception'],
    about: 'The classes around each web request: Filter, Interceptor, Aspect, Handler and Exception (by their names or folders): their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'messaging', label: 'Messaging & Jobs', group: 'components', folders: 'listener, listeners, event, events, job, jobs, consumer, consumers, producer, producers', takes: ['Listener', 'Producer', 'Consumer', 'Event', 'Job'],
    about: 'The classes that send or receive messages and events, and the scheduled jobs: Listener, Producer, Consumer, Event and Job (with Scheduler and Task): their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'support', label: 'Support', group: 'components', folders: 'support', takes: ['Converter', 'Facade', 'Adapter', 'Provider', 'Manager', 'Wrapper', 'Strategy', 'Builder', 'Setup', 'Template'],
    about: 'The other helper classes, by their names: Converter, Facade, Adapter, Provider, Manager, Wrapper, Strategy, Builder, Setup and Template: their methods and what they use',
    head: ['Class', 'Type', 'Methods', 'Uses', 'Java file', 'File path'],
    read: info => [classRow(info, { methods: methodsOf(info).map(sig), uses: info.uses })],
    cells: r => `<td>${classCell(r)}</td><td><small>${esc(r.type)}</small></td><td>${cellList(r.methods)}</td><td>${usesCell(r)}</td>`,
    cols: r => [r.fqcn, r.type, r.methods.join('; '), usesText(r)],
  },
  {
    key: 'templates', label: 'Templates', group: 'components', folders: 'templates, template', ext: ['.ftl', '.vm'], takes: ['Template'],
    about: 'The FreeMarker (.ftl) and Velocity (.vm) templates: the values they fill in, the templates they pull in and the macros they define',
    head: ['Template', 'Kind', 'Variables', 'Includes', 'Macros', 'File', 'File path'],
    read: (info, text, file) => {
      const t = Layers.templateOf(text, file);
      const name = file.split('/').pop();
      return [{ name, fqcn: name, type: t.kind, line: 1, variables: t.variables, includes: t.includes, macros: t.macros }];
    },
    cells: r => `<td><code>${esc(r.name)}</code></td><td><small>${esc(r.type)}</small></td>` +
      [r.variables, r.includes, r.macros].map(list => `<td>${cellList(list, o => lineLink(r, o.line, o.text), o => o.text)}</td>`).join(''),
    cols: r => [r.name, r.type, r.variables.map(o => o.text).join(', '), r.includes.map(o => o.text).join(', '), r.macros.map(o => o.text).join(', ')],
    count: rows => `${rows.reduce((n, r) => n + r.variables.length, 0)} variables`,
  },
];

function layerList(def) {
  const prefix = 'ly-' + def.key;
  const self = { def, prefix, rows: [], files: 0, map, draw };
  const head = def.head;
  const box = $(prefix + '-folder');
  const key = `ly${def.key[0].toUpperCase()}${def.key.slice(1)}Folder`;
  box.value = store.get(key) || def.folders;
  box.addEventListener('input', () => { store.set(key, box.value.trim()); if (repoScan && !$('repo-result').hidden) drawRepoTree(); });
  box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); map(); } });
  mapButton(prefix, () => map());
  const note = (text, bad = false) => { $(prefix + '-note').textContent = text; $(prefix + '-note').className = 'note' + (bad ? ' error' : ''); $(prefix + '-note').hidden = !text; };
  function draw() {
    if (!repoScan) return;
    $(prefix + '-table').querySelector('tbody').innerHTML = self.rows.map(r => `<tr>${def.cells(r)}${fileCells(r, r.line)}</tr>`).join('');
  }
  // The files of this list (listMembers): every file of its natures (takes), wherever it is, and the files in its folders,
  // less those whose nature another list takes; without test files.
  self.filesOf = scan => {
    const ext = def.ext || '.java';
    const inFolders = Loc.filesInFolders(scan.files, folderNames(box.value.trim() || def.folders), ext);
    const seen = new Set(inFolders);
    const { files: everything, dropped } = listMembers(scan, prefix, inFolders, ext);
    const isTest = Loc.isTestFile(scan.folder + '/');
    const files = isTest ? everything : everything.filter(p => !Loc.isTestFile(p));
    const tests = everything.length - files.length;
    const byName = files.filter(p => !seen.has(p)).length;
    return { files, tests, others: dropped, byName };
  };
  let current = 0;
  async function map() {
    if (!repoScan) return;
    const scan = repoScan;
    const run = ++current;
    const { files: all, tests, others, byName } = self.filesOf(scan);
    const list = all.slice(0, MAX_LIST_FILES);
    $(prefix + '-copy').hidden = true;
    $(prefix + '-table').hidden = true;
    $(prefix + '-state').className = 'state';
    self.rows = [];
    self.files = 0;
    const folder = box.value.trim() || def.folders;
    if (!list.length) {
      $(prefix + '-state').textContent = '';
      note(`No ${(def.takes || []).length ? `${def.takes.join(', ')} file (Settings › File natures) and no ` : ''}${[].concat(def.ext || '.java').join(' or ')} file is under a folder named ${quoteNames(folder)} here${tests ? ` (except ${tests} under src/test)` : ''}${others ? ` (except ${others} whose nature another list takes)` : ''}. Change the folder names (several: separate with commas) and click ${$(prefix + '-go').textContent}.`);
      layersState();
      return;
    }
    $(prefix + '-state').textContent = 'reading…';
    note('');
    layersState();
    const conn = connection();
    const failed = [];
    let notClass = 0;
    const stopped = await readList(prefix, list, () => run === current, failed, async file => {
      const res = await readScanned(scan, file, conn);
      if (run !== current) return;
      if (res.error) { failed.push(`${file.split('/').pop()}: ${res.error}`); return; }
      const info = /\.java$/i.test(file) ? Layers.javaClass(res.content) : null;
      if (!info && /\.java$/i.test(file)) { notClass++; return; }
      const rows = def.read(info, res.content, file);
      if (!rows.length) { notClass++; return; }
      self.files++;
      const browse = browseUrlOf(scan, file);
      for (const r of rows) self.rows.push({ ...r, file, browse });
    });
    if (run !== current) return;
    const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    self.rows.sort((a, b) => byText(a.name, b.name) || byText(a.file, b.file) || (a.line || 0) - (b.line || 0));
    await resolveQualifiers(self.rows, scan, conn);
    if (def.after) self.rows = await def.after(self.rows, scan, conn);
    if (run !== current) return;
    draw();
    // The Uses column of the other lists follows this one (its classes, the classes under an interface).
    usesVersion++;
    for (const l of layerLists) if (l !== self && l.rows.length) l.draw();
    if (def.key === 'processing') saveProcessingIndex(scan, self.rows);
    $(prefix + '-table').hidden = !self.rows.length;
    $(prefix + '-copy').hidden = !self.rows.length;
    $(prefix + '-state').textContent = `${self.files} file${self.files === 1 ? '' : 's'}${def.count ? ', ' + def.count(self.rows) : ''}`;
    $(prefix + '-state').className = 'state' + (self.rows.length ? ' ok' : '');
    note([
      listNote.incomplete(all, list, stopped),
      notClass ? `${notClass} file${notClass === 1 ? ' has' : 's have'} no class (or no mapper) to list.` : '',
      tests ? `${tests} test file${tests === 1 ? '' : 's'} (src/test) left out.` : '',
      others ? `${others} file${others === 1 ? '' : 's'} in these folders left out: ${others === 1 ? 'its' : 'their'} nature belongs to another list.` : '',
      byName ? `${byName} file${byName === 1 ? '' : 's'} in other folders, by ${byName === 1 ? 'its' : 'their'} nature (${def.takes.join(', ')}).` : '',
      listNote.failed(failed),
    ].filter(Boolean).join(' '), failed.length > 0);
    layersState();
  }
  self.table = () => [head, ...self.rows.map(r => [...def.cols(r), ...fileCols(r)].map(oneLine))];
  $(prefix + '-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tsv(self.table()));
      setRepoStatus(`${self.rows.length} rows of ${def.label} copied (tab-separated, pastes into Excel).`);
    } catch {
      setRepoStatus('Clipboard not available in this browser.', true);
    }
  });
  return self;
}
// ---- Repository › DB Config: a reference table of the parameters kept in database tables (shared/dbconfig.js) ----
// The rows are typed by the user (added and removed), kept in this browser (dbTables); no database is connected and,
// for the time being, the code is not searched for them.
const DbConfig = window.EnterpriseZDbConfig;
const DBC_COLS = [['db', 'DB Name', 'APP_DB'], ['country', 'DB Country', ''], ['table', 'DB Table', 'APP_PARAMS'], ['column', 'Reference column', 'PARAM_CODE'],
  ['value', 'Value column', 'PARAM_VALUE'], ['call', 'Java call', 'ParamUtil.getParam'], ['param', 'DB Parameter', 'SYSTEM.MAX_COUNT'], ['configured', 'DB Configured value', '100']];
const dbConfig = (() => {
  const self = { tables: DbConfig.parseRows(store.get('dbTables') || null), open };
  const save = () => store.set('dbTables', JSON.stringify(self.tables));
  const state = () => {
    const n = self.tables.length;
    $('dbc-state').textContent = n ? `${n} row${n === 1 ? '' : 's'}` : '';
    $('dbc-state').className = 'state' + (n ? ' ok' : '');
    $('dbc-copy').hidden = !n;
  };
  function drawTables() {
    // DB Country: the codes of Settings › Countries, and Regional (for all countries); a saved code no longer there stays a choice.
    const codes = countryCodes();
    const choices = t => [...new Set([...codes.keys(), ...(t.country && t.country !== DbConfig.REGIONAL ? [t.country] : []), DbConfig.REGIONAL])];
    const country = (t, i) => `<select data-i="${i}" data-f="country" aria-label="DB Country, row ${i + 1}">${choices(t).map(c =>
      `<option value="${esc(c)}"${c === t.country ? ' selected' : ''} title="${esc(c === DbConfig.REGIONAL ? 'For all countries' : codes.get(c) || c)}">${esc(c)}</option>`).join('')}</select>`;
    $('dbc-tables').querySelector('tbody').innerHTML = self.tables.map((t, i) => `<tr>${DBC_COLS.map(([f, label, hint]) => f === 'country' ? `<td>${country(t, i)}</td>` :
      `<td><input data-i="${i}" data-f="${f}" value="${esc(t[f])}" placeholder="${esc(hint)}" aria-label="${esc(label)}, row ${i + 1}" autocomplete="off" spellcheck="false"></td>`).join('')}` +
      `<td><button type="button" data-del="${i}" title="Remove this row" aria-label="Remove row ${i + 1}">Remove</button></td></tr>`).join('') ||
      `<tr><td colspan="${DBC_COLS.length + 1}" class="none">No row: + Add row.</td></tr>`;
    state();
  }
  $('dbc-tables').addEventListener('input', e => {
    const x = e.target.closest('[data-f]');
    if (!x) return;
    self.tables[+x.dataset.i][x.dataset.f] = x.value.trim();
    save();
  });
  $('dbc-tables').addEventListener('click', e => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    self.tables.splice(+b.dataset.del, 1);
    save();
    drawTables();
  });
  $('dbc-add').addEventListener('click', () => {
    self.tables.push(Object.fromEntries(DbConfig.FIELDS.map(f => [f, f === 'country' ? DbConfig.REGIONAL : ''])));
    save();
    drawTables();
    $('dbc-tables').querySelector(`[data-i="${self.tables.length - 1}"]`).focus();
  });
  // Settings › Countries may have changed: the choices of DB Country are drawn again.
  function open() { drawTables(); }
  drawTables();
  self.table = () => [DBC_COLS.map(c => c[1]), ...self.tables.map(t => DBC_COLS.map(([f]) => oneLine(t[f])))];
  $('dbc-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tsv(self.table()));
      setRepoStatus(`${self.tables.length} rows of DB Config copied (tab-separated, pastes into Excel).`);
    } catch {
      setRepoStatus('Clipboard not available in this browser.', true);
    }
  });
  return self;
})();

// The tabs and panels of the layers, made from LAYERS: those of Endpoints after Controller, those of Components before Util.
const layerTab = d => `<button type="button" class="subtab subsubtab" role="tab" data-bmsub="${d.key}" aria-controls="ly-${d.key}" aria-selected="false" tabindex="-1">${esc(d.label)} <span class="subtab-count" id="ly-${d.key}-count" hidden></span></button>`;
const layerPanel = d => `
  <div id="ly-${d.key}" class="bm-sub" data-bmsub="${d.key}" role="tabpanel" hidden>
    <div class="card-title rf-title">${esc(d.label)} <span id="ly-${d.key}-state" class="state"></span>
      <span class="rf-all">
        <span class="ep-folder-label">${[].concat(d.ext || '.java').join(' and ')} files under folders</span>
        <input id="ly-${d.key}-folder" aria-label="Folder names, separated by commas" title="Folder names, separated by commas, at any level of the path. Also: data/mapper (mapper inside data), remit* (names starting with remit), *Client.java (file names, in any folder)" placeholder="${esc(d.folders)}" autocomplete="off">
        <button id="ly-${d.key}-go" type="button">Map ${esc(d.label.toLowerCase())}</button>
        <button id="ly-${d.key}-copy" type="button" hidden>Copy</button>
      </span>
    </div>
    <p class="note ly-about">${esc(d.about)}.</p>
    <p id="ly-${d.key}-note" class="note" hidden></p>
    <div class="table-wrap">
      <table id="ly-${d.key}-table" class="ly-table" hidden>
        <thead><tr>${d.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </div>`;
const ofGroup = g => LAYERS.filter(d => d.group === g);
$('ep-subtabs').insertAdjacentHTML('beforeend', ofGroup('endpoints').map(layerTab).join(''));
$('ep-panels').innerHTML = ofGroup('endpoints').map(layerPanel).join('');
$('cm-subtabs').insertAdjacentHTML('afterbegin', ofGroup('components').map(layerTab).join(''));
$('cm-panels').innerHTML = ofGroup('components').map(layerPanel).join('');
const layerLists = LAYERS.map(layerList);
// Controller first (a new key: the choice saved when API File came first is not used).
store.remove('epSub');
innerTabs('ep-subtabs', 'eps-result', 'endpointsSub', 'controller');
innerTabs('cm-subtabs', 'cm-result', 'cmSub', 'service');
// The count of Endpoints and Components: the counts on their sub-sub-tabs added up ("…" while one is reading).
function groupCounts() {
  for (const [row, id] of [['ep-subtabs', 'sub-endpoints-count'], ['cm-subtabs', 'sub-components-count']]) {
    const counts = [...$(row).querySelectorAll('.subtab-count')].map(c => c.textContent.trim()).filter(Boolean);
    const n = counts.includes('…') ? '…' : counts.length ? String(counts.reduce((t, c) => t + Number(c.replace(/,/g, '')), 0)) : '';
    $(id).textContent = n;
    $(id).hidden = !n;
  }
}
for (const row of ['ep-subtabs', 'cm-subtabs']) new MutationObserver(groupCounts).observe($(row), { childList: true, characterData: true, subtree: true });
groupCounts();
// The count on each layer's tab: its rows, or … while reading.
function layersState() {
  for (const l of layerLists) {
    const text = $(l.prefix + '-state').textContent;
    const reading = /reading/.test(text);
    const n = reading ? '…' : (text ? String(l.rows.length) : '');
    $(l.prefix + '-count').textContent = n;
    $(l.prefix + '-count').hidden = !n;
  }
}
const mapLayers = () => Promise.all(layerLists.map(l => l.map()));

// The folders as a tree: { dirs: Map(name -> node), files: [{ name, path }], count }.
function repoTreeOf(paths, base) {
  const root = { dirs: new Map(), files: [], count: 0 };
  for (const p of paths) {
    const rel = base && p.startsWith(base + '/') ? p.slice(base.length + 1) : p;
    const segs = rel.split('/');
    let node = root;
    node.count++;
    for (const s of segs.slice(0, -1)) {
      if (!node.dirs.has(s)) node.dirs.set(s, { dirs: new Map(), files: [], count: 0 });
      node = node.dirs.get(s);
      node.count++;
    }
    node.files.push({ name: segs[segs.length - 1], path: p });
  }
  return root;
}

// Folders start hidden; Expand all / Hide all, and a filter that shows only the
// files whose name or path contains the text, with their folders expanded.
let natureFilter = null;  // the nature shown in Folders ('' for Others, CHECK for the files to check), null for all
const CHECK = '\u0001check';
// The lists of the Repository tab that pick files by folder, with the natures (Settings › File natures) whose files
// they are meant to have. map: reads the list again.
// The natures (Settings › File natures) each layer is meant to have, its own first.
const LAYER_NATURES = { endpoint: ['Endpoint'], router: ['Router'], validator: ['Validator'], model: ['Data'], processing: ['Command', 'Processor'], service: ['Service'], dao: ['DAO', 'DAOImpl', 'Mapper', 'Mapper[XML]', 'Mapper[Helper]', 'Repo'], domain: ['Data', 'Repo'], integration: ['Integration[NA]', 'Integration', 'Generator', 'Processor', 'Config', 'Data'], config: ['Config', 'Resolver'], constants: ['Constants[NA]', 'Constants'],
  web: ['Filter', 'Interceptor', 'Aspect', 'Handler', 'Exception'], messaging: ['Listener', 'Producer', 'Consumer', 'Event', 'Job'],
  support: ['Converter', 'Facade', 'Adapter', 'Provider', 'Manager', 'Wrapper', 'Strategy', 'Builder', 'Setup', 'Template'], templates: ['Template'] };
const repoLists = () => [
  { key: 'af', label: 'API File', box: 'af-folder', folders: 'api/*Api.java', ext: '.java', natures: ['Api'], map: () => apiFileList.map() },
  { key: 'cf', label: 'Controller', box: 'cf-folder', folders: 'api/*ApiController.java', ext: '.java', natures: ['Controller'], map: () => controllerFileList.map() },
  ...[...layerLists.filter(l => l.def.group === 'endpoints'), ...layerLists.filter(l => l.def.group === 'components')].map(l => ({ key: l.prefix, label: l.def.label, box: l.prefix + '-folder', folders: l.def.folders, ext: l.def.ext || '.java', natures: LAYER_NATURES[l.def.key] || [], files: scan => l.filesOf(scan).files, map: () => l.map() })),
  { key: 'um', label: 'Util', box: 'um-folder', folders: 'util, utils', ext: '.java', natures: ['Utils', 'Publisher'], map: () => utilList.map() },
];
// The lists a file is in, by the folder boxes as they are now (test files only when the scan is of a test folder).
// What a list takes by nature: every file of these natures, wherever it is (API File: names ending in Api only).
const LIST_TAKES = { af: ['Api'], cf: ['Controller'], um: ['Utils', 'Publisher'] };
const takesOf = key => LIST_TAKES[key] || (LAYERS.find(d => `ly-${d.key}` === key) || {}).takes || [];
// The rule of every list: (1) every file of its natures (takesOf), wherever it is, also one that another list shows;
// (2) the files in its folders (inFolders), less those whose nature another list takes and this one is not meant for.
// dropped: how many of inFolders were left out by (2).
function listMembers(scan, key, inFolders, ext) {
  const lists = repoLists();
  const own = takesOf(key);
  const accepts = new Set([...own, ...((lists.find(l => l.key === key) || {}).natures || [])]);
  const elsewhere = new Set(lists.filter(l => l.key !== key).flatMap(l => takesOf(l.key)));
  const nameOf = p => (natureOfFile(scan, p) || {}).name;
  const keep = inFolders.filter(p => { const n = nameOf(p); return !n || accepts.has(n) || !elsewhere.has(n); });
  const kept = new Set(keep);
  const exts = [].concat(ext).map(x => x.toLowerCase());
  const isTest = Loc.isTestFile(scan.folder + '/');
  const fits = p => { const n = natureOfFile(scan, p); return !!n && own.includes(n.name) && !(key === 'af' && n.pattern !== '*Api.java'); };
  const named = own.length ? scan.files.filter(p => !kept.has(p) && exts.some(x => p.toLowerCase().endsWith(x)) && (isTest || !Loc.isTestFile(p)) && fits(p)) : [];
  return { files: [...keep, ...named], named: named.length, dropped: inFolders.length - keep.length };
}
const listsOfFile = (scan, path) => {
  const boxes = repoLists().map(l => $(l.box).value.trim() || l.folders);
  const sign = JSON.stringify(boxes) + `\n${store.get('natures')}\n${store.get('countries')}`;
  if (!scan.inLists || scan.inLists.sign !== sign) {
    const isTest = Loc.isTestFile(scan.folder + '/');
    const files = isTest ? scan.files : scan.files.filter(p => !Loc.isTestFile(p));
    scan.inLists = { sign, sets: repoLists().map((l, i) => ({ list: l, files: new Set(l.files ? l.files(scan) : listMembers(scan, l.key, Loc.filesInFolders(files, folderNames(boxes[i]), l.ext), l.ext).files) })) };
  }
  return scan.inLists.sets.filter(s => s.files.has(path)).map(s => s.list);
};
// A file to check: its name says it is for a list (by its nature) that does not pick it, e.g. remittance/FeeProcessor.java.
// The lists it is meant for, or null.
const missedBy = (scan, path) => {
  const n = natureOfFile(scan, path);
  if (!n) return null;
  // An Api by its folder or a word (api/PaymentTool.java) is not looked for in API File, which reads *Api.java names.
  const meant = repoLists().filter(l => l.natures.includes(n.name) && !(l.key === 'af' && n.pattern !== '*Api.java'));
  const inLists = listsOfFile(scan, path).map(l => l.key);
  if (!meant.length || meant.some(l => inLists.includes(l.key))) return null;
  // Its own list first: a Util is offered the Util list, a Controller the Controller list.
  return [...meant.filter(l => l.natures[0] === n.name), ...meant.filter(l => l.natures[0] !== n.name)];
};
// The folders named after a country (Settings › Countries) are left out of the path first: processor/vn/X.java is
// Processor[NA], and the file gets a country tag of its own in Folders.
const withoutCountry = path => { const parts = path.split('/'); const file = parts.pop(); return [...parts.filter(f => !Country.folderCode(f, countryCodes())), file].join('/'); };
const natureOfFile = (scan, path) => {
  const key = `${store.get('natures')}\n${store.get('countries')}`;
  if (!scan.natures || scan.natures.rules !== key) {
    const rules = natureRules();
    scan.natures = { rules: key, of: new Map(scan.files.map(p => [p, Natures.natureOf(withoutCountry(p), rules)])) };
  }
  return scan.natures.of.get(path);
};
function drawNatureFilter(scan, matching) {
  const counts = new Map();
  for (const p of matching) { const n = (natureOfFile(scan, p) || {}).name || ''; counts.set(n, (counts.get(n) || 0) + 1); }
  const toCheck = matching.filter(p => missedBy(scan, p)).length;
  if (natureFilter != null && !counts.has(natureFilter) && !(natureFilter === CHECK && toCheck)) natureFilter = null;
  // In the order of the rules, each family together (Api, Api[NA]; Utils, Utils[NA]; …), at the place
  // of its first; those of one {Folder} rule (Mapper[NA], Impl[NA], …) by name. Others last.
  const rules = natureRules();
  const rank = k => (k ? rules.findIndex(r => Natures.gives(r, k)) : 1e9);
  const family = k => k.replace(/\[.*$/, '').toLowerCase();
  const first = new Map();
  for (const k of counts.keys()) if (k) first.set(family(k), Math.min(first.has(family(k)) ? first.get(family(k)) : 1e9, rank(k)));
  const famRank = k => (k ? first.get(family(k)) : 1e9);
  const keys = [...counts.keys()].sort((a, b) => famRank(a) - famRank(b) || family(a).localeCompare(family(b)) || rank(a) - rank(b) || a.localeCompare(b));
  const button = (key, label, title, cls = '') => `<button type="button"${cls ? ` class="${cls}"` : ''} data-nature="${key == null ? '\u0000' : esc(key)}" aria-pressed="${natureFilter === key}" title="${esc(title)}">${esc(label)}</button>`;
  const ownRules = store.get('natures') ? ' <span class="note" title="Settings › File natures has rules of this browser\'s own, not the usual ones">(your own rules)</span>' : '';
  $('repo-nature').innerHTML = `<span>Nature${ownRules}:</span>${button(null, `All ${matching.length}`, 'Every file')}` +
    keys.map(k => button(k, `${k || 'Others'} ${counts.get(k)}`, k ? `By the rules in Settings › File natures: ${rules.filter(r => Natures.gives(r, k)).flatMap(r => r.patterns.map(p => p.text)).join(', ')}` : 'No rule in Settings › File natures fits these')).join('') +
    (toCheck ? button(CHECK, `Check ${toCheck}`, 'Named like the files of a list of this tab (by its nature), but not in that list: its folder is not in the list\'s folder box', 'nature-check') : '');
  $('repo-nature').hidden = !matching.length;
}
$('repo-nature').addEventListener('click', e => {
  const b = e.target.closest('button[data-nature]');
  if (!b || !repoScan) return;
  natureFilter = b.dataset.nature === '\u0000' ? null : b.dataset.nature;
  drawRepoTree();
  const again = [...$('repo-nature').querySelectorAll('button')].find(x => x.getAttribute('aria-pressed') === 'true');
  if (again) again.focus();
});

function drawRepoTree() {
  const scan = repoScan;
  const text = $('repo-filter').value.trim().toLowerCase();
  const matching = text ? scan.files.filter(p => p.toLowerCase().includes(text)) : scan.files;
  drawNatureFilter(scan, matching);
  const shown = natureFilter == null ? matching : natureFilter === CHECK ? matching.filter(p => missedBy(scan, p)) : matching.filter(p => ((natureOfFile(scan, p) || {}).name || '') === natureFilter);
  scan.shown = shown;
  const tree = repoTreeOf(shown, scan.folder);
  const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const link = path => {
    try { return Loc.resolveLocation(path, scan.cfg).browseUrl; } catch { return ''; }
  };
  const draw = (node, prefix) => {
    const dirs = [...node.dirs.entries()].sort((a, b) => byName(a[0], b[0])).map(([name, child]) => {
      const key = prefix ? `${prefix}/${name}` : name;
      const open = text || natureFilter != null || scan.open.has(key);
      return `<li><details class="repo-dir" data-key="${esc(key)}"${open ? ' open' : ''}><summary><span class="repo-name">${esc(name)}/</span>` +
        ` <span class="repo-count">${child.count} file${child.count === 1 ? '' : 's'}</span></summary><ul>${draw(child, key)}</ul></details></li>`;
    });
    const files = node.files.sort((a, b) => byName(a.name, b.name)).map(f => {
      const href = link(f.path);
      const n = natureOfFile(scan, f.path);
      const tag = n ? ` <span class="nature" title="${esc(`By the rule ${n.name}=${n.pattern} (Settings › File natures)`)}">${esc(n.name)}</span>` +
        ((n.also || []).length ? ` <span class="nature-also" title="${esc(`Its name or a folder above it also fits ${n.also.join(', ')}: the word that ends last in the name, or the nearest folder, decides (${n.name})`)}">also: ${esc(n.also.join(', '))}</span>` : '') : '';
      // The lists that pick it; a file that its name says is for a list it is not in: what to add to that list's box.
      const lists = listsOfFile(scan, f.path).map(l => `<span class="in-list" title="${esc(`Picked by Repository › ${l.label} (its folder box)`)}">${esc(l.label)} list</span>`).join('');
      const meant = missedBy(scan, f.path);
      const entry = meant && addEntry(f.path, n);
      const check = meant ? ` <span class="in-list missed" title="${esc(`Named like a ${n.name}, but not in the ${meant.map(l => l.label).join(' or ')} list: its folder is not in that list's folder box`)}">not in ${esc(meant.map(l => l.label).join(' or '))} list</span>` +
        (entry ? ` <button type="button" class="link add-to-list" data-list="${meant[0].key}" data-entry="${esc(entry)}" title="${esc(`Adds ${entry} to the folder box of ${meant[0].label} and reads that list again`)}">+ ${esc(meant[0].label)}: ${esc(entry)}</button>` : '') : '';
      // In a folder named after a country (vn, sg, …): its code, as in the lists.
      const country = folderTag(plainPath(f.path));
      return `<li class="repo-file">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener" title="${esc(f.path)}">${esc(f.name)}</a>` : esc(f.name)}${country ? ' ' + country : ''}${tag}${lists}${check}</li>`;
    });
    return dirs.join('') + files.join('');
  };
  const top = `${scan.project}/${scan.repo}${scan.folder ? '/' + scan.folder : ''}`;
  $('repo-tree').innerHTML = shown.length
    ? `<div class="repo-root">${esc(top)}/</div><ul>${draw(tree, '')}</ul>`
    : `<p class="note">${text ? `No file name or path contains “${esc(text)}”.` : 'No files in this folder.'}</p>`;
  $('repo-copy').hidden = !shown.length;
  const folders = $('repo-tree').querySelectorAll('details.repo-dir').length;
  $('repo-state').textContent = text || natureFilter != null
    ? `${shown.length} of ${scan.files.length} files match`
    : `${scan.files.length} file${scan.files.length === 1 ? '' : 's'}, ${folders} folder${folders === 1 ? '' : 's'}`;
}

// Folders opened by hand stay open when the tree is drawn again (e.g. after clearing the filter).
$('repo-tree').addEventListener('toggle', e => {
  const d = e.target;
  if (!repoScan || !d.matches || !d.matches('details.repo-dir') || $('repo-filter').value.trim()) return;
  if (d.open) repoScan.open.add(d.dataset.key); else repoScan.open.delete(d.dataset.key);
}, true);
for (const [id, open] of [['repo-expand', true], ['repo-hide', false]]) {
  $(id).addEventListener('click', () => {
    if (!repoScan) return;
    for (const d of $('repo-tree').querySelectorAll('details.repo-dir')) {
      d.open = open;
      if (open) repoScan.open.add(d.dataset.key); else repoScan.open.delete(d.dataset.key);
    }
  });
}
// What to add to a list's folder box for a file it missed: its folder (a version or impl folder counts for the one
// above) with the pattern of its nature when that is a file name: remittance/*Processor.java.
function addEntry(path, nature) {
  const folders = path.split('/').slice(0, -1);
  while (folders.length > 1 && /^(v?\d[\d._]*|impl)$/i.test(folders[folders.length - 1])) folders.pop();
  const folder = folders.pop();
  if (!folder) return '';
  return nature.pattern.includes('/') ? folder : `${folder}/${nature.pattern}`;
}
$('repo-tree').addEventListener('click', e => {
  const b = e.target.closest('button.add-to-list');
  if (!b || !repoScan) return;
  const list = repoLists().find(l => l.key === b.dataset.list);
  const box = $(list.box);
  box.value = [...folderNames(box.value.trim() || list.folders), b.dataset.entry].join(', ');
  box.dispatchEvent(new Event('input'));
  setRepoStatus(`${b.dataset.entry} added to the folders of ${list.label}; reading that list again.`);
  list.map();
  drawRepoTree();
});
// The folder boxes change which lists pick a file.
for (const id of ['af-folder', 'cf-folder', 'um-folder']) $(id).addEventListener('input', () => { if (repoScan && !$('repo-result').hidden) drawRepoTree(); });

// The files as a table (header first), with their nature: Copy (those shown) and Export (all).
function folderTable(paths) {
  const scan = repoScan;
  return [['File', 'Country', 'Nature', 'Also', 'In lists', 'Check', 'File path', 'Rule'],
    ...[...paths].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).map(p => {
      const n = natureOfFile(scan, p);
      const meant = missedBy(scan, p);
      const c = Country.ofFolder(plainPath(p), countryCodes());
      return [p.split('/').pop(), c ? c.code : '', n ? n.name : 'Others', n && n.also ? n.also.join(', ') : '', listsOfFile(scan, p).map(l => l.label).join(', '), meant ? `not in ${meant.map(l => l.label).join(' or ')}` : '', p.split('/').slice(0, -1).join('/'), n ? `${n.name}=${n.pattern}` : ''];
    })];
}
// Copy: the files shown, with their nature.
$('repo-copy').addEventListener('click', async () => {
  if (!repoScan) return;
  const rows = folderTable(repoScan.shown).slice(1);
  const text = tsv(folderTable(repoScan.shown));
  try {
    await navigator.clipboard.writeText(text);
    setRepoStatus(`${rows.length} files copied (tab-separated, pastes into Excel).`);
  } catch {
    setRepoStatus('Clipboard not available in this browser.', true);
  }
});
let repoFilterTimer = null;
$('repo-filter').addEventListener('input', () => {
  clearTimeout(repoFilterTimer);
  repoFilterTimer = setTimeout(() => { if (repoScan) drawRepoTree(); }, 150);
});

// A file row filled in with a file { file, project, repo }; ext: its extension.
function setFileRow(box, row, { file, project, repo }, ext) {
  const segs = file.split('/');
  row.name.value = segs.pop().replace(new RegExp(`\\${ext}$`, 'i'), '');
  row.path.value = segs.join('/');
  row.ext.value = ext;
  row.extSelect.value = ext;
  row.ext.hidden = true;
  row.from = box.$('project').value.trim() === project && box.$('repo').value.trim() === repo ? null : { project, repo };
}

// ---- The APIController box, filled in from the API method during Pull ----

// The API and Controller File rows (not the Command File row).
const apictlRows = () => parts.find(p => p.key === 'apictl').files.filter(f => f.key !== 'command');
const emptyApictl = () => apictlRows().filter(f => !f.name.value.trim() && !f.url.value.trim());

// The empty API and Controller Files filled in from the API File and Controller lists: the files with a method of
// that name (Java.findApiFiles). where: { project, repo } of the APIController box. Files filled in stay.
// sureOnly: not those that fit by the method name only.
// Returns { html, filled: [{ f, at: { path, project, repo } }] }.
// controller: the Controller list row already chosen (by the API path), so the API File is the one it belongs to.
function fillFromLists(names, where, sureOnly = false, controller = null) {
  const none = { html: '', filled: [] };
  const empty = emptyApictl();
  if (!empty.length || !names.length) return none;
  const box = parts.find(p => p.key === 'apictl');
  const family = familyFor(where);
  const boxRepo = { project: box.$('project').value.trim(), repo: box.$('repo').value.trim() };
  const partly = empty.length < apictlRows().length;
  if (partly && !family.some(r => Family.sameRepo(r, boxRepo))) return none;
  const lists = { api: methodRows('af', family), controller: methodRows('cf', family) };
  if (!lists.api && !lists.controller) return { ...none, noList: true };
  // A file in the folder of a country (api/sg/PaymentApi.java) is for that country: its own first, then the regional ones.
  const code = apiCode();
  const codes = countryCodes();
  const rowsOf = list => { const fits = rows => rows.filter(r => names.includes(r.name)); return list ? (fits(list.mine).length ? fits(list.mine) : fits(list.others)) : []; };
  const found = Java.findApiFiles(rowsOf(lists.api), controller ? [controller] : rowsOf(lists.controller), names, '', {
    rank: r => Country.folderRank(r.file, code, codes), plain: (word, r) => Country.plainWord(word, r ? r.file : '', codes),
  });
  const hits = empty.filter(f => found[f.key] && found[f.key].row && (found[f.key].sure || !sureOnly));
  const home = family[0];
  if (!partly && hits.length) {
    box.$('project').value = home.project;
    box.$('repo').value = home.repo;
  }
  const filled = hits.map(f => {
    const { row } = found[f.key];
    setFileRow(box, f, { file: row.file, project: row.project, repo: row.repo }, '.java');
    return { f, at: { path: row.file, project: row.project, repo: row.repo }, row, sure: found[f.key].sure };
  });
  if (filled.length) {
    refreshBox(box, filled.map(x => x.f));
    rememberFilled(box, filled.map(x => x.f));
  }
  const method = esc(names.join(', '));
  const several = empty.filter(f => found[f.key] && found[f.key].several).map(f => ` ${f.title}: ${found[f.key].several.length} files have ${method}(), so none was chosen: ${found[f.key].several.slice(0, 8).map(r => `<code>${esc(r.file.split('/').pop())}</code> ${folderTag(r.file, code)}`.trim()).join(', ')}.`).join('');
  const missing = empty.filter(f => !found[f.key]).map(f => f.title);
  return {
    filled,
    html: (filled.length ? `APIController: ${filled.map(({ f }) => f.title).join(' and ')} filled in from the Repository lists, by the method ${method}(): ${filled.map(({ at, row, sure }) =>
      `<code>${esc(at.path.split('/').pop())}</code>${Country.ofFolder(at.path, codes) ? ` ${folderTag(at.path, code)}` : ''} (line ${row.line}${
      Country.folderRank(at.path, code, codes) === 2 ? `; for ${esc(Country.ofFolder(at.path, codes).name)}, there is none ${code ? `for ${esc(codes.get(code) || code)} or regional` : 'that is regional'}: check it` : sure ? '' : '; only the method name fits: check it'}${Family.sameRepo(at, home) ? '' : `; in ${esc(at.repo)}`})`).join(', ')}.` : `APIController: nothing filled in from the Repository lists.`) + several +
      (missing.length ? ` No ${missing.join(' or ')} in the lists has ${method}().` : ''),
  };
}

// The rows of the Controller list for a Controller file, at: { project, repo, path }.
function controllerRows(at) {
  const list = at && methodRows('cf', familyFor(at));
  return list ? [...list.mine, ...list.others].filter(r => r.file === at.path && Family.sameRepo(r, at)) : [];
}
// How well a Java file suits the country traced (Country.folderRank): that of the API, else that of the Controller file.
function commandRank(controllerPath) {
  const codes = countryCodes();
  const api = apiCode();
  const code = api || (api == null ? null : (Country.ofFolder(controllerPath, codes) || {}).code || '');
  return { code, rank: p => Country.folderRank(plainPath(p), code, codes) };
}
// The Command file of a row of the Controller list: { at: { project, repo, path } }, { several: [files] } or null.
// old: the list was made before all files of the class were saved, and there may be one for the country.
function commandOf(row) {
  const { code, rank } = commandRank(row.file);
  const files = row.commandFiles || (row.commandFile ? [row.commandFile] : row.commandSeveral || []);
  const byCountry = list => { const lowest = Math.min(...list.map(rank)); const best = list.filter(p => rank(p) === lowest); return best.length === 1 ? { file: best[0] } : best.length ? { several: best } : null; };
  const hit = !row.handler ? null : row.commandBy === 'component' || row.commandBy === 'path' ? byCountry(files) : Loc.handlerFile(files, row.listed, Java.handlerClass(row.handler.handler), rank);
  const old = !row.commandFiles && !!code && !(hit && hit.file && rank(hit.file) === 0);
  return old ? { old } : hit && hit.file ? { at: Family.locate(hit.file, row.ix) } : hit;
}
// The Validator file of a row of the Controller list (validatorFiles, saved by this version): { at }, { several } or null.
function validatorOf(row) {
  const files = row.validatorFiles || [];
  if (!row.handler || !row.handler.validator || !files.length) return null;
  const { rank } = commandRank(row.file);
  const lowest = Math.min(...files.map(rank));
  const best = files.filter(p => rank(p) === lowest);
  const hit = row.validatorBy === 'component' ? (best.length === 1 ? { file: best[0] } : { several: best })
    : Loc.handlerFile(files, row.listed, Java.handlerClass(row.handler.validator), rank, 'validator');
  return hit && hit.file ? { at: Family.locate(hit.file, row.ix) } : hit;
}

// An API path (/spl/sg/orders/submit): the Controller method mapped to it, from the saved Controller list (its paths: class and
// method joined). Exact matches before those that match the end of the path (the API usually starts with a context path the code
// leaves out), the longest; then the files for the API's country, then the regional ones (Country.folderRank); then the repository
// traced before its base. Returns { row, via: { path, http, match }, html } or { html } (why none).
function methodForPath(api) {
  const box = parts.find(p => p.key === 'apictl');
  const where = { project: box.$('project').value.trim(), repo: box.$('repo').value.trim() };
  if (!where.repo) return { html: 'API path: pick the Project and Repository of the APIController box to look the method up.' };
  const list = methodRows('cf', familyFor(where));
  if (!list) return { html: `API path: no Controller list was made yet: pull <code>${esc(where.repo)}</code> in the Repository tab first.` };
  const withPaths = rows => rows.filter(r => Array.isArray(r.paths));
  if (!withPaths([...list.mine, ...list.others]).length) return { html: 'API path: the Controller list was made by an older version, without the paths: pull the repository in the Repository tab again.' };
  const match = rows => Java.matchEndpoints(withPaths(rows).map(r => ({ row: r, paths: r.paths })), api);
  let hits = match(list.mine);
  if (!hits.length) hits = match(list.others);
  const target = Java.normaliseApi(api);
  if (!hits.length) return { html: `API path: no method in the Controller list is mapped to <code>${esc(target)}</code>.` };
  const codes = countryCodes();
  const code = apiCode();
  const narrow = (rows, score) => { const low = Math.min(...rows.map(score)); return rows.filter(h => score(h) === low); };
  let best = hits.filter(h => h.match === hits[0].match && h.path.length === hits[0].path.length);
  best = narrow(best, h => Country.folderRank(plainPath(h.row.file), code, codes));
  best = narrow(best, h => h.row.level || 0);
  best = [...new Map(best.map(h => [`${h.row.project}/${h.row.repo}/${h.row.file}#${h.row.name}`, h])).values()];
  const fileOf = h => h.row.file.split('/').pop();
  if (best.length > 1) return { html: `API path: ${best.length} methods are mapped to <code>${esc(target)}</code>, so none was chosen: ${best.slice(0, 8).map(h => `<code>${esc(h.row.name)}()</code> in <code>${esc(fileOf(h))}</code> ${folderTag(plainPath(h.row.file), code)}`.trim()).join(', ')}.` };
  const h = best[0];
  const http = (h.row.http || []).join(', ') || 'any HTTP method';
  return {
    row: h.row, via: { path: h.path, http: h.row.http || [], match: h.match },
    html: `API path: <code>${esc(target)}</code> is ${esc(http)} <code>${esc(h.path)}</code> (${h.match === 'exact' ? 'exact match' : 'matches the end of the path'}) of <code>${esc(h.row.name)}()</code> in <code>${esc(fileOf(h))}</code>${folderTag(plainPath(h.row.file), code) ? ` ${folderTag(plainPath(h.row.file), code)}` : ''}${h.row.level ? `; in ${esc(h.row.repo)}` : ''}.`,
  };
}

// ---- Enterprise Trace › Processing: the class whose @Component is the API path as a bean name (/orders/hold -> orders.hold), from
// the saved Processing list (Repository › Endpoints › Processing), and its execute() method ----
const PROCESSING_METHOD = 'execute';
// The bean names an API path gives, the longest first: /spl/orders/hold -> spl.orders.hold, orders.hold (a context path in front
// is left out). At least two words, unless the path has only one.
function beanNamesOf(path) {
  const segs = Java.normaliseApi(path).split('/').filter(Boolean);
  const min = Math.min(2, segs.length);
  return Array.from({ length: Math.max(0, segs.length - min + 1) }, (_, i) => segs.slice(i).join('.'));
}
// The Processing list's classes for an API path: { rows, bean } or { html } (why none). where: { project, repo }. rows: the class whose
// @Component is the bean name and those of its variants, the name and a dot in front (orders.submit.SGV1, orders.submit.SGV1.2): the
// exact one first, then by name. The repository's own rows before its bases'; a name in several files: those for the API's country,
// then the regional ones, then the nearest repository (all of them when still several).
const MAX_PROCESSING = 12;
function processingFor(path, where) {
  if (!path) return { html: `No API path: type one (e.g. <code>/orders/submit</code>), or an API method the Controller list maps to one.` };
  const list = methodRows('pr', familyFor(where));
  if (!list) return { html: `No Processing list was made yet: pull <code>${esc(where.repo)}</code> in the Repository tab first (Endpoints › Processing).` };
  const codes = countryCodes();
  const code = apiCode();
  const rank = r => Country.folderRank(plainPath(r.file), code, codes);
  const names = beanNamesOf(path);
  const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  for (const bean of names) {
    for (const rows of [list.mine, list.others]) {
      const fits = rows.filter(r => r.component && (r.component.name === bean || r.component.name.startsWith(bean + '.')));
      if (!fits.length) continue;
      const groups = new Map();
      for (const r of fits) groups.set(r.component.name, [...(groups.get(r.component.name) || []), r]);
      const out = [];
      for (const name of [...groups.keys()].sort((a, b) => (a === bean ? -1 : b === bean ? 1 : byText(a, b)))) {
        let hits = [...new Map(groups.get(name).map(r => [`${r.project}/${r.repo}/${r.file}`, r])).values()];
        const low = Math.min(...hits.map(rank));
        hits = hits.filter(r => rank(r) === low);
        const level = Math.min(...hits.map(r => r.level || 0));
        out.push(...hits.filter(r => (r.level || 0) === level));
      }
      return { rows: out.slice(0, MAX_PROCESSING), more: Math.max(0, out.length - MAX_PROCESSING), bean };
    }
  }
  return { html: `No class in Repository › Processing has @Component(${names.map(b => `"${esc(b)}"`).join(' or ')}), from the API path <code>${esc(Java.normaliseApi(path))}</code>.` };
}

// The Controller list of a Controller file made on another branch than the file was pulled from: a sentence saying so, else ''.
function listBranchNote(at) {
  const row = at && controllerRows(at)[0];
  if (!row || !row.ix) return '';
  const listed = row.ix.branch || '';
  const pulled = String(at.ref || '').replace(/^refs\/heads\//, '');
  const name = b => (b ? `branch ${esc(b)}` : 'the default branch');
  return listed === pulled ? '' : ` The Controller list was made on ${name(listed)}, but the file was pulled from ${name(pulled)}: set the Branch of the APIController box, or pull the repository again in the Repository tab.`;
}

// A method's handler in the Controller list, for Java.traceMethod.
function listedHandlers(at) {
  const rows = controllerRows(at);
  return name => (rows.find(r => r.name === name && r.handler) || {}).handler || null;
}

// Puts a Java file in the Command File row of the APIController box (tagged with its repository when it is another one).
// at: { project, repo, path }.
function fillCommandBox(at) {
  const box = parts.find(p => p.key === 'apictl');
  const row = box.files.find(f => f.key === 'command');
  setFileRow(box, row, { file: at.path, project: at.project, repo: at.repo }, '.java');
  refreshBox(box, [row]);
  rememberFilled(box, [row]);
}

// The empty API and Controller Files, found by the API method in the Repository's API File and Controller lists,
// filled in and pulled into `results`. Returns a line of HTML, or ''.
async function addApiController(results, method, conn, controller = null) {
  if (!method || !emptyApictl().length) return '';
  const box = parts.find(p => p.key === 'apictl');
  const where = { project: box.$('project').value.trim(), repo: box.$('repo').value.trim() };
  if (!where.repo) return 'APIController: pick the Project and Repository of the APIController box to look the files up.';
  const list = fillFromLists([method], where, false, controller);
  if (list.noList) return `APIController: no API File or Controller list was made yet: pull <code>${esc(where.repo)}</code> in the Repository tab first, or fill in the files.`;
  const cfgOf = w => ({ ...conn, project: w.project, repo: w.repo, branch: Family.sameRepo(w, where) ? box.ref() : '' });
  results.push(...await Promise.all(list.filled.map(({ f, at }) => fetchFile({ key: f.key, label: f.label, url: at.path, part: box }, cfgOf(at), conn))));
  return list.html;
}

// The message under API (what Pull added): a heading line with the gist of each
// part, and Expand / Hide for the whole text. Hidden at first, then as the user last left it;
// problems (bad) and choices to make (a table) always open.
let findOpen = false;
function showFindResult(html, bad = false) {
  const out = $('find-ep-result');
  const body = document.createElement('div');
  body.innerHTML = html;
  // The gist of a part: its first sentence or clause ("Found /x (GET)", "APIController: …").
  const gist = text => {
    const t = text.replace(/\s+/g, ' ').trim();
    const m = t.match(/^((?:API path|APIController):\s*)?(.*?)(?::\s|;\s|\.(?:\s|$)|$)/);
    return ((m[1] || '') + m[2]).replace(/, the .*$/, '').slice(0, 140);
  };
  const blocks = [...body.childNodes].filter(n => !(n.nodeType === 1 && n.classList.contains('find-route')));
  const lead = blocks.map(n => n.textContent).join('');
  const parts = [lead, ...[...body.querySelectorAll('.find-route')].map(d => d.textContent)].filter(t => t.trim()).map(gist);
  const open = bad || !!body.querySelector('table') || findOpen;
  out.innerHTML = `<details${open ? ' open' : ''}><summary><span class="find-gist">${esc(parts.join(' · '))}</span> <span class="rf-toggle" aria-hidden="true"></span></summary><div class="find-body">${html}</div></details>`;
  out.className = 'find-result' + (bad ? ' bad' : '');
  out.hidden = false;
}
$('find-ep-result').addEventListener('toggle', e => {
  if (e.target.tagName === 'DETAILS' && !$('find-ep-result').classList.contains('bad') && !e.target.querySelector('table')) findOpen = e.target.open;
}, true);

// A new API: the last result no longer applies.
$('api').addEventListener('input', () => { $('find-ep-result').hidden = true; });

// ---- Pull the files and follow API method -> API -> Controller -> Command ----

const FILE_ORDER = ['api', 'controller', 'command', 'validator', 'processing'];
let view = null;  // { files, flows, selected, panes, whole }

// Pulls one file from Bitbucket: c.url is a file URL or a path inside cfg's project and repository.
async function fetchFile(c, cfg, conn) {
  let loc;
  try {
    loc = Loc.resolveLocation(c.url, cfg);
    const off = copyOf(loc);
    if (off && offlineFirst(conn)) return fromCopy(c, loc, off);
    if (offlineFirst(conn)) return { ...c, loc, error: notInCopy(loc, conn), status: 404 };
    let reply;
    try {
      reply = await getFromBitbucket(loc.rawUrl, conn);
    } catch (err) {
      if (off) return fromCopy(c, loc, off, err.message);  // Bitbucket can't be reached
      throw err;
    }
    const problem = Loc.responseProblem(reply,
      `File not found: ${loc.project}/${loc.repo}/${loc.path}${loc.ref ? ` at ${loc.ref}` : ''}.`);
    if (problem) return { ...c, loc, error: problem, status: reply.status };
    return { ...c, loc, content: reply.body };
  } catch (err) {
    return { ...c, loc, error: err.message };
  }
}

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const conn = connection();
  if (!conn.baseUrl || (!offline.repos.size && (!conn.user || !conn.password))) {
    setStatus('');
    showTab('settings');
    setConnStatus(`Fill in the ${!conn.baseUrl ? 'Bitbucket URL' : !conn.user ? 'user ID' : 'password'} to pull files.`, true);
    $(!conn.baseUrl ? ($('conn-url').hidden ? 'conn-url-select' : 'conn-url') : !conn.user ? 'conn-user' : 'conn-pass').focus();
    return;
  }
  clearFilled();
  // An API path: the method mapped to it in the Controller list, whose file fills an empty Controller File.
  const typed = $('api').value.trim();
  let method = isApiPath(typed) ? '' : Java.methodName(typed);
  let via = null;
  let pathNote = '';
  let pathRow = null;
  if (isApiPath(typed)) {
    const found = methodForPath(typed);
    pathNote = found.html;
    if (found.row) {
      ({ via } = found);
      method = found.row.name;
      pathRow = found.row;
      const box = parts.find(p => p.key === 'apictl');
      const ctl = box.files.find(f => f.key === 'controller');
      if (!ctl.name.value.trim() && !ctl.url.value.trim()) {
        setFileRow(box, ctl, { file: found.row.file, project: found.row.project, repo: found.row.repo }, '.java');
        refreshBox(box, [ctl]);
        rememberFilled(box, [ctl]);
      }
    }
  }
  const chosen = parts.flatMap(p => p.fileUrls()).filter(c => c.part.key !== 'repoScan');
  if (pathNote && !method) showFindResult(`<div class="find-route">${pathNote}</div>`, true);
  // An API path no Controller method is mapped to: still traced when the Processing list has its class (Enterprise Trace › Processing).
  const apictlBox = parts.find(p => p.key === 'apictl');
  const processingOnly = !chosen.length && !method && isApiPath(typed) && apictlBox.$('repo').value.trim()
    && !!processingFor(Java.normaliseApi(typed), { project: apictlBox.$('project').value.trim(), repo: apictlBox.$('repo').value.trim() }).rows;
  if (!chosen.length && !method && !processingOnly) {
    $('result').hidden = true;  // the result of the API before no longer applies
    view = null;
    setPulled('', '');
    setStatus(isApiPath(typed) ? 'No method found for this API path (see the message under it).' : 'Type the API method or path, or fill in the API File or Controller File.', true);
    $('api').focus();
    return;
  }
  setStatus(chosen.length ? `Pulling ${chosen.length} file${chosen.length === 1 ? '' : 's'}…` : 'Looking for the API and Controller files…');
  $('go').disabled = true;
  const pull = (c, cfg) => fetchFile(c, cfg, conn);
  try {
    const results = await Promise.all(chosen.map(c => pull(c, c.part.cfg(conn))));
    setStatus('Looking for the API and Controller files…');
    const ctlNote = await addApiController(results, method, conn, pathRow);
    const notes = [pathNote, ctlNote].filter(Boolean);
    if (notes.length) showFindResult(notes.map(n => `<div class="find-route">${n}</div>`).join(''), !method);

    // Second round: the Command classes named by the Controller methods' @CommandHandler or @MultipartHandler. Each is
    // looked for as the file in the Command box, the file in the Controller list, in the Controller's project and
    // repository in the folder = Controller folder - last "api" + processing/impl, and then by its name in the repository and its bases.
    // Those in a folder of the country traced come first, then the regional ones.
    const handlers = {};
    const validators = {};
    let baseHint = '';  // a Command or Validator found in a repository that is not set as a base  // by the name in validator = "…": the file pulled, or its message
    const byKey = Object.fromEntries(results.map(r => [r.key, r]));
    const content = k => (byKey[k] && byKey[k].content != null ? byKey[k].content : null);
    const controller = byKey.controller;
    if (content('controller') != null && controller.loc) {
      const first = Java.traceMethod({ method, api: content('api'), controller: content('controller'), handlerOf: listedHandlers(controller.loc) });
      const names = [...new Set(first.rows.map(r => r.commandHandler && r.commandHandler.command).filter(Boolean))];
      const said = [...new Set(first.rows.map(r => r.commandHandler && r.commandHandler.name).filter(Boolean))];
      if (names.length) setStatus(`Pulling the Command of ${said.join(', ')} named by the Controller's handler…`);
      const at = controller.loc;
      const listed = controllerRows(at);
      const pullAt = w => pull({ key: 'command', label: 'Command', url: w.path, part: parts.find(p => p.key === 'apictl') },
        { ...conn, project: w.project, repo: w.repo, branch: Family.sameRepo(w, at) ? at.ref : '' });
      // Where to look by name: the Controller's repository and its bases, then the repositories of the other files pulled
      // (the API interface is often in the base repository, also when it is not set as Base repository).
      const family = familyFor(at);
      const others = results.filter(r => r.content != null && r.loc && !family.some(f => Family.sameRepo(f, r.loc)))
        .map(r => ({ project: r.loc.project, repo: r.loc.repo })).filter((r, i, all) => all.findIndex(x => Family.sameRepo(x, r)) === i);
      const wider = [...family, ...others];
      const unset = new Set();  // repositories a file was found in that are not set as Base repository
      const lookIn = async (name, kind) => {
        const { files } = await familyFinder(wider, conn, at);
        const h = Loc.handlerFile(files, Family.nameFrom(wider[0], at, at.path), name, commandRank(at.path).rank, kind);
        if (!h || !h.file) return h;
        const w = Family.locate(h.file, wider[0]);
        if (others.some(o => Family.sameRepo(o, w))) unset.add(Family.nameOf(w));
        return { at: w };
      };
      const find = async name => {
        const inBox = results.find(r => r.key === 'command' && r.content != null && r.loc && r.loc.path.split('/').pop() === `${name}.java`);
        if (inBox) return inBox;
        const row = listed.find(r => r.handler && Java.handlerClass(r.handler.handler) === name && commandOf(r));
        const known = row ? commandOf(row) : null;
        const { code, rank } = commandRank(at.path);
        const none = several => ({ key: 'command', label: 'Command', url: `${name}.java`, several: true, error: `${several.length} files fit the handler's Command${row && row.commandBy === 'path' ? ` (@Component("${row.commandBean}"), by the API path)` : row && row.commandBy === 'component' ? ` (@Component("${row.handler.handler}"))` : ` (${name}.java)`}, so none was chosen: ${several.slice(0, 8).map(plainPath).join(', ')}.` });
        const search = () => lookIn(name, 'command');
        if (known && known.several) return none(known.several);
        // For a country, without a list that tells: look at all files of that name before the usual folder.
        const early = code && !(known && known.at) ? await search() : null;
        if (early && early.several) return none(early.several);
        const usual = { project: at.project, repo: at.repo, path: `${Loc.commandPathFrom(at.path)}/${name}.java` };
        const first = await pullAt((known && known.at) || (early && early.at) || usual);
        if (first.status !== 404 || early) return first;
        const hit = await search();
        if (hit && hit.several) return none(hit.several);
        const w = hit && hit.at;
        return w && !(Family.sameRepo(w, first.loc) && w.path === first.loc.path) ? pullAt(w) : first;
      };
      await Promise.all(names.map(async name => { handlers[name] = await find(name); }));
      // Found by the API path (the list's row says so): marked, for the Flow table and the diagram.
      for (const name of names) {
        const row = listed.find(r => r.handler && Java.handlerClass(r.handler.handler) === name && r.commandBy === 'path');
        const got = handlers[name];
        if (row && got && got.loc && !got.error) handlers[name] = { ...got, byPath: { bean: row.commandBean, path: (row.paths || [])[0] || '' } };
      }
      // A Command box file that was not there (an old list): replaced by the one found, or by its message.
      for (let i = results.length - 1; i >= 0; i--) {
        const r = results[i];
        if (r.key === 'command' && r.status === 404 && r.loc && names.some(n => handlers[n] !== r && r.loc.path.endsWith(`/${n}.java`))) results.splice(i, 1);
      }
      // Show where the (first) Command came from in the Command box.
      const shown = names.length && handlers[names[0]];
      if (shown && shown.loc && !results.includes(shown)) fillCommandBox(shown.loc);

      // Third round: the Validators the handlers name (validator = "…"). From the Controller list (validatorOf: by @Component,
      // else by class name with its validator folder first), else by class name in the repository and its bases (Loc.handlerFile,
      // kind 'validator'). They have no box: they are shown in APIController › Validator.
      const vNames = [...new Set(first.rows.map(r => r.commandHandler && r.commandHandler.validator).filter(Boolean))];
      if (vNames.length) setStatus(`Pulling the Validator ${vNames.join(', ')} named by the Controller's handler…`);
      const findV = async name => {
        const cls = Java.handlerClass(name);
        const fail = (error, more = {}) => ({ key: 'validator', label: 'Validator', url: `${cls || name}.java`, error, ...more });
        const row = listed.find(r => r.handler && r.handler.validator === name && r.validatorFiles);
        let hit = row ? validatorOf(row) : null;
        if (!hit && cls) hit = await lookIn(cls, 'validator');
        if (hit && hit.several) return fail(`${hit.several.length} files fit the validator ${name}, so none was chosen: ${hit.several.slice(0, 8).map(plainPath).join(', ')}.`, { several: true });
        if (!hit || !hit.at) return fail(`${name}: no ${cls || name}.java in ${wider.map(r => r.repo).join(', ')}.`);
        return pull({ key: 'validator', label: 'Validator', url: hit.at.path }, { ...conn, project: hit.at.project, repo: hit.at.repo, branch: Family.sameRepo(hit.at, at) ? at.ref : '' });
      };
      await Promise.all(vNames.map(async n => { validators[n] = await findV(n); }));
      if (unset.size) baseHint = ` Found in ${[...unset].join(', ')}, the repository of the API file: set ${[...unset].length === 1 ? 'it' : 'them'} as Base repository of ${at.repo} in the Repository tab, so that its lists are used too.`;
    }

    // The Processing class of the API path (Enterprise Trace › Processing): by the path typed, else by the path the Controller list
    // gives the method. The file pulled for the Command is used again when it is the same.
    const extra = [];
    const processing = await (async () => {
      const box = parts.find(p => p.key === 'apictl');
      const where = { project: box.$('project').value.trim(), repo: box.$('repo').value.trim() };
      const ctl = byKey.controller;
      const ctlRow = !isApiPath(typed) && method && ctl && ctl.loc ? controllerRows(ctl.loc).find(r => r.name === method) : null;
      const path = isApiPath(typed) ? Java.normaliseApi(typed) : (ctlRow && (ctlRow.paths || [])[0]) || '';
      if (!where.repo) return { path, html: 'Pick the Project and Repository of the APIController box to look up the Processing class.' };
      const found = { ...processingFor(path, where), path, fromMethod: !isApiPath(typed) && !!path };
      if (!found.rows) return found;
      setStatus(`Pulling the Processing class${found.rows.length === 1 ? '' : 'es'} of ${path}…`);
      // A name in two files gets the file in its tab's label.
      const count = new Map();
      for (const r of found.rows) count.set(r.component.name, (count.get(r.component.name) || 0) + 1);
      const items = await Promise.all(found.rows.map(async r => {
        const same = Object.values(handlers).find(h => h && h.loc && h.content != null && Family.sameRepo(h.loc, r) && h.loc.path === r.file);
        const file = same ? { ...same, key: 'processing', label: 'Processing' }
          : await pull({ key: 'processing', label: 'Processing', url: r.file }, { ...conn, project: r.project, repo: r.repo, branch: Family.sameRepo(r, where) ? box.ref() : '' });
        if (!same) extra.push(file);
        const methods = file.content != null ? Java.findMethods(file.content).filter(m => m.name === PROCESSING_METHOD) : [];
        const tab = r.component.name + (count.get(r.component.name) > 1 ? ` · ${r.file.split('/').pop()}` : '');
        return { row: r, name: r.component.name, tab, file, ranges: methods.map(m => [m.startLine, m.endLine]), marks: methods.map(m => m.declLine) };
      }));
      // The services each execute() calls, followed to their class and method (a tab each, after its Processing class).
      const counted = new Set(extra.map(x => x.loc && `${x.loc.project}/${x.loc.repo}/${x.loc.path}`));
      for (const it of items) {
        if (it.file.content == null) continue;
        setStatus(`Following the services ${it.name} calls…`);
        const s = await serviceTargets(it, where, box.ref(), conn, pull);
        it.services = s.list;
        it.serviceNotes = s.notes;
        for (const x of s.list) {
          const id = x.file.loc && `${x.file.loc.project}/${x.file.loc.repo}/${x.file.loc.path}`;
          if (id && !counted.has(id)) { counted.add(id); extra.push(x.file); }
        }
      }
      return { ...found, items };
    })();

    const all = [...results, ...Object.values(handlers).filter(h => !results.includes(h)), ...Object.values(validators), ...extra];
    const ok = all.filter(r => r.content != null);
    if (ok.some(r => !r.offline)) loggedIn = true;
    if (all.some(r => r.status === 401)) loggedIn = false;
    updateState();
    render(results, method, handlers, validators, via, processing);
    const failed = all.filter(r => r.error);
    if (!all.length) setStatus('Nothing pulled: no API or Controller file was filled in or found for this method (see the message under it).', true);
    else setStatus(copyNote(all) + (failed.length
      ? `Pulled ${ok.length} of ${all.length} files. ${failed.map(r => `${r.label}: ${r.error}`).join(' ')}`
      : `Pulled ${ok.length} file${ok.length === 1 ? '' : 's'}.`) + baseHint, failed.length > 0);
    // The results are in Results: it opens (Source keeps the status and how the files were found).
    setPulled(typed, $('status').textContent, failed.length > 0 || !all.length, ok.length);
    if (all.length) showTraceTab('pulled');
  } finally {
    $('go').disabled = false;
  }
});

// handlers, validators: the Command and Validator files pulled for the handlers, by name. via: how an API path led to the
// method ({ path, http, match }), or null.
function render(results, method, handlers = {}, validators = {}, via = null, processing = null) {
  const files = Object.fromEntries(results.map(r => [r.key, r]));
  const src = k => (files[k] && files[k].content != null ? files[k].content : null);
  const flows = Java.traceMethod({
    method, api: src('api'), controller: src('controller'), command: src('command'),
    handlerOf: listedHandlers(files.controller && files.controller.loc),
  });
  // A Controller method's @CommandHandler(command = "X") (or @MultipartHandler) names the row's Command class, pulled as
  // X.java: it replaces the calls found into the Command box's file.
  for (const r of flows.rows) {
    const h = r.commandHandler;
    const file = h && handlers[h.command];
    if (!file) continue;
    // The class of the file found (by @Component it can differ from the name: orders.submit -> OrderSubmitCommand).
    const cmdCls = file.loc ? file.loc.path.split('/').pop().replace(/\.java$/i, '') : h.command;
    const classLine = file.content != null
      ? file.content.split(/\r?\n/).findIndex(l => new RegExp(`\\b(class|interface|record|enum)\\s+${cmdCls}\\b`).test(l)) + 1 || 1
      : 1;
    r.commandAuto = { ...file, handler: h, classLine };
    r.command = [];
    r.edges = r.edges.filter(e => e.to.layer !== 'command');
    r.edges.push({
      from: { layer: 'controller', name: h.method, declLine: h.declLine },
      to: { layer: 'command', name: h.command, declLine: `class-${h.command}`, label: cmdCls, refLine: classLine },
      kind: 'call',
      call: file.byPath ? `API path ${file.byPath.path} = @Component("${file.byPath.bean}")` : `@${h.kind}Handler(${h.kind === 'Command' ? 'command' : 'handler'} = "${h.name}"${h.validator ? `, validator = "${h.validator}"` : ''})`,
    });
  }
  // The handler's validator = "X": the Validator class, pulled as X.java (or the file its list row gives).
  for (const r of flows.rows) {
    const h = r.commandHandler;
    const file = h && h.validator && validators[h.validator];
    if (!file) continue;
    const cls = Java.handlerClass(h.validator);
    const classLine = file.content != null
      ? file.content.split(/\r?\n/).findIndex(l => new RegExp(`\\b(class|interface|record|enum)\\s+${cls}\\b`).test(l)) + 1 || 1
      : 1;
    r.validatorAuto = { ...file, handler: h, name: h.validator, cls, classLine };
    r.edges.push({
      from: { layer: 'controller', name: h.method, declLine: h.declLine },
      to: { layer: 'validator', name: cls, declLine: `class-${cls}`, label: cls, refLine: classLine },
      kind: 'call',
      call: `validator = "${h.validator}"`,
    });
  }
  const codes = countryCodes();
  const code = apiCode();
  const graph = Diagram.methodGraph({ rows: flows.rows, method });
  view = { files, flows, graph, method, code, selected: 0, panes: {}, whole: {}, processing };
  $('result').hidden = false;
  showEc(store.get('ecTab') || 'process');
  // Only a Processing class (an API path no Controller method is mapped to): its tab.
  if (!flows.rows.length && processing && processing.items) showEc('processing');

  const none = '<span class="none">—</span>';
  const notPulled = '<span class="none">not pulled</span>';
  const names = list => list.map(m => `${esc(m.name)}()`).join(', ') || none;
  const ofCountry = k => (files[k].loc && Country.ofFolder(files[k].loc.path, codes) ? ` ${folderTag(files[k].loc.path, code)}` : '');
  // A method found in a file: its class and line.
  const inFile = (k, list) => (list.length ? list.map(m => `<code>${esc(flows.classes[k] || '')}</code> <small>line ${m.declLine}</small>`).join('<br>') + ofCountry(k) : none);
  // The Command: the class named by the Controller's handler (with its validator), else the calls found.
  const commandCell = r => {
    if (r.commandAuto) {
      const h = r.commandAuto.handler;
      // The class of the file found (by @Component it can differ from the name: orders.submit -> OrderSubmitCommand).
      const cls = r.commandAuto.loc ? r.commandAuto.loc.path.split('/').pop().replace(/\.java$/i, '') : h.command;
      const by = r.commandAuto.byPath;
      const how = by ? (h.byPath ? `by API path: @Component <code>${esc(by.bean)}</code>` : `@${h.kind}Handler <code>${esc(h.name)}</code>, by API path: @Component <code>${esc(by.bean)}</code>`)
        : `@${h.kind}Handler${h.name === cls ? '' : ` <code>${esc(h.name)}</code>`}`;
      return `<code>${esc(cls)}</code>${r.commandAuto.error ? ` <span class="none">(${r.commandAuto.several ? 'several files' : 'not found'})</span>` : ''}${r.commandAuto.loc ? ` ${folderTag(r.commandAuto.loc.path, code)}`.trimEnd() : ''} <small>(${how})</small>`;
    }
    return src('command') != null ? names(r.command) : notPulled;
  };
  // The Validator the handler names, with where it was found.
  const validatorCell = r => {
    const h = r.commandHandler;
    if (!h || !h.validator) return none;
    const v = r.validatorAuto;
    return `<code>${esc(Java.handlerClass(h.validator) || h.validator)}</code>${v && v.error ? ` <span class="none" title="${esc(v.error)}">(${v.several ? 'several files' : 'not found'})</span>` : ''}${v && v.loc ? ` ${folderTag(v.loc.path, code)}`.trimEnd() : ''}${Java.handlerClass(h.validator) === h.validator ? '' : ` <small>(validator = <code>${esc(h.validator)}</code>)</small>`}`;
  };
  // How an API path led to the method: its mapping, and the kind of match.
  const viaCell = r => (via && r.name === method ? `<br><small>${esc((via.http || []).join(', ') || 'any')} <code>${esc(via.path)}</code> · ${via.match === 'exact' ? 'exact match' : 'matches the end'}</small>` : '');
  $('flow').querySelector('tbody').innerHTML = flows.rows.map((r, i) => `
    <tr data-row="${i}" tabindex="0">
      <td><code>${esc(r.name)}()</code>${viaCell(r)}</td>
      <td>${src('api') != null ? inFile('api', r.api) : notPulled}</td>
      <td>${src('controller') != null ? inFile('controller', r.controller) : notPulled}</td>
      <td>${commandCell(r)}</td>
      <td>${validatorCell(r)}</td>
    </tr>`).join('') ||
    `<tr><td colspan="5" class="none">${src('api') == null && src('controller') == null ? 'No API or Controller file was pulled.' : method ? `No method ${esc(method)}() in the API or Controller file.${listBranchNote(files.controller && files.controller.loc)}` : 'No methods found in the API or Controller file.'}</td></tr>`;

  const linked = flows.rows.filter(r => r.command.length || r.commandAuto).length;
  $('flow-state').textContent = flows.rows.length ? `${flows.rows.length} row${flows.rows.length === 1 ? '' : 's'}, ${linked} with a Command` : '';
  $('flow-state').className = 'state' + (linked ? ' ok' : '');
  const notes = [];
  if (!method && flows.rows.length) notes.push(`No API method given: listing every method of the ${src('api') != null ? 'API' : 'Controller'} file.`);
  if (method && src('api') != null && src('controller') != null && flows.rows.length) {
    const r = flows.rows[0];
    if (!r.api.length) notes.push(`No ${method}() in the API file.`);
    if (!r.controller.length) notes.push(`No ${method}() in the Controller file.`);
  }
  if (flows.classes.command && flows.rows.length && !flows.rows.some(r => r.command.length || r.commandAuto)) {
    notes.push(`No calls to ${flows.classes.command} were found in the Controller methods.`);
  }
  $('flow-note').textContent = notes.join(' ');
  $('flow-note').hidden = !notes.length;

  // Each code pane goes in its slot in the sub-tabs (API, Controller, Command).
  for (const slot of document.querySelectorAll('#result .ec-slot')) slot.innerHTML = '';
  for (const key of FILE_ORDER) {
    if (key === 'processing') continue;  // below: a tab each
    if (!files[key] && !(key === 'command' && flows.rows.some(r => r.commandAuto)) && !(key === 'validator' && flows.rows.some(r => r.validatorAuto))) continue;
    const pane = $('pane-template').content.firstElementChild.cloneNode(true);
    pane.dataset.pane = key;
    $('slot-' + key).append(pane);
    view.panes[key] = pane;
  }
  drawProcessingTabs(processing, code);
  select(0);
}

// Processing: a tab and a pane for each class (the bean name's and its variants'); without one, why (no path, no list, no such @Component).
// Each class is followed by a tab for each service method its execute() calls (→ OrderServiceV11Impl.save()).
function drawProcessingTabs(processing, code) {
  const items = (processing && processing.items) || [];
  const entries = [];
  items.forEach((it, i) => {
    const tag = folderTag(plainPath(it.row.file), code);
    entries.push({ sub: `p${i}`, pane: `processing:${i}`, title: plainPath(it.row.file), label: esc(it.tab) + (tag ? ' ' + tag : '') });
    (it.services || []).forEach((s, k) => entries.push({ sub: `p${i}s${k}`, pane: `service:${i}:${k}`, title: `${s.how}: ${s.file.loc ? s.file.loc.path : ''}`,
      label: `<span class="svc-arrow" aria-hidden="true">→</span> ${esc(s.tab)}${s.from !== s.cls ? ` <small title="Inherited: the code is in ${esc(s.from)}">· ${esc(s.from)}</small>` : ''}` }));
  });
  const keys = entries.length ? entries.map(e => e.sub) : ['none'];
  EC_SUBS.processing = keys;
  const tabs = $('processing-tabs');
  tabs.hidden = entries.length < 2;
  tabs.innerHTML = entries.map(e => `<button type="button" class="subtab subsubtab" role="tab" data-ecsub="${e.sub}" aria-controls="ec-processing-${e.sub}" aria-selected="false" tabindex="-1" title="${esc(e.title)}">${e.label}</button>`).join('');
  $('processing-panels').innerHTML = entries.length
    ? entries.map(e => `<div class="ec-subsub" id="ec-processing-${e.sub}" data-ecsub="${e.sub}" role="tabpanel"><div class="ec-slot" id="slot-processing-${e.sub}"></div></div>`).join('')
    : `<div class="ec-subsub" id="ec-processing-none" data-ecsub="none" role="tabpanel"><p class="note ec-empty" id="processing-empty"></p></div>`;
  if (!items.length) $('processing-empty').innerHTML = (processing && processing.html) || 'No Processing class was looked up.';
  for (const e of entries) {
    const pane = $('pane-template').content.firstElementChild.cloneNode(true);
    pane.dataset.pane = e.pane;
    $(`slot-processing-${e.sub}`).append(pane);
    view.panes[e.pane] = pane;
  }
  const note = processing && processing.more ? `<p class="note">${processing.more} more class${processing.more === 1 ? '' : 'es'} fit; only the first ${MAX_PROCESSING} are shown.</p>` : '';
  $('processing-more').innerHTML = note;
  $('processing-more').hidden = !note;
  // The first class unless another one was open.
  if (!$('ec-processing').hidden) showEc('processing', keys.includes(store.get('ecSub.processing')) ? store.get('ecSub.processing') : keys[0]);
}

// ---- Enterprise Trace results in sub-tabs: Process (Diagram, Flow), APIController (API, Controller, Command).
// The choices are remembered in this browser. ----

// processing: a tab per class found (p0, p1, …; drawProcessingTabs), 'none' without one.
const EC_SUBS = { process: ['diagram', 'flow'], apictl: ['api', 'controller', 'command', 'validator'], processing: ['none'] };
// Where each code pane is: [sub-tab, sub-sub-tab].
const PANE_TAB = { api: ['apictl', 'api'], controller: ['apictl', 'controller'], command: ['apictl', 'command'], validator: ['apictl', 'validator'] };

function showEc(sub, subsub, focus = false) {
  if (!EC_SUBS[sub]) sub = 'process';
  if (!EC_SUBS[sub].includes(subsub)) subsub = store.get('ecSub.' + sub) || EC_SUBS[sub][0];
  if (!EC_SUBS[sub].includes(subsub)) subsub = EC_SUBS[sub][0];
  for (const b of document.querySelectorAll('#ec-tabs [data-ec]')) {
    const on = b.dataset.ec === sub;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  }
  for (const p of document.querySelectorAll('#result .ec-sub')) p.hidden = p.dataset.ec !== sub;
  const panel = $('ec-' + sub);
  for (const b of panel.querySelectorAll('[data-ecsub][role=tab]')) {
    const on = b.dataset.ecsub === subsub;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  for (const p of panel.querySelectorAll('.ec-subsub')) p.hidden = p.dataset.ecsub !== subsub;
  store.set('ecTab', sub);
  store.set('ecSub.' + sub, subsub);
}

// Shows the tab that holds a code pane (for links that jump to code).
function revealPane(key) {
  const t = PANE_TAB[key];
  if (t) showEc(t[0], t[1]);
}

$('result').addEventListener('click', e => {
  const top = e.target.closest('#ec-tabs [data-ec]');
  if (top) { showEc(top.dataset.ec); return; }
  const sub = e.target.closest('.ec-sub [data-ecsub][role=tab]');
  if (sub) showEc(sub.closest('.ec-sub').dataset.ec, sub.dataset.ecsub);
});
// Arrow keys move along a tab bar, as in the main tabs.
$('result').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const tab = e.target.closest('[role=tab][data-ec], [role=tab][data-ecsub]');
  if (!tab) return;
  e.preventDefault();
  const step = e.key === 'ArrowRight' ? 1 : -1;
  if (tab.dataset.ec) {
    const keys = Object.keys(EC_SUBS);
    showEc(keys[(keys.indexOf(tab.dataset.ec) + step + keys.length) % keys.length], undefined, true);
  } else {
    const sub = tab.closest('.ec-sub').dataset.ec;
    const keys = EC_SUBS[sub];
    const next = keys[(keys.indexOf(tab.dataset.ecsub) + step + keys.length) % keys.length];
    showEc(sub, next);
    $('ec-' + sub).querySelector(`[data-ecsub="${next}"][role=tab]`).focus();
  }
});

function select(i) {
  if (!view) return;
  view.selected = i;
  view.whole = {};
  for (const tr of $('flow').querySelectorAll('tbody tr[data-row]')) tr.classList.toggle('sel', Number(tr.dataset.row) === i);
  for (const key of Object.keys(view.panes)) drawPane(key);
  drawDiagram();
}

// Shows a line in a code pane (the whole file if the line is outside the found sections) and flashes it.
function jumpTo(key, line) {
  const pane = view.panes[key];
  if (!pane) return;
  revealPane(key);
  view.whole[key] = false;
  const { ranges } = rowParts(key, view.flows.rows[view.selected]);
  if (ranges.length && !ranges.some(([s, e]) => s <= line && line <= e)) view.whole[key] = true;
  drawPane(key);
  pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const el = pane.querySelector(`.ln[data-n="${line}"]`);
  if (el) {
    pane.querySelector('.pane-code').scrollTop = el.offsetTop - 40;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1200);
  }
}
// The process diagram, with the selected row's path highlighted.
function drawDiagram() {
  const { graph, flows, files } = view;
  if (!graph.nodes.length) {
    const pulled = ['api', 'controller'].some(k => files[k] && files[k].content != null);
    $('diagram').innerHTML = `<p class="diagram-empty">Nothing to draw: ${pulled
      ? (view.method ? `no method ${esc(view.method)}() in the API or Controller file.` : 'no methods found.') : 'no API or Controller file was pulled.'}</p>`;
    $('diagram-state').textContent = '';
    return;
  }
  const lanes = {
    api: flows.classes.api, controller: flows.classes.controller,
    // The Command classes named by @CommandHandler, else the Command box's class.
    command: [...new Set(flows.rows.filter(r => r.commandAuto).map(r => (r.commandAuto.loc ? r.commandAuto.loc.path.split('/').pop().replace(/\.java$/i, '') : r.commandAuto.handler.command)))].join(', ') || flows.classes.command,
    validator: [...new Set(flows.rows.filter(r => r.validatorAuto).map(r => r.validatorAuto.cls))].join(', '),
  };
  $('diagram').innerHTML = Diagram.toSvg(graph, { lanes, selected: flows.rows.length > 1 ? view.selected : null });
  const row = flows.rows[view.selected];
  $('diagram-state').textContent = flows.rows.length > 1 && row
    ? `highlighted: ${row.name}() (select another row in Flow, or click a box)`
    : '';
}

// Clicking a box selects its row (unless it is already on the selected path) and shows its code.
function openNode(node) {
  const rows = node.dataset.rows.split(',').map(Number);
  if (!rows.includes(view.selected)) select(rows[0]);
  jumpTo(node.dataset.pane, Number(node.dataset.line));
}
$('diagram').addEventListener('click', e => {
  const node = e.target.closest('.dg-node[data-pane]');
  if (node && view) openNode(node);
});
$('diagram').addEventListener('keydown', e => {
  const node = e.target.closest('.dg-node[data-pane]');
  if (node && view && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openNode(node); }
});

// Merges [start, end] ranges that overlap or touch.
function mergeRanges(list) {
  const out = [];
  for (const [s, e] of list.sort((a, b) => a[0] - b[0])) {
    const prev = out[out.length - 1];
    if (prev && s <= prev[1] + 1) prev[1] = Math.max(prev[1], e);
    else out.push([s, e]);
  }
  return out;
}

// The line ranges and highlighted lines of a row in one pane.
function rowParts(key, row) {
  // Processing: its execute() method (the same for every row: it is found by the API path).
  if (isItemPane(key)) { const it = paneItem(key); return { ranges: (it && it.ranges) || [], marks: (it && it.marks) || [] }; }
  if (!row) return { ranges: [], marks: [] };
  // A Command named by @CommandHandler: the whole class, its declaration marked.
  if (key === 'command' && row.commandAuto) return { ranges: [], marks: [row.commandAuto.classLine] };
  if (key === 'validator') return { ranges: [], marks: row.validatorAuto ? [row.validatorAuto.classLine] : [] };
  const found = (row[key] || []).filter(Boolean);
  const ranges = [];
  for (const [s, e] of found.map(m => [m.startLine, m.endLine]).sort((a, b) => a[0] - b[0])) {
    const prev = ranges[ranges.length - 1];
    if (prev && s <= prev[1] + 1) prev[1] = Math.max(prev[1], e);
    else ranges.push([s, e]);
  }
  // Also mark the Command calls where they are.
  const marks = found.map(m => m.declLine)
    .concat(key === row.commandFrom ? row.commandCallLines : [])
    .concat(key === 'controller' && row.commandAuto ? [row.commandAuto.handler.line] : []);
  return { ranges, marks };
}

// The class of a Processing pane (processing:<i>), or the service method its execute() calls (service:<i>:<k>).
const isItemPane = key => /^(processing|service):/.test(key);
function paneItem(key) {
  const [kind, i, k] = key.split(':');
  const it = view.processing && view.processing.items && view.processing.items[Number(i)];
  if (kind === 'processing') return it || null;
  return (kind === 'service' && it && it.services && it.services[Number(k)]) || null;
}
// The file a pane shows for the selected row: the Command named by its @CommandHandler, if any.
function paneFile(key) {
  const row = view.flows.rows[view.selected];
  if (isItemPane(key)) { const it = paneItem(key); return it && it.file; }
  if (key === 'command' && row && row.commandAuto) return row.commandAuto;
  if (key === 'validator') return row && row.validatorAuto ? { ...row.validatorAuto, label: 'Validator' } : null;
  return view.files[key];
}

function drawPane(key) {
  const f = paneFile(key);
  const pane = view.panes[key];
  const q = cls => pane.querySelector('.' + cls);
  if (!f) {
    // Only @CommandHandler Commands (or Validators) were pulled, and this row has none.
    q('pane-label').textContent = key === 'validator' ? 'Validator' : 'Command';
    q('pane-file').textContent = '—';
    q('pane-where').textContent = '';
    q('pane-open').hidden = true;
    q('pane-msg').textContent = key === 'validator' ? 'The handler of this row\'s Controller method names no validator.' : 'The Controller method of this row has no @CommandHandler.';
    q('pane-msg').className = 'pane-msg note';
    q('pane-msg').hidden = false;
    q('pane-code').innerHTML = '';
    q('pane-toggle').hidden = true;
    q('pane-copy').hidden = true;
    q('pane-comments').hidden = true;
    drawLogic(pane, null);
    return;
  }
  q('pane-label').textContent = f.label;
  q('pane-file').textContent = f.loc ? f.loc.path.split('/').pop() : f.url;
  q('pane-where').textContent = f.loc ? `${f.loc.project}/${f.loc.repo}${f.loc.ref ? ` @ ${f.loc.ref.replace(/^refs\/heads\//, '')}` : ''} · ${f.loc.path}` : '';
  q('pane-open').hidden = !f.loc;
  if (f.loc) q('pane-open').href = f.loc.browseUrl;
  const msg = q('pane-msg');

  if (f.error) {
    msg.textContent = f.error;
    msg.className = 'pane-msg note error';
    msg.hidden = false;
    q('pane-code').innerHTML = '';
    q('pane-toggle').hidden = true;
    q('pane-copy').hidden = true;
    q('pane-comments').hidden = true;
    drawLogic(pane, null);
    return;
  }

  const row = view.flows.rows[view.selected];
  const { ranges, marks } = rowParts(key, row);
  const whole = view.whole[key] || !ranges.length;
  msg.className = 'pane-msg note';
  const pr = view.processing;
  const it = isItemPane(key) ? paneItem(key) : null;
  const followed = it && !it.call && it.serviceNotes && it.serviceNotes.length ? ` Not followed: ${it.serviceNotes.join('; ')}.` : '';
  msg.textContent = it && it.call
    ? `Called by ${it.parent}'s ${PROCESSING_METHOD}() at line ${it.calls.map(c => c.line).join(', ')}: ${it.call.var}.${it.method}(), ${it.call.var} being ${it.how}` +
      `${it.call.via === 'lookup' ? ` (looked up at line ${it.call.at})` : ' (an injected field)'}: ${it.cls}${it.from !== it.cls ? `, which inherits ${it.method}() from ${it.from}` : ''}.`
    : it
    ? `From the API path ${pr.path}${pr.fromMethod ? ` (the mapping of ${view.method}() in the Controller list)` : ''}: the class with @Component("${it.name}")${it.name === pr.bean ? '' : `, a variant of ${pr.bean}`}${pr.items.length > 1 ? ` (${pr.items.indexOf(it) + 1} of ${pr.items.length}${pr.more ? '+' : ''})` : ''}${ranges.length ? `, its ${PROCESSING_METHOD}() method` : `. It has no ${PROCESSING_METHOD}() method: the whole class`}.${followed}`
    : key === 'command' && row && row.commandAuto
    ? `From @${row.commandAuto.handler.kind}Handler on ${row.commandAuto.handler.method}() in the Controller${row.commandAuto.handler.validator ? ` (validator ${row.commandAuto.handler.validator})` : ''}: the whole class.`
    : key === 'validator' && row && row.validatorAuto
      ? `From validator = "${row.validatorAuto.name}" of @${row.validatorAuto.handler.kind}Handler on ${row.validatorAuto.handler.method}() in the Controller: the whole class.`
    : ranges.length ? ''
    : row ? `No ${f.label} method for this row: showing the whole file.` : '';
  msg.hidden = !msg.textContent;
  const lines = f.content.split(/\r?\n/);
  const markSet = new Set(marks);
  // Processing: what execute() does, and (Comments ticked) a comment above each of its lines.
  const notes = it ? processingNotes(it, f) : null;
  drawLogic(pane, notes);
  const commented = !!notes && commentsOn();
  q('pane-comments').hidden = !notes;
  q('pane-comments').querySelector('input').checked = commentsOn();
  const note = n => (commented && notes.comments.has(n) ? `<span class="ln ln-note" data-n="">${esc((lines[n - 1].match(/^\s*/) || [''])[0])}// ${esc(notes.comments.get(n))}</span>` : '');
  const line = n => `${note(n)}<span class="ln${markSet.has(n) ? ' match' : ''}" data-n="${n}">${esc(lines[n - 1]) || ' '}</span>`;
  const range = (s, e) => Array.from({ length: e - s + 1 }, (_, i) => line(s + i)).join('');
  q('pane-code').innerHTML = whole ? range(1, lines.length) : ranges.map(([s, e]) => range(s, e)).join('<span class="gap">⋯</span>');
  q('pane-code').scrollTop = 0;
  q('pane-toggle').hidden = !ranges.length;
  q('pane-toggle').textContent = whole ? 'Show found section only' : 'Show whole file';
  q('pane-copy').hidden = false;
  // Scroll the whole file to the first highlighted line.
  if (whole && marks.length) {
    const el = q('pane-code').querySelector(`[data-n="${Math.min(...marks)}"]`);
    if (el) q('pane-code').scrollTop = el.offsetTop - 40;
  }
}

// The text a pane shows: its found sections, or the whole file; with the comments when they are shown.
function shownText(key) {
  const f = paneFile(key);
  const { ranges } = rowParts(key, view.flows.rows[view.selected]);
  const lines = f.content.split(/\r?\n/);
  const it = isItemPane(key) ? paneItem(key) : null;
  const notes = it && commentsOn() ? processingNotes(it, f) : null;
  const withNote = (l, i) => (notes && notes.comments.has(i + 1) ? `${(l.match(/^\s*/) || [''])[0]}// ${notes.comments.get(i + 1)}\n${l}` : l);
  const shown = lines.map(withNote);
  if (view.whole[key] || !ranges.length) return shown.join('\n');
  return ranges.map(([s, e]) => shown.slice(s - 1, e).join('\n')).join('\n\n');
}

// ---- Enterprise Trace › Processing: the services execute() calls (Logic.serviceCalls), each followed to its class: the bean name
// read with the constants (getService(TradeService.BEAN_ID) -> "TradeService", also from the interface's file), the class with
// that @Service (or @Component) name among the classes of that type in the repository and its bases; by type (getBean(X.class), a
// field with no @Qualifier): the only one, else the one whose bean name is the variable's. The classes of a type are looked for
// among the files with its name in theirs (TradeService: TradeServiceImpl, TradeServiceV1Impl, …; at most 40). The method
// called: in that class, else in its nearest parent class that has it (inherited). { list, notes }: list, a tab each; notes, why
// one was not followed. ----
const MAX_SERVICE_FILES = 40;
async function serviceTargets(it, where, ref, conn, pullFile) {
  const f = it.file;
  const none = { list: [], notes: [] };
  if (!f || f.content == null) return none;
  const info = Layers.javaClass(f.content);
  const fields = info ? info.injects.filter(x => !x.many).map(x => ({ name: x.name, type: x.type, qualifier: x.qualifier })) : [];
  const calls = Logic.serviceCalls(f.content, PROCESSING_METHOD, fields);
  if (!calls.length) return none;
  const row = it.row;
  const family = familyFor(row);
  const { files } = await familyFinder(family, conn);
  const home = Family.nameFrom(family[0], row, row.file);
  const pulled = new Map([[home, f]]);
  const fetch = p => {
    if (!pulled.has(p)) {
      const w = Family.locate(p, family[0]);
      pulled.set(p, pullFile({ key: 'service', label: 'Service', url: w.path }, { ...conn, project: w.project, repo: w.repo, branch: Family.sameRepo(w, where) ? ref : '' }));
    }
    return Promise.resolve(pulled.get(p));
  };
  const mapper = Mappings.createMapper({ files, read: async p => { const r = await fetch(p); return r && r.content != null ? r.content : null; } });
  const byType = new Map();
  const classesOf = type => {
    if (!byType.has(type)) byType.set(type, (async () => {
      const word = type.replace(/^I(?=[A-Z][a-z])/, '');
      const cands = files.filter(p => /\.java$/i.test(p) && !Loc.isTestFile(p) && p.split('/').pop().slice(0, -5).includes(word)).slice(0, MAX_SERVICE_FILES);
      const facts = [];
      for (let i = 0; i < cands.length; i += LIST_PARALLEL) facts.push(...await Promise.all(cands.slice(i, i + LIST_PARALLEL).map(p => mapper.serviceOf(p).catch(() => null))));
      return cands.map((path, i) => ({ path, s: facts[i] }))
        .filter(x => x.s && x.s.kind === 'class' && x.s.component && (x.s.cls === type || x.s.parents.some(p => p.cls.split('.').pop() === type)));
    })());
    return byType.get(type);
  };
  const list = [], notes = [];
  for (const c of calls) {
    const classes = await classesOf(c.type);
    let target = null, how = '';
    if (c.bean) {
      const name = await mapper.valueIn(home, c.bean).catch(() => null);
      if (name == null || hasUnknown(name)) { notes.push(`${c.var} (${c.type}): a constant in ${c.bean} is not in the repository (nor its bases)`); continue; }
      target = classes.find(x => x.s.component.name === name);
      how = `the bean "${name}"${c.bean !== JSON.stringify(name) ? ` (${c.bean})` : ''}`;
      if (!target) { notes.push(`${c.var} (${c.type}): no ${c.type} class${classes.length ? ` (of ${classes.map(x => x.s.cls).join(', ')})` : ''} has the bean name "${name}"`); continue; }
    } else {
      target = classes.length === 1 ? classes[0] : classes.find(x => x.s.component.name === c.var);
      how = classes.length === 1 ? `the only ${c.type} class` : `the bean named as the ${c.via === 'field' ? 'field' : 'variable'} ${c.var}`;
      if (!target) { notes.push(classes.length ? `${c.var} (${c.type}): ${classes.length} classes fit (${classes.map(x => x.s.cls).join(', ')}), none is named ${c.var}` : `${c.var} (${c.type}): no ${c.type} class with @Service or @Component is in the repository (nor its bases)`); continue; }
    }
    for (const method of [...new Set(c.calls.map(x => x.method))]) {
      let at = null;
      for (const p of [{ path: target.path, cls: target.s.cls }, ...target.s.parents.filter(x => x.kind === 'class')]) {
        const file = await fetch(p.path);
        const ms = file && file.content != null ? Java.findMethods(file.content).filter(m => m.name === method) : [];
        if (ms.length) { at = { file, cls: p.cls, ms }; break; }
      }
      const tab = `${target.s.cls}.${method}()`;
      if (!at) { notes.push(`${tab}: not in ${target.s.cls} nor its parent classes in the repository`); continue; }
      if (list.some(x => x.tab === tab)) continue;
      list.push({ call: c, calls: c.calls.filter(x => x.method === method), method, tab, name: tab, parent: it.name, cls: target.s.cls, from: at.cls,
        beanName: target.s.component.name, how, file: { ...at.file, key: 'service', label: 'Service' },
        ranges: at.ms.map(m => [m.startLine, m.endLine]), marks: at.ms.map(m => m.declLine) });
    }
  }
  return { list, notes };
}

// ---- Processing: what its execute() does (Logic.lineComments: a summary, the rules, a comment for each line) ----
const commentsOn = () => store.get('paneComments') !== 'no';
// A Processing class: the lines that look up or call a service it was followed to say so (→ OrderServiceV11Impl.save()).
// A service method: its own comments.
function processingNotes(it, f) {
  if (!f || f.content == null) return null;
  if (it.notes === undefined) {
    it.notes = Logic.lineComments(f.content, it.method || PROCESSING_METHOD);
    if (it.notes && it.services && it.services.length) {
      const c = it.notes.comments;
      for (const s of it.services) {
        if (s.call.at) c.set(s.call.at, `Gets the ${s.call.type} bean "${s.beanName}"${s.call.bean && s.call.bean !== JSON.stringify(s.beanName) ? ` (${s.call.bean})` : ''}: ${s.cls}; keeps it as ${s.call.var}`);
        for (const x of s.calls) c.set(x.line, `${c.has(x.line) ? c.get(x.line) + ' ' : ''}→ ${s.cls}.${s.method}()${s.from !== s.cls ? ` (inherited from ${s.from})` : ''}, see its tab`);
      }
      it.notes.followed = true;
    }
  }
  return it.notes;
}
function drawLogic(pane, notes) {
  let box = pane.querySelector('.pane-logic');
  if (!box) {
    box = document.createElement('div');
    box.className = 'pane-logic';
    pane.querySelector('.pane-code').before(box);
  }
  const m = notes && notes.methods[0];
  box.hidden = !m;
  if (!m) { box.innerHTML = ''; return; }
  const ruleHtml = r => `<li>${esc(r.full)} <button type="button" class="logic-line" data-line="${r.line}" title="Go to that line">line ${r.line}</button></li>`;
  const first = m.rules.slice(0, Logic.MAX_RULES), more = m.rules.slice(Logic.MAX_RULES);
  box.innerHTML = `<p class="logic-summary">${esc(m.summary)}</p>` +
    (m.rules.length ? `<ul>${first.map(ruleHtml).join('')}</ul>` : '') +
    (more.length ? `<details><summary>${more.length} more</summary><ul>${more.map(ruleHtml).join('')}</ul></details>` : '') +
    `<p class="logic-note muted">Worked out from the code by fixed patterns: what it does, not why. ${notes.followed ? 'The services it calls are followed: see their tabs (→). Other calls are named, not followed.' : 'Calls to other classes are named, not followed.'}${notes.methods.length > 1 ? ` ${notes.methods.length} ${PROCESSING_METHOD}() methods: this is the first.` : ''}</p>`;
}
$('result').addEventListener('change', e => {
  const box = e.target.closest('.pane-comments input');
  if (!box || !view) return;
  store.set('paneComments', box.checked ? 'yes' : 'no');
  for (const k of Object.keys(view.panes)) if (isItemPane(k)) drawPane(k);
});
// A rule's line: the code there, flashed.
$('result').addEventListener('click', e => {
  const b = e.target.closest('.logic-line');
  if (!b) return;
  const code = b.closest('.pane').querySelector('.pane-code');
  const el = code.querySelector(`.ln[data-n="${b.dataset.line}"]`);
  if (!el) return;
  code.scrollTop = el.offsetTop - code.offsetTop - 40;
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1200);
});

$('flow').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-row]');
  if (tr) select(Number(tr.dataset.row));
});
$('flow').addEventListener('keydown', e => {
  const tr = e.target.closest('tr[data-row]');
  if (!tr) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(Number(tr.dataset.row)); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const next = e.key === 'ArrowDown' ? tr.nextElementSibling : tr.previousElementSibling;
    if (next && next.dataset.row) { next.focus(); select(Number(next.dataset.row)); }
  }
});

$('result').addEventListener('click', async e => {
  const pane = e.target.closest('.pane');
  if (!pane || !view) return;
  const key = pane.dataset.pane;
  if (e.target.closest('.pane-toggle')) {
    const { ranges } = rowParts(key, view.flows.rows[view.selected]);
    view.whole[key] = !(view.whole[key] || !ranges.length);
    drawPane(key);
  } else if (e.target.closest('.pane-copy')) {
    try {
      await navigator.clipboard.writeText(shownText(key));
      setStatus(`${paneFile(key).label} copied.`);
    } catch {
      setStatus('Clipboard not available in this browser.', true);
    }
  }
});

// ---- Start-up ----

updateState();
// Fill any empty login fields from .env defaults, if the server has them.
fetch('/api/config').then(r => r.json()).then(c => {
  for (const [k, id] of Object.entries(CONN_FIELDS)) if (!$(id).value && c[k]) $(id).value = c[k];
  updateState();
  refreshAll();
}).catch(() => setConnStatus('Server not reachable. Is EnterpriseZline running?', true));

const savedList = store.json('pickList');
if (savedList && Array.isArray(savedList.entries) && savedList.entries.length) loadPickList(savedList);
else refreshAll();
