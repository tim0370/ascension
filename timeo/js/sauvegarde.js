// Sauvegarde automatique (v82) : une fois par jour, une copie de toutes les données part sur le programme Cloudflare
// (le même que les notifications et Strava). Elle est chiffrée DANS le téléphone avant l'envoi.
// Le code de sauvegarde (ASC-XXXX-XXXX-XXXX-XXXX) donne à la fois l'adresse de la boîte et la clé :
// sans lui, la copie est illisible, et sans lui on ne peut pas la récupérer. Les photos de suivi n'y sont pas (son choix).
import { apresIntro } from './soleil.js';
import { state, save, replaceState } from './store.js';
import { demande, $, esc, ACTIONS, sheet, closeSheet, toast, copyText } from './ui.js';

const API = 'https://ascension-push.tim0370.workers.dev/sauve/';
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sans 0, O, 1, I, L : rien à confondre en le recopiant
const EVERY = 20 * 3600e3; // une copie par jour (20 h pour ne pas glisser d'un jour à l'autre)
const C = () => state.settings.cloud || null;
export const cloudOn = () => !!(C() && C().on && C().code);
export const cloudFresh = () => cloudOn() && Date.now() - (C().at || 0) < 3 * 864e5;

const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => ABC[x % ABC.length]).join('');
export const pretty = (c) => 'ASC-' + c.match(/.{4}/g).join('-');
function clean(s) {
  let c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length === 19 && c.startsWith('ASC')) c = c.slice(3);
  return c.length === 16 && [...c].every((x) => ABC.includes(x)) ? c : '';
}

const enc = new TextEncoder();
const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');
async function derive(code) {
  const id = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('ascension-id:' + code))).slice(0, 16));
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('ascension-cle:' + code));
  return { id, key: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
async function gz(bytes, pack) {
  const s = new Blob([bytes]).stream().pipeThrough(pack ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function call(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
  return r.json();
}

// Ce qui part : toutes les données, avec le code (le téléphone récupéré continue avec le même code), sans l'état de l'envoi.
function snapshot() {
  const c = C();
  return JSON.stringify(Object.assign({}, state, { settings: Object.assign({}, state.settings, { cloud: { code: c.code, on: true, shown: true } }) }));
}

let busy = false;
export async function cloudSync(force) {
  const c = C();
  if (!cloudOn() || busy || navigator.onLine === false || !(crypto && crypto.subtle)) return false;
  if (!force && (Date.now() - (c.at || 0) < EVERY || Date.now() - (c.tried || 0) < 10 * 60e3)) return false;
  busy = true;
  try {
    const text = snapshot();
    const h = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))).slice(0, 12));
    if (!force && h === c.h) { c.at = Date.now(); c.err = ''; save(); return true; } // rien n'a changé : la copie d'hier est à jour
    const { id, key } = await derive(c.code);
    let bytes = enc.encode(text), flag = 0;
    if (typeof CompressionStream === 'function') { try { bytes = await gz(bytes, true); flag = 1; } catch (e) { /* sans compression */ } }
    const plain = new Uint8Array(bytes.length + 1);
    plain[0] = flag; plain.set(bytes, 1);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    const all = new Uint8Array(12 + ct.length);
    all.set(iv); all.set(ct, 12);
    const j = await call('put', { id, data: b64(all) });
    if (!j || !j.ok) throw new Error((j && j.err) || 'envoi');
    Object.assign(c, { at: Date.now(), h, size: all.length, err: '' });
    save();
    return true;
  } catch (e) {
    c.err = String((e && e.message) || e).slice(0, 80); c.tried = Date.now(); save();
    return false;
  } finally { busy = false; redraw(); }
}

// Va chercher une copie (i = 0 la plus récente, 1 et 2 plus anciennes) et la déchiffre.
async function fetchCopy(code, i) {
  const { id, key } = await derive(code);
  const j = await call('get', { id, i: i || 0 });
  if (!j || j.none || !j.data) return { none: true };
  const all = unb64(j.data);
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))); } catch (e) { return { bad: true }; }
  let body = plain.slice(1);
  if (plain[0] === 1) body = await gz(body, false);
  const text = new TextDecoder().decode(body), obj = JSON.parse(text);
  if (!obj || !Array.isArray(obj.workouts)) return { bad: true };
  return { at: j.at, text, n: obj.workouts.length };
}

