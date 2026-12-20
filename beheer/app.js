// Clubagenda TC eleveN — beheerpagina.
// Leest en schrijft activities.json rechtstreeks in de GitHub-repository tpceleven/clubagenda
// met de persoonlijke beheersleutel (fine-grained token, enkel "Contents: read & write" op deze repo).
// Elke opslag = één commit op main; de publicatie-workflow controleert en zet de site binnen ±1 minuut online.
'use strict';

const REPO = 'tpceleven/clubagenda';
const FILE = 'activities.json';
const BRANCH = 'main';
const API = 'https://api.github.com';
const CATS = ['Tennis', 'Padel', 'Events', 'Jeugd', 'Andere'];
const KEY = 'clubagenda-token';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayIso = iso(new Date());
const fmt = s => parse(s).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

let token = null;
let items = [];
let editing = null; // id van de activiteit die aangepast wordt, of null bij toevoegen

// ---------- opslag van de sleutel ----------
function loadToken() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY); } catch { return null; } }
function saveToken(t, remember) { try { (remember ? localStorage : sessionStorage).setItem(KEY, t); } catch { /* privé-modus */ } }
function clearToken() { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* */ } }

// ---------- status ----------
function status(msg, kind = '') { const s = $('status'); s.textContent = msg; s.className = kind; }

// ---------- GitHub API ----------
async function gh(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  if (r.status === 401) throw Object.assign(new Error('Je beheersleutel is ongeldig of verlopen. Meld je opnieuw aan.'), { auth: true });
  if (r.status === 403 || r.status === 404) {
    const writing = opts.method && opts.method !== 'GET';
    throw Object.assign(new Error(writing
      ? 'Opslaan geweigerd: je beheersleutel mist de rechten "Contents: Read and write" op tpceleven/clubagenda. Pas je sleutel aan op github.com/settings/personal-access-tokens (Edit → Repository permissions → Contents → Read and write). De beheerder moet de wijziging daarna goedkeuren.'
      : 'Je beheersleutel heeft geen toegang tot de clubagenda (tpceleven/clubagenda). Vraag de beheerder om hulp.'), { auth: !writing });
  }
  if (r.status === 409 || r.status === 422) throw Object.assign(new Error('conflict'), { conflict: true });
  if (!r.ok) throw new Error(`GitHub gaf een fout (${r.status}). Probeer later opnieuw.`);
  return r.json();
}
const b64decode = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
function b64encode(str) {
  const bytes = new TextEncoder().encode(str); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function readFile() {
  const f = await gh(`/repos/${REPO}/contents/${FILE}?ref=${BRANCH}`);
  const data = JSON.parse(b64decode(f.content));
  if (!Array.isArray(data)) throw new Error('activities.json is geen lijst.');
  return { data, sha: f.sha };
}
const sortItems = list => list.sort((a, b) => (a.date + (a.time || '') + a.name).localeCompare(b.date + (b.time || '') + b.name));

// Haal de laatste versie op, pas de wijziging toe, controleer en schrijf terug. Bij een gelijktijdige wijziging: één keer opnieuw.
async function commit(change, message) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, sha } = await readFile();
    const next = sortItems(change(structuredClone(data)));
    const errors = validate(next);
    if (errors.length) throw new Error('Niet opgeslagen: ' + errors.slice(0, 3).join(' · '));
    try {
      await gh(`/repos/${REPO}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message, content: b64encode(JSON.stringify(next, null, 2) + '\n'), sha, branch: BRANCH }) });
      items = next; render();
      return;
    } catch (e) { if (!e.conflict || attempt === 1) throw e; }
  }
}

// ---------- controle (zelfde regels als scripts/validate.py, plus https-link) ----------
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const validDate = s => DATE.test(s) && iso(parse(s)) === s;
function validate(list) {
  const errs = [], seen = new Set();
  list.forEach((a, i) => {
    const w = `"${a.name || 'activiteit ' + (i + 1)}"`;
    if (!a.id) errs.push(`${w}: id ontbreekt`); else if (seen.has(a.id)) errs.push(`${w}: dubbele id`); seen.add(a.id);
    if (!String(a.name || '').trim()) errs.push(`${w}: naam ontbreekt`);
    if (!a.date || !validDate(a.date)) errs.push(`${w}: datum ongeldig`);
    if (a.endDate && !validDate(a.endDate)) errs.push(`${w}: einddatum ongeldig`);
    if (a.date && a.endDate && a.endDate < a.date) errs.push(`${w}: einddatum ligt vóór de startdatum`);
    if (a.time && !TIME.test(a.time)) errs.push(`${w}: uur moet UU:MM zijn`);
    if (a.link && !/^https:\/\//i.test(a.link)) errs.push(`${w}: link moet met https:// beginnen`);
    for (const c of a.categories || []) if (!CATS.includes(c)) errs.push(`${w}: onbekende categorie ${c}`);
  });
  return errs;
}

