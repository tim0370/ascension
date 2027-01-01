// Briques communes à tous les écrans : petits outils, icônes, fenêtres, messages, graphiques.
import { routines, setText, dur, state, save } from './store.js';
import { skin } from './quetes.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
export const clean = (s) => String(s).replace(/\s+/g, ' ').trim();
export const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);
export const toNum = (v) => parseFloat(String(v).replace(',', '.')) || 0;

// Numéro de version affiché dans les réglages. À augmenter avec VERSION dans sw.js et NEWS dans data.js.
export const VERSION = 109;
// Vrai quand l'app est ouverte à l'ancienne adresse, à côté du Drengr de sa sœur (…/ascension/timeo/).
export const chezElle = location.pathname.includes('/ascension/timeo/');

// État de l'interface (pas enregistré). hFilter = filtre de l'historique. edit = brouillon en cours ; pick = à quoi sert le choix d'exercice.
export const ui = { tab: 'home', historyLimit: 40, pickerQuery: '', enter: true, edit: null, pick: null, hQuery: '' };

// Chaque fichier ajoute ici ses actions : ACTIONS['nom'] = (élément touché) => { ... }
// Un bouton les déclenche avec l'attribut data-act="nom".
export const ACTIONS = {};

// ---------- Icônes ----------
export const svg = (body, extra) => '<svg aria-hidden="true" ' + (extra || '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
export const ICON = {
  home: svg('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>', 'width="20" height="20"'),
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>', 'width="20" height="20"'),
  chart: svg('<path d="M4 19h16"/><path d="M7 15v-4M12 15V7M17 15v-6"/>', 'width="20" height="20"'),
  clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', 'width="20" height="20"'),
  trophy: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>', 'width="20" height="20"'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 'width="20" height="20"'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 2h6"/>', 'width="20" height="20"'),
  calendar: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 'width="20" height="20"'),
  scale: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9a4 4 0 0 1 6 0l-3 3"/>', 'width="20" height="20"'),
  dumbbell: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>', 'width="20" height="20"'),
  notif: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', 'width="20" height="20"'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', 'width="20" height="20"'),
  sound: svg('<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>', 'width="20" height="20"'),
  voice: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', 'width="20" height="20"'),
  book: svg('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>', 'width="20" height="20"'),
  gear: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', 'width="20" height="20"'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', 'width="18" height="18"'),
  chev: svg('<path d="M9 6l6 6-6 6"/>', 'class="chev"'),
  up: svg('<path d="M6 14l6-6 6 6"/>'),
  share: svg('<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
  down: svg('<path d="M6 10l6 6 6-6"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: svg('<path d="M15 6l-6 6 6 6"/>', 'width="18" height="18"'),
  more: svg('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'width="22" height="22"'),
  minus: svg('<path d="M5 12h14"/>', 'width="22" height="22"'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 'width="18" height="18"'),
  check: svg('<path d="M6 12.5l4 4 8-9"/>'),
  lock: svg('<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>'),
  dot: svg('<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>'),
  bell: svg('<path d="M3 12h18M6 8v8M18 8v8M9 6v12M15 6v12"/>'),
  run: svg('<circle cx="15" cy="5" r="2"/><path d="M5 21l3-5 4 1.500 1-5.500-4-1-2.500 3M13 12l3 2 3-1M12 17.500l2 3.500"/>'),
  cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
  save: svg('<path d="M12 4v10M8 10l4 4 4-4M5 19h14"/>'),
  shield: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.8 4.5 5.6v5.6c0 4.7 3.1 8.6 7.5 10 4.4-1.4 7.5-5.3 7.5-10V5.6z" fill="rgba(255,182,56,0.28)" stroke="#FFD271" stroke-width="1.6" stroke-linejoin="round"/><path d="m8.6 12 2.4 2.4 4.6-4.8" fill="none" stroke="#E4DCFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flame: '<svg aria-hidden="true" viewBox="0 0 24 24"><defs><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD27A"/><stop offset="0.6" stop-color="#FF8A3D"/><stop offset="1" stop-color="#FF4D4D"/></linearGradient></defs><path d="M12 2.5c.6 3.2 4.8 5.6 4.8 10.4A4.8 4.8 0 0 1 12 21.5 4.8 4.8 0 0 1 7.2 16.7c0-2.3 1.1-3.6 2.3-4.9.2 1.4.9 2.4 2 2.8-.6-3.9.2-8 .5-12.1z" fill="url(#fl)"/><path d="M12 13.5c.4 1.6 2.2 2.5 2.2 4.4a2.2 2.2 0 0 1-4.4 0c0-1.5 1.3-2.4 2.2-4.4z" fill="#FFE9B8"/></svg>',
  medal: svg('<path d="M8 3h8l-2 6h-4z"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" fill="currentColor" stroke="none"/>'),
  bolt: svg('<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'),
  target: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>'),
  stack: svg('<path d="M4 17l8 4 8-4M4 12l8 4 8-4M12 3l8 4-8 4-8-4z"/>'),
  star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
  swords: svg('<path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 15l-3 3 2 2 3-3M17 15l3 3-2 2-3-3"/>'),
};
export const checkDark = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#17120A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Dégradé de l'emblème : or par défaut, ou la couleur gagnée avec un haut fait (« Mon profil »).
export const goldDef = (id, k) => { const c = k || skin(); return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.a + '"/><stop offset="0.55" stop-color="' + c.b + '"/><stop offset="1" stop-color="' + c.c + '"/></linearGradient></defs>'; };

// Badge de rang (hexagone). small = version miniature pour les listes.
let gid = 0;
export function rankSvg(letter, small, k, cls) {
  const id = 'g' + (++gid);
  return '<svg class="' + (cls || 'rank') + '" role="img" aria-label="Rang ' + letter + '" viewBox="0 0 72 80"' + (small ? ' style="width:34px;height:38px"' : '') + '>' + goldDef(id, k)
    + '<polygon points="36,3 68,21 68,59 36,77 4,59 4,21" fill="rgba(13,10,24,0.7)" stroke="url(#' + id + ')" stroke-width="' + (small ? 4 : 2.5) + '"/>'
    + (small ? '' : '<polygon points="36,11 61,25 61,55 36,69 11,55 11,25" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>')
    + '<text x="36" y="' + (small ? 53 : 50) + '" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="' + (small ? 38 : 30) + '" font-weight="700" fill="url(#' + id + ')">' + letter + '</text></svg>';
}

// Emblème de l'accueil : le badge de rang entouré d'un anneau qui montre l'avancée vers le niveau suivant.
export function emblem(letter, ratio) {
  const C = 2 * Math.PI * 76;
  return '<svg class="emblem" role="img" aria-label="Rang ' + letter + ', ' + Math.round(ratio * 100) + ' pour cent du niveau" viewBox="0 0 168 168">'
    + goldDef('gold2').replace('</defs>', '')
    + '<linearGradient id="vio" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD271"/><stop offset="1" stop-color="#F08A3C"/></linearGradient></defs>'
    + '<circle cx="84" cy="84" r="76" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="5"/>'
    + '<circle class="arc" cx="84" cy="84" r="76" fill="none" stroke="url(#vio)" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - ratio)).toFixed(1) + '" transform="rotate(-90 84 84)"/>'
    + '<polygon points="84,26 134,55 134,113 84,142 34,113 34,55" fill="rgba(10,9,15,0.6)" stroke="url(#gold2)" stroke-width="2.5"/>'
    + '<polygon points="84,38 124,61 124,107 84,130 44,107 44,61" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>'
    + '<text x="84" y="104" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="56" font-weight="700" fill="url(#gold2)">' + letter + '</text></svg>';
}

// Anneau de progression avec un texte au centre (tuiles de l'accueil).
export function ring(ratio, label, gold) {
  const C = 2 * Math.PI * 30;
  return '<div class="ring"><svg aria-hidden="true" viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="6"/>'
    + '<circle cx="36" cy="36" r="30" fill="none" stroke="' + (gold ? '#D8BD82' : '#FFB638') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - Math.max(0, Math.min(1, ratio)))).toFixed(1) + '" transform="rotate(-90 36 36)"/></svg>'
    + '<span class="num">' + label + '</span></div>';
}