// ---------- Les fenêtres ----------
const when = (t) => {
  const d = new Date(t), today = new Date().toDateString() === d.toDateString();
  const y = new Date(Date.now() - 864e5).toDateString() === d.toDateString();
  return (today ? 'aujourd’hui' : y ? 'hier' : 'le ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
};
let open = '';
function redraw() { if (open === 'main' && $('cloudsheet')) sheetCloud(); }

export function sheetCloud(intro) {
  open = 'main';
  const c = C();
  let h = '<div class="col" style="gap:6px" id="cloudsheet"><span class="label violet">Données</span><h1 class="h1">' + (intro ? 'Tes données sont sauvegardées' : 'Sauvegarde automatique') + '</h1>';
  if (cloudOn()) {
    h += '<span class="small" style="color:var(--soft)">' + (intro ? 'À partir de maintenant, une' : 'Une') + ' fois par jour, une copie de tes séances, records, objectifs et réglages part toute seule sur internet. Si tu perds ou changes de téléphone, tu récupères tout avec ce code.</span></div>'
      + '<section class="glass card col cloudcode" style="gap:10px;align-items:center"><span class="label">Ton code de sauvegarde</span><span class="ccode num">' + pretty(c.code) + '</span>'
      + '<button type="button" class="pill sm glass" data-act="cloud-copy">Copier le code</button></section>'
      + '<span class="small" style="color:var(--gold);font-weight:600">Fais une capture de ce code et garde-la. Sans lui, personne ne peut récupérer ta sauvegarde.</span>'
      + '<section class="glass card col" style="gap:4px"><span style="font-weight:600">' + (c.at ? 'Dernière copie ' + when(c.at) : 'Première copie en cours…') + '</span>'
      + (c.err && (!c.at || (c.tried || 0) > c.at) ? '<span class="small" style="color:var(--rouge)">Le dernier envoi n’a pas marché (pas de réseau ?). Nouvel essai à la prochaine ouverture.</span>' : '')
      + '<span class="small mut">Chiffrée dans ton téléphone avant l’envoi : sur le serveur, personne ne peut la lire. Les 3 dernières copies sont gardées. Tes photos de suivi restent seulement dans le téléphone.</span></section>';
    if (intro) h += '<button type="button" class="pill gold-btn wide" data-act="cloud-ok">J’ai gardé mon code</button>';
    else h += '<button type="button" class="pill gold-btn wide" data-act="cloud-now">Sauvegarder maintenant</button>'
      + '<button type="button" class="pill glass wide" data-act="cloud-restore">Récupérer avec un code</button>'
      + '<button type="button" class="pill sm glass wide" data-act="cloud-off" style="color:var(--mut)">Arrêter la sauvegarde automatique</button>'
      + '<button type="button" class="pill sm glass wide" data-act="close">Fermer</button>';
  } else {
    h += '<span class="small" style="color:var(--soft)">Une fois par jour, une copie chiffrée de tes données part toute seule sur internet. Si tu perds ou changes de téléphone, tu récupères tout avec ton code.</span></div>'
      + '<button type="button" class="pill gold-btn wide" data-act="cloud-on">Activer la sauvegarde automatique</button>'
      + '<button type="button" class="pill glass wide" data-act="cloud-restore">Récupérer avec un code</button><button type="button" class="pill sm glass wide" data-act="close">Fermer</button>';
  }
  sheet(h);
}

function sheetRestore(msg, found, code) {
  open = 'restore';
  let h = '<div class="col" style="gap:6px"><span class="label violet">Données</span><h1 class="h1">Récupérer ma sauvegarde</h1><span class="small" style="color:var(--soft)">Tape le code de sauvegarde de ton ancien téléphone (il commence par ASC).</span></div>'
    + '<input class="textin" id="cloud-in" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ASC-XXXX-XXXX-XXXX-XXXX" aria-label="Code de sauvegarde" value="' + esc(code ? pretty(code) : '') + '" style="font-family:var(--display);letter-spacing:1px;text-align:center">'
    + (msg ? '<span class="small" style="color:' + (found ? 'var(--soft)' : 'var(--rouge)') + '">' + msg + '</span>' : '');
  if (found) {
    h += '<section class="glass card col" style="gap:4px"><span style="font-weight:700">Copie trouvée : ' + found.n + ' séance' + (found.n > 1 ? 's' : '') + '</span><span class="small mut">Faite ' + when(found.at) + '. Ce téléphone a ' + state.workouts.length + ' séance' + (state.workouts.length > 1 ? 's' : '') + '.</span></section>'
      + '<button type="button" class="pill gold-btn wide" data-act="cloud-apply">Remplacer les données de ce téléphone</button>'
      + (found.i < 2 ? '<button type="button" class="pill sm glass wide" data-act="cloud-older">Voir la copie d’avant</button>' : '')
      + '<span class="small mut">Les données actuelles de ce téléphone sont gardées à part une fois, au cas où.</span>';
  } else h += '<button type="button" class="pill gold-btn wide" data-act="cloud-find">Chercher ma sauvegarde</button>';
  sheet(h + '<button type="button" class="pill sm glass wide" data-act="close">Annuler</button>');
}
let found = null;
async function find(i) {
  const code = clean(($('cloud-in') || {}).value || (found && found.code));
  if (!code) { sheetRestore('Ce code n’est pas complet : 16 lettres et chiffres après ASC.'); return; }
  const b = document.querySelector('[data-act="cloud-find"], [data-act="cloud-older"]');
  if (b) { b.textContent = 'Recherche…'; b.disabled = true; }
  try {
    const r = await fetchCopy(code, i);
    if (r.none) { found = null; sheetRestore(i ? 'Pas de copie plus ancienne.' : 'Aucune sauvegarde pour ce code. Vérifie-le lettre par lettre.', null, code); return; }
    if (r.bad) { found = null; sheetRestore('Ce code ne correspond pas à cette sauvegarde.', null, code); return; }
    found = Object.assign(r, { code, i: i || 0 });
    sheetRestore('', found, code);
  } catch (e) { sheetRestore('Impossible de joindre le serveur. Vérifie ta connexion et réessaie.', null, code); }
}

// Première fois : le code est créé, la première copie part, puis on le montre une fois (quand aucune fenêtre n'est ouverte).
function start() {
  const s = state.settings;
  if (!s.cloud && state.workouts.length) { s.cloud = { code: newCode(), on: true }; save(); }
  if (!cloudOn()) return;
  cloudSync().then(() => {
    const c = C();
    if (c && !c.shown && c.at && !state.active && !$('sheet').firstElementChild) sheetCloud(true);
  });
}

Object.assign(ACTIONS, {
  'cloud-open': () => sheetCloud(),
  'cloud-ok': () => { const c = C(); if (c) { c.shown = true; save(); } open = ''; closeSheet(); },
  'cloud-copy': async () => { const c = C(); if (c) { await copyText(pretty(c.code)); toast('Code copié'); } },
  'cloud-now': async (el) => { if (el) { el.textContent = 'Envoi…'; el.disabled = true; } const ok = await cloudSync(true); toast(ok ? 'Sauvegarde faite' : 'L’envoi n’a pas marché. Vérifie ta connexion.'); redraw(); },
  'cloud-on': () => { const s = state.settings; s.cloud = Object.assign(s.cloud || {}, { on: true }); if (!s.cloud.code) s.cloud.code = newCode(); s.cloud.shown = false; save(); sheetCloud(true); cloudSync(true).then(redraw); },
  'cloud-off': async () => {
    if (!(await demande('Arrêter la sauvegarde automatique ?', { texte: 'Les copies déjà envoyées restent récupérables avec ton code.', oui: 'Arrêter', danger: true }))) return;
    C().on = false; save(); sheetCloud();
  },
  'cloud-restore': () => { found = null; sheetRestore(); },
  'cloud-find': () => find(0),
  'cloud-older': () => find((found ? found.i : 0) + 1),
  'cloud-apply': async () => {
    if (!found) return;
    if (!(await demande('Remplacer les données de ce téléphone ?', { texte: 'La sauvegarde contient ' + found.n + ' séances. L’app va redémarrer.', oui: 'Remplacer', danger: true }))) return;
    if (!replaceState(found.text)) { toast('Pas assez de place sur le téléphone pour récupérer la sauvegarde'); return; }
    location.reload();
  },
});

// À l'ouverture (après les autres vérifications) et à chaque retour dans l'app.
apresIntro(() => setTimeout(start, 2000));
document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