// ---------- lijst ----------
const cats = a => (a.categories && a.categories.length ? a.categories : ['Andere']).filter(c => CATS.includes(c));
const ended = a => (a.endDate || a.date) < todayIso;
function filtered() {
  const q = $('q').value.trim().toLowerCase(), c = $('cat').value, past = $('past').checked;
  return items.filter(a => (past || !ended(a)) && (!c || cats(a).includes(c)) &&
    (!q || [a.name, a.description, a.location, a.audience, a.contact].join(' ').toLowerCase().includes(q)));
}
function when(a) {
  let t = fmt(a.date);
  if (a.endDate && a.endDate !== a.date) t += ' t/m ' + fmt(a.endDate);
  if (a.time) t += ' · ' + a.time + ' u';
  return t;
}
function render() {
  const rows = filtered();
  $('count').textContent = `${rows.length} van ${items.length} activiteiten`;
  const list = $('list'); list.replaceChildren();
  if (!rows.length) list.append(el('p', 'Geen activiteiten gevonden.', 'meta'));
  for (const a of rows) {
    const row = el('article', '', 'row' + (ended(a) ? ' ended' : '') + (a.hidden ? ' hidden-item' : ''));
    const info = el('div');
    const tags = el('div', '', 'tags');
    for (const c of cats(a)) tags.append(el('span', c, 'tag t-' + c));
    if (a.hidden) tags.append(el('span', 'Verborgen', 'tag t-Verborgen'));
    info.append(tags, el('h3', a.name), el('p', when(a), 'meta'));
    const extra = [a.location, a.audience, a.contact].filter(Boolean).join(' · ');
    if (extra) info.append(el('p', extra, 'meta'));
    const actions = el('div', '', 'actions');
    const b = (label, fn, cls) => { const x = el('button', label, cls); x.type = 'button'; x.onclick = fn; actions.append(x); };
    b('Aanpassen', () => openForm(a));
    b('Kopiëren', () => openForm({ ...a, id: undefined }, true));
    b(a.hidden ? 'Tonen' : 'Verbergen', () => act(list => list.map(x => x.id === a.id ? withHidden(x, !a.hidden) : x), `Agenda: ${a.hidden ? 'getoond' : 'verborgen'} "${a.name}" (${a.date})`));
    b('Verwijderen', () => { if (confirm(`"${a.name}" van ${fmt(a.date)} verwijderen?`)) act(list => list.filter(x => x.id !== a.id), `Agenda: verwijderd "${a.name}" (${a.date})`); }, 'danger');
    row.append(info, actions);
    list.append(row);
  }
}
function withHidden(a, hidden) { const x = { ...a }; if (hidden) x.hidden = true; else delete x.hidden; return x; }