// ---------- Messages et fenêtres ----------
export function toast(msg, gold) {
  $('toast').innerHTML = '<div class="toast glass' + (gold ? ' gold' : '') + '">' + esc(msg) + '</div>';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastOut(), 2600);
}
// v66 : le message repart vers le haut au lieu de disparaître d'un coup.
function toastOut(after) {
  const el = $('toast').firstElementChild;
  if (el) el.classList.add('out');
  toast.t = setTimeout(() => { $('toast').innerHTML = ''; if (after) after(); }, 200);
}
// Message avec « Annuler » : la dernière action (une suppression) peut être défaite pendant 6 secondes.
export function toastUndo(msg, undo) {
  ui.undo = undo;
  $('toast').innerHTML = '<div class="toast glass undo"><span>' + esc(msg) + '</span><button type="button" class="undobtn" data-act="undo">Annuler</button></div>';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastOut(() => { ui.undo = null; }), 6000);
}

// Une vraie fenêtre de l'app à la place de celle du navigateur (Annuler, OK). Rend une promesse : vrai si on accepte.
// o = { texte, oui, non, danger, champ } ; avec champ, rend le texte écrit (null si on renonce).
export function demande(titre, o = {}) {
  return new Promise((fin) => {
    const avant = document.activeElement, d = document.createElement('div');
    d.className = 'dem'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'dem-t');
    d.innerHTML = '<div class="dem-b"><h2 id="dem-t">' + esc(titre) + '</h2>' + (o.texte ? '<p>' + esc(o.texte) + '</p>' : '')
      + (o.champ !== undefined ? '<input class="textin" maxlength="40" aria-label="' + esc(titre) + '" value="' + esc(o.champ) + '">' : '')
      + '<button type="button" class="dem-oui' + (o.danger ? ' danger' : '') + '">' + esc(o.oui || 'Continuer') + '</button><button type="button" class="dem-non">' + esc(o.non || 'Annuler') + '</button></div>';
    const inp = d.querySelector('input');
    let fini = false;
    const rend = (ok) => {
      if (fini) return; fini = true;
      removeEventListener('keydown', touche, true);
      d.classList.add('out'); setTimeout(() => d.remove(), 180);
      try { if (avant && avant.isConnected) avant.focus({ preventScroll: true }); } catch (e) { /* rien */ }
      fin(inp ? (ok ? inp.value : null) : ok);
    };
    const touche = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); rend(false); }
      else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); rend(true); }
      else if (e.key === 'Tab') { const L = [...d.querySelectorAll('input,button')], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); }
    };
    addEventListener('keydown', touche, true);
    d.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === d || e.target.closest('.dem-non')) rend(false); else if (e.target.closest('.dem-oui')) rend(true); });
    document.body.appendChild(d);
    (inp || d.querySelector('.dem-non')).focus({ preventScroll: true });
  });
}

