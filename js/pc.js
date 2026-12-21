// v87 : lien avec le PC (son idée, comme le carnet santé). Le PC lit la sauvegarde automatique (même code, rien à faire ici)
// et peut ENVOYER des changements précis dans une boîte chiffrée (route /cs/ du programme Cloudflare, adresse et clé
// tirées du code de sauvegarde avec « ascension-pc- » : le serveur ne lit rien). Outil PC : MesApps/ascension-pc/.
// Changements acceptés (jamais une fusion complète) :
//   { id, at, msg, kind: 'routine', routine: { id?, label, exercises } }   ajoute ou remplace une routine (même id ou même nom)
//   { id, at, msg, kind: 'workout', workout: { id, title, start, end, exercises } }   ajoute ou remplace une séance (l'ancienne va à la corbeille)
//   { id, at, msg, kind: 'delworkout', wid }   met une séance à la corbeille (30 jours pour la remettre)
//   { id, at, msg, kind: 'setting', key, value }   change un réglage (pas le code, les notifications ni les liaisons)
//   { id, at, msg, kind: 'sync' }   demande une copie fraîche des données pour le PC
// Appliqué à l'ouverture et au retour, jamais pendant une séance. Une copie des données d'avant est gardée une fois par envoi.
import { apresIntro } from './soleil.js';
import { state, save } from './store.js';
import { esc, ACTIONS, sheet, closeSheet, toast } from './ui.js';
import { cloudOn, cloudSync } from './sauvegarde.js';

const API = 'https://ascension-push.tim0370.workers.dev/cs/';
const KEY = 'ascension.v1';
const enc = new TextEncoder();
const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rerender = () => import('./app.js').then((a) => a.render());
const LOCKED = ['cloud', 'pushId', 'sante', 'strava', 'pc', 'perso', 'persoAsked'];

async function derive(code) {
  const id = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('ascension-pc-id:' + code))).slice(0, 16));
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('ascension-pc-cle:' + code));
  return { id, key: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']) };
}
async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

function clean(list) {
  return (list || []).filter((e) => e && e.name).map((e) => ({ name: String(e.name), sets: (Array.isArray(e.sets) ? e.sets : []).filter((s) => s && typeof s === 'object') }));
}
function apply(c) {
  if (c.kind === 'routine' && c.routine && c.routine.label) {
    const r = c.routine, list = state.routines || (state.routines = []);
    const ex = clean(r.exercises).map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ r: +s.r || 0, w: +s.w || 0, t: +s.t || 0 })) }));
    if (!ex.length) return false;
    const old = list.find((x) => (r.id && x.id === r.id) || x.label === r.label);
    if (old) { old.label = r.label; old.title = r.label; old.exercises = ex; } else list.push({ id: r.id || 'rt' + Date.now(), title: r.label, label: r.label, exercises: ex });
    return true;
  }
  if (c.kind === 'workout' && c.workout && Number.isFinite(+c.workout.start)) {
    const w = Object.assign({}, c.workout, { start: +c.workout.start, end: +c.workout.end || +c.workout.start, exercises: clean(c.workout.exercises) });
    if (!w.exercises.length) return false;
    if (!w.id) w.id = 'pc' + Date.now();
    w.prs = w.prs || 0;
    const i = state.workouts.findIndex((x) => x.id === w.id);
    if (i >= 0) { (state.trash = state.trash || []).push({ w: state.workouts[i], at: Date.now() }); state.workouts[i] = w; } else state.workouts.push(w);
    state.workouts.sort((a, b) => a.start - b.start);
    return true;
  }
  if (c.kind === 'delworkout') {
    const i = state.workouts.findIndex((x) => x.id === c.wid);
    if (i < 0) return false;
    (state.trash = state.trash || []).push({ w: state.workouts[i], at: Date.now() });
    state.workouts.splice(i, 1);
    return true;
  }
  if (c.kind === 'setting' && typeof c.key === 'string' && !LOCKED.includes(c.key)) {
    if (c.value === null) delete state.settings[c.key]; else state.settings[c.key] = c.value;
    return true;
  }
  if (c.kind === 'sync') return true;
  return false;
}

let busy = false, last = 0;
export async function pcSync() {
  const code = cloudOn() && state.settings.cloud.code;
  if (!code || busy || state.active || navigator.onLine === false || !(crypto && crypto.subtle) || typeof DecompressionStream !== 'function') return;
  const p = state.settings.pc || {};
  if (Date.now() - last < 30e3) return; // au plus une fois toutes les 30 s (ouverture + retour rapprochés)
  last = Date.now();
  busy = true;
  try {
    const { id, key } = await derive(code);
    const r = await fetch(API + 'get', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ id }) });
    const j = await r.json();
    if (!j || !j.rev || j.rev === p.rev || !j.data) { state.settings.pc = p; save(); return; }
    const all = unb64(j.data);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12)));
    let body = plain.slice(1);
    if (plain[0] === 1) body = await gunzip(body);
    const box = JSON.parse(new TextDecoder().decode(body));
    if (state.active) return; // une séance a commencé entre-temps : on réessaiera
    const done = new Set(p.done || []);
    const todo = (box.list || []).filter((c) => c && c.id && !done.has(c.id));
    if (todo.length) {
      try { localStorage.setItem(KEY + '.avantpc', JSON.stringify({ at: Date.now(), state })); } catch (e) { /* pas de place : on continue, la corbeille garde les séances */ }
      const shown = [];
      let sync = false;
      for (const c of todo) {
        let ok = false;
        try { ok = apply(c); } catch (e) { console.error('pc', e); }
        done.add(c.id);
        if (c.kind === 'sync') sync = true;
        else shown.push({ msg: c.msg || 'Changement', ok });
      }
      p.done = [...done].slice(-300);
      p.rev = j.rev; state.settings.pc = p; save();
      rerender();
      if (shown.length) setTimeout(() => sheetPc(shown), 600);
      if (shown.length || sync) cloudSync(true); // le PC voit tout de suite le résultat
    } else { p.rev = j.rev; state.settings.pc = p; save(); }
  } catch (e) { console.error('pcSync', e); } finally { busy = false; }
}

function sheetPc(list) {
  sheet('<div class="col" style="gap:6px"><span class="label violet">Depuis ton ordinateur</span><h1 class="h1">Ton PC a changé</h1><span class="mut">Ces changements ont été faits sur ton ordinateur et viennent d’arriver.</span></div>'
    + '<div class="list">' + list.map((c) => '<div class="item"><span class="grow" style="font-weight:500">' + esc(c.msg) + '</span>' + (c.ok ? '' : '<span class="small mut">pas appliqué</span>') + '</div>').join('') + '</div>'
    + '<span class="small mut">Une séance remplacée ou retirée reste 30 jours dans la corbeille (Historique).</span>'
    + '<button type="button" class="pill gold-btn wide" data-act="close">Compris</button>', 1, 'pcsheet');
}

Object.assign(ACTIONS, { 'pc-check': () => { last = 0; pcSync().then(() => toast('Vérifié')); } });

apresIntro(() => setTimeout(pcSync, 2500));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(pcSync, 1500); });