async function act(change, message) {
  status('Bezig met opslaan…');
  document.body.style.cursor = 'wait';
  try { await commit(change, message); status('Opgeslagen. Binnen ongeveer 1 minuut staat het op agenda.tceleven.be.', 'ok'); }
  catch (e) { handleError(e); }
  finally { document.body.style.cursor = ''; }
}
function handleError(e) {
  status(e.conflict ? 'Iemand anders wijzigde de agenda tegelijk. Herlaad de pagina en probeer opnieuw.' : (e.message || 'Er ging iets mis.'), 'err');
  if (e.auth) { clearToken(); token = null; show(false); }
}

// ---------- formulier ----------
function catBoxes(target, name) {
  target.replaceChildren(...CATS.map(c => { const l = el('label'); const i = el('input'); i.type = 'checkbox'; i.name = name; i.value = c; l.append(i, document.createTextNode(c)); return l; }));
}
function openForm(a, copy = false) {
  const f = $('form'); f.reset(); $('form-error').textContent = '';
  editing = a && !copy ? a.id : null;
  $('form-title').textContent = editing ? 'Activiteit aanpassen' : (copy ? 'Activiteit kopiëren' : 'Activiteit toevoegen');
  $('repeat-wrap').hidden = !!editing; $('until-wrap').hidden = true;
  if (a) {
    for (const k of ['name', 'date', 'time', 'location', 'audience', 'description', 'contact', 'link']) f.elements[k].value = a[k] || '';
    f.elements.endDate.value = a.endDate && a.endDate !== a.date ? a.endDate : '';
    f.elements.hidden.checked = !!a.hidden;
    for (const i of f.querySelectorAll('input[name="cat"]')) i.checked = (a.categories || []).includes(i.value);
  }
  $('dlg').showModal();
  f.elements.name.focus();
}
$('form').elements.repeat.addEventListener('change', e => { $('until-wrap').hidden = !e.target.value; });

function slug(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'activiteit'; }
const newId = (name, date) => `${slug(name)}-${date}-${Math.random().toString(36).slice(2, 6)}`;
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
function addMonths(s, n) { const [y, m, d] = s.split('-').map(Number); const t = new Date(y, m - 1 + n, d); return t.getDate() === d ? iso(t) : null; }

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.currentTarget, v = k => f.elements[k].value.trim(), err = $('form-error');
  const base = {
    name: v('name'), date: v('date'), endDate: v('endDate') || v('date'), time: v('time'),
    categories: [...f.querySelectorAll('input[name="cat"]:checked')].map(i => i.value),
    location: v('location'), audience: v('audience'), description: v('description'), contact: v('contact'), link: v('link')
  };
  if (f.elements.hidden.checked) base.hidden = true;
  if (!base.name) return void (err.textContent = 'Geef een naam.');
  if (!base.date) return void (err.textContent = 'Kies een datum.');
  if (base.endDate < base.date) return void (err.textContent = 'De einddatum ligt vóór de startdatum.');
  if (base.link && !/^https:\/\//i.test(base.link)) return void (err.textContent = 'De link moet met https:// beginnen.');
  if (!base.categories.length) return void (err.textContent = 'Kies minstens één categorie.');

  let change, message;
  if (editing) {
    const id = editing;
    change = list => list.map(x => x.id === id ? { id, ...base } : x);
    message = `Agenda: aangepast "${base.name}" (${base.date})`;
  } else {
    const rep = f.elements.repeat.value, until = v('until');
    const dates = [base.date];
    if (rep) {
      if (!until || until < base.date) return void (err.textContent = 'Kies tot wanneer het herhaald wordt.');
      for (let i = 1; dates.length < 120; i++) {
        const d = rep === 'month' ? addMonths(base.date, i) : addDays(base.date, i * Number(rep));
        if (rep === 'month' && d === null) continue; // bv. 31 februari bestaat niet
        if (d > until) break;
        dates.push(d);
      }
    }
    const len = daysBetween(base.date, base.endDate);
    const created = dates.map(d => ({ id: newId(base.name, d), ...base, date: d, endDate: addDays(d, len) }));
    change = list => list.concat(created);
    message = created.length > 1 ? `Agenda: ${created.length}× toegevoegd "${base.name}" (${base.date} t/m ${dates.at(-1)})` : `Agenda: toegevoegd "${base.name}" (${base.date})`;
  }
  $('save').disabled = true; err.textContent = 'Bezig met opslaan…';
  try { await commit(change, message); $('dlg').close(); status('Opgeslagen. Binnen ongeveer 1 minuut staat het op agenda.tceleven.be.', 'ok'); }
  catch (e) { err.textContent = ''; $('dlg').close(); handleError(e); }
  finally { $('save').disabled = false; }
});
$('cancel').onclick = () => $('dlg').close();