// Petite vibration (Android seulement : Safari sur iPhone ne permet pas aux sites de faire vibrer).
// Rien avant le premier toucher (le navigateur le refuse), et coupable dans les réglages.
export function buzz(p) {
  try {
    if (!navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    if (globalThis.__ascState && globalThis.__ascState.settings && globalThis.__ascState.settings.haptics === false) return;
    navigator.vibrate(p);
  } catch (e) { /* pas de vibreur */ }
}

// Fenêtre qui monte du bas. layer 2 = par-dessus une autre fenêtre. cls 'full' = plein écran.
// Si une fenêtre est déjà ouverte, on change son contenu sans rejouer l'animation.
export const scene = (m, dedans, cls) => '<div class="scn' + (cls ? ' ' + cls : '') + '" style="--m:' + Math.max(0, Math.min(1, m)).toFixed(3) + '"><img class="ci" src="img/demarrage/ciel-doux.webp" alt=""><i class="fo-sol"></i><img class="co" src="img/demarrage/collines.webp" alt=""><div class="scn-in">' + (dedans || '') + '</div></div>';
// Une fenêtre pleine page naît de ce qu'on a touché, et s'y referme (04 et 05 : « 5 règles d'animation », « 10 transitions »).
let doigt = null;
addEventListener('pointerdown', (e) => { doigt = [e.clientX, e.clientY]; }, true);
function naissance(s) {
  const W = innerWidth, H = innerHeight, g = Math.max(0, (W - 480) / 2), menu = s.classList.contains('menu'), f = menu && $('fab') && $('fab').getBoundingClientRect();
  const [x, y] = f && f.width ? [f.left + f.width / 2, f.top + f.height / 2] : doigt || [W / 2, H];
  const X = x - g, w = Math.min(W, 480);
  s.style.setProperty('--ox', X.toFixed(0) + 'px'); s.style.setProperty('--oy', y.toFixed(0) + 'px');
  s.style.setProperty('--or', Math.ceil(Math.hypot(Math.max(X, w - X), Math.max(y, H - y))) + 'px');
  s.classList.add('nait');
}
export function sheet(html, layer, cls) {
  const box = $(layer === 2 ? 'sheet2' : 'sheet');
  const open = !!box.firstElementChild;
  // Une croix reste toujours visible en haut à droite ; on peut aussi tirer la fenêtre vers le bas (voir app.js).
  const x = '<button type="button" class="sheet-x" data-act="' + (layer === 2 ? 'close2' : 'close') + '" aria-label="Fermer">' + ICON.x + '</button>';
  box.innerHTML = '<div class="sheet' + (cls ? ' ' + cls : '') + (open ? ' noanim' : '') + '"><div>' + x + html + '</div></div>';
  if (/\bfull\b/.test(cls || '') && !/\bmonte\b/.test(cls)) naissance(box.firstElementChild);
  document.body.classList.add('locked'); // la page derrière ne défile plus
}
// v66 : une fenêtre fermée ne disparaît plus d'un coup : une copie redescend pendant 0,24 s
// (la vraie est vidée tout de suite, rien ne change pour le reste du code).
function sheetOut(box) {
  const s = box && box.firstElementChild;
  if (!s || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  try {
    const g = s.cloneNode(true);
    if (s.firstElementChild && s.firstElementChild.style.transform) g.classList.remove('nait'); // tirée vers le bas : elle finit sa descente
    g.classList.remove('noanim'); g.classList.add('out'); g.setAttribute('aria-hidden', 'true');
    g.querySelectorAll('[id]').forEach((e) => { if (!e.closest('svg')) e.removeAttribute('id'); });
    if (box.id === 'sheet2') g.style.zIndex = 12;
    document.body.appendChild(g);
    setTimeout(() => g.remove(), 260);
  } catch (e) { /* rien */ }
}
export function closeSheet() { sheetOut($('sheet2')); sheetOut($('sheet')); $('sheet').innerHTML = ''; $('sheet2').innerHTML = ''; ui.edit = null; document.body.classList.remove('locked'); }
export function closeSheet2() { sheetOut($('sheet2')); $('sheet2').innerHTML = ''; if (!$('sheet').firstElementChild) document.body.classList.remove('locked'); }
export const closeBtn = '<button type="button" class="pill gold-btn wide" data-act="close">Fermer</button>';

// « +10 XP » qui s'envole depuis un bouton (récompense visible à chaque série).
export function xpFly(el, text) {
  try {
    const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'xpfly';
    f.textContent = text;
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = (r.top - 6) + 'px';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1200);
  } catch (e) { /* rien */ }
}

// Grand écran « niveau supérieur » : se ferme au toucher ou tout seul.
export function levelUp(level, sub, head) {
  const box = document.createElement('div');
  box.className = 'levelup';
  box.innerHTML = '<div><span class="label" style="color:var(--violet-soft)">' + esc(head || 'Niveau supérieur') + '</span><span class="big gold-text">' + (head ? 'Palier ' : 'Niveau ') + level + '</span><span class="small mut">' + esc(sub || 'Continue comme ça') + '</span></div>';
  box.addEventListener('click', () => box.remove());
  document.body.appendChild(box);
  burst();
  setTimeout(() => box.remove(), 2600);
}

// v94 : record battu. L'ancien score se barre, le nouveau arrive en grand. Se ferme au toucher ou tout seul, le repos continue derrière.
export function recordFx(o) {
  document.querySelectorAll('.recfx').forEach((x) => x.remove());
  const box = document.createElement('div');
  box.className = 'recfx';
  box.setAttribute('role', 'status');
  box.innerHTML = '<div><span class="rk">Record battu</span><span class="rn">' + esc(o.name) + '</span>'
    + '<span class="rv">' + esc(o.now) + '</span>'
    + (o.old ? '<span class="ro">Avant : <s>' + esc(o.old) + '</s></span>' : '')
    + (o.gain ? '<span class="rg">' + esc(o.gain) + '</span>' : '') + '<span class="rt">Touche pour continuer</span></div>';
  const bye = () => { if (box.classList.contains('out')) return; box.classList.add('out'); setTimeout(() => box.remove(), 220); };
  box.addEventListener('click', bye);
  document.body.appendChild(box);
  burst();
  setTimeout(bye, 3800);
}

// Petite explosion de points dorés, pour un record, un niveau ou un rang gagné.
export function burst() {
  buzz([30, 50, 30]);
  const box = document.createElement('div');
  box.className = 'burst';
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i');
    p.style.setProperty('--a', (i * 20 + Math.random() * 14) + 'deg');
    p.style.setProperty('--d', (90 + Math.random() * 90) + 'px');
    p.style.animationDelay = (Math.random() * 0.12) + 's';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1400);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast('Séance copiée, colle-la dans Claude');
}