// ---------- export ----------
function exportRows() {
  const from = $('ex-from').value, to = $('ex-to').value;
  const sel = [...document.querySelectorAll('#ex-cats input:checked')].map(i => i.value);
  return items.filter(a => (!from || (a.endDate || a.date) >= from) && (!to || a.date <= to) && (!sel.length || cats(a).some(c => sel.includes(c))));
}
const COLS = [['Datum', a => a.date], ['Tot en met', a => a.endDate && a.endDate !== a.date ? a.endDate : ''], ['Uur', a => a.time || ''], ['Activiteit', a => a.name],
  ['Categorieën', a => cats(a).join(', ')], ['Locatie', a => a.location || ''], ['Doelgroep', a => a.audience || ''], ['Uitleg', a => a.description || ''], ['Contact', a => a.contact || ''], ['Link', a => a.link || '']];
$('ex-excel').onclick = () => {
  const rows = exportRows();
  if (!rows.length) return status('Geen activiteiten in deze selectie.', 'err');
  const cell = s => { s = String(s); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; // geen formules uitvoeren in Excel
  const csv = '\uFEFF' + [COLS.map(c => cell(c[0])).join(';'), ...rows.map(a => COLS.map(c => cell(c[1](a))).join(';'))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = el('a'); link.href = url; link.download = `clubagenda-${todayIso}.csv`; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  status(`${rows.length} activiteiten geëxporteerd.`, 'ok');
};
$('ex-print').onclick = () => {
  const rows = exportRows();
  if (!rows.length) return status('Geen activiteiten in deze selectie.', 'err');
  const area = $('print-area'); area.replaceChildren(el('h2', 'Clubagenda TC eleveN'));
  const t = el('table'), head = el('tr');
  for (const c of COLS.slice(0, 7)) head.append(el('th', c[0]));
  t.append(head);
  for (const a of rows) { const tr = el('tr'); for (const c of COLS.slice(0, 7)) tr.append(el('td', c[1](a))); t.append(tr); }
  area.append(t); window.print();
};

// ---------- aan- en afmelden ----------
function show(signedIn) { $('login').hidden = signedIn; $('app').hidden = !signedIn; }
async function start() {
  status('Agenda laden…');
  try {
    const [user, file] = await Promise.all([gh('/user').catch(() => null), readFile()]);
    $('who').textContent = user?.login || 'beheerder';
    items = sortItems(file.data); show(true); render(); status('');
  } catch (e) { handleError(e); }
}
$('login-form').addEventListener('submit', ev => {
  ev.preventDefault();
  const t = $('token').value.trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) return status('Dat lijkt geen geldige beheersleutel (begint met github_pat_).', 'err');
  token = t; saveToken(t, $('remember').checked); $('token').value = ''; start();
});
$('logout').onclick = () => { clearToken(); token = null; items = []; show(false); status('Afgemeld. Je sleutel is van dit toestel verwijderd.', 'ok'); };
for (const id of ['q', 'cat', 'past']) $(id).addEventListener('input', render);
$('add').onclick = () => openForm(null);

catBoxes($('f-cats'), 'cat');
catBoxes($('ex-cats'), 'excat');
token = loadToken();
if (token) start(); else show(false);