// ---------- Affichage ----------
// Nom affiché d'une séance : celui de la routine si elle existe encore, sinon le titre d'origine.
export function titleOf(w) { const r = routines().find((x) => norm(x.title) === norm(w.title)); return r ? r.label : clean(w.title); }

// "3 × 8 à 15 kg" quand toutes les séries sont pareilles, sinon la liste.
export function setsSummary(sets) {
  if (!sets.length) return 'Aucune série';
  const same = sets.every((s) => (s.r || 0) === (sets[0].r || 0) && (s.w || 0) === (sets[0].w || 0) && (s.t || 0) === (sets[0].t || 0) && !s.d);
  if (!same) return sets.map(setText).join(', ');
  const s = sets[0];
  if (s.t && !s.r) return sets.length + ' × ' + dur(s.t);
  return sets.length + ' × ' + (s.r || 0) + (s.w ? ' à ' + String(s.w).replace('.', ',') + ' kg' : '');
}

// Courbe d'évolution (valeurs de la plus ancienne à la plus récente).
export function chartSvg(values, unit) {
  const W = 320, H = 110, n = values.length;
  const min = Math.min(...values), max = Math.max(...values);
  // v108 : l'échelle couvre au moins 40 % de la valeur, pour qu'une répétition de plus ne remplisse pas toute la hauteur.
  const span = Math.max(max - min, Math.abs(max) * 0.4, 1), bas = (max + min) / 2 - span / 2;
  const x = (i) => 8 + (i * (W - 16)) / (n - 1);
  const y = (v) => 12 + (H - 30) * (1 - (v - bas) / span);
  const pts = values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1));
  const show = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  return '<svg role="img" aria-label="Évolution sur ' + n + ' relevés" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto">'
    + '<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,182,56,0.32)"/><stop offset="1" stop-color="rgba(255,182,56,0)"/></linearGradient></defs>'
    + '<polygon points="8,' + (H - 14) + ' ' + pts.join(' ') + ' ' + (W - 8) + ',' + (H - 14) + '" fill="url(#area)"/>'
    + '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#FFB638" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(values[n - 1]).toFixed(1) + '" r="5" fill="#D8BD82"/></svg>'
    + '<div class="row between small mut"><span>Plus bas : ' + show(min) + unit + '</span><span>Plus haut : ' + show(max) + unit + '</span></div>';
}

// Astuce affichée la première fois sur un écran (pour qui débute dans l'app), avec « Compris » pour la cacher.
export function hint(key, text) {
  const seen = state.settings.hints || {};
  if (seen[key] || state.workouts.length >= 30) return '';
  return '<section class="hint"><span class="small">' + text + '</span><button type="button" class="pill sm glass" data-act="hint-ok" data-k="' + key + '">Compris</button></section>';
}
ACTIONS['hint-ok'] = (el) => {
  state.settings.hints = Object.assign({}, state.settings.hints, { [el.dataset.k]: 1 });
  save();
  const box = el.closest('.hint'); if (box) box.remove();
};
