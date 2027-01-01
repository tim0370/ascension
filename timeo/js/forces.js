// « Est-ce que je deviens plus fort ? » (v108) : chaque exercice, maintenant contre il y a environ un mois.
// On compare la meilleure série de chaque séance, lest compris : 8 dips avec 10 kg valent mieux que 12 sans rien.
// Une série de plus ne compte jamais comme de la force. Pas assez de séances : on le dit, on n'invente rien.
import { EXOS } from './data.js';
import { sorted, exoName, isBand, fr, dur } from './store.js';
import { bodyLog } from './stats.js';
import { figure } from './anim.js';
import { esc, plural } from './ui.js';

const JOUR = 864e5;
// Part du poids du corps soulevée, par famille : sert seulement à comparer deux séries au lest différent.
const PART = { dips: 0.95, pompes: 0.65, pecs: 0.65, jambes: 0.9, dos: 0.6 };
const corps = (name) => (isBand(name) ? 0 : ((bodyLog()[0] || {}).kg || 70) * (PART[(EXOS[name] || {}).g] || 0.6));
export const val = (s) => s.r || s.t || 0;
// La valeur d'une série : secondes pour une tenue ; sinon le poids déplacé et les répétitions (formule d'Epley).
export const valeur = (name, s) => (s.r ? Math.max(1, corps(name) + (s.w || 0)) * (1 + s.r / 30) : s.t || 0);
export const top = (name, sets) => sets.filter((s) => s.done !== false && val(s)).sort((a, b) => valeur(name, b) - valeur(name, a))[0] || null;
const unite = (s, n) => (s.r ? n + ' rép.' : dur(n));
const kilos = (w) => fr(w, 1) + ' kg';

// Ce qui change entre deux séries : { sens: 1, 0 ou -1, t: '+3 rép.' }. Le lest d'abord s'il a changé.
export function ecart(name, a, b) {
  if (isBand(name) && (a.w || 0) !== (b.w || 0)) return { sens: valeur(name, b) > valeur(name, a) ? 1 : -1, t: (b.w || 0) > (a.w || 0) ? 'Plus dur' : 'Plus souple' };
  const q = valeur(name, b) / Math.max(0.01, valeur(name, a)), dw = (b.w || 0) - (a.w || 0), d = val(b) - val(a);
  const sens = Math.abs(q - 1) < 0.005 ? 0 : q > 1 ? 1 : -1;
  const n = (x, u) => (x > 0 ? '+' : '−') + u(Math.abs(x));
  return { sens, t: !sens ? 'Pareil' : dw && Math.sign(dw) === sens ? n(dw, kilos) : n(d || dw, (x) => (d ? (b.r ? x + ' rép.' : x + ' s') : kilos(x))) };
}
export const serie = (s, name) => unite(s, val(s)) + (s.w && !isBand(name) ? ' à ' + kilos(s.w) : '');

// Une entrée par exercice fait depuis six semaines (course à part), le plus récent d'abord.
export function evolutions() {
  const now = Date.now(), by = new Map();
  for (const w of sorted()) for (const e of w.exercises) {
    if (e.name === 'Running') continue;
    const s = top(e.name, e.sets); if (!s) continue;
    if (!by.has(e.name)) by.set(e.name, []);
    const L = by.get(e.name);
    // Un exercice compté en secondes un jour et en répétitions un autre : on garde l'unité d'aujourd'hui.
    if (!L.length || !!L[0].s.r === !!s.r) L.push({ d: w.start, s });
  }
  const out = [];
  for (const [name, L] of by) {
    if (now - L[0].d > 42 * JOUR) continue;
    // Maintenant : le meilleur des deux dernières séances, pour qu'un jour sans ne fasse pas tout baisser.
    const fin = L.slice(0, 2).sort((a, b) => valeur(name, b.s) - valeur(name, a.s))[0];
    // Avant : la séance la plus proche d'il y a 30 jours ; exercice plus récent : sa première séance, à une semaine au moins.
    const vieux = L.slice(2).filter((x) => L[0].d - x.d >= 21 * JOUR && L[0].d - x.d <= 75 * JOUR).sort((a, b) => Math.abs(L[0].d - a.d - 30 * JOUR) - Math.abs(L[0].d - b.d - 30 * JOUR))[0];
    const un = L[L.length - 1], dep = vieux || (L.length >= 3 && L[0].d - un.d >= 6 * JOUR && L[0].d - un.d <= 75 * JOUR ? un : null);
    const o = { name, n: L.length, pts: L.slice(0, 12).reverse().map((x) => valeur(name, x.s)), fin: fin.s };
    if (dep) Object.assign(o, { dep: dep.s, depuis: dep.d, q: valeur(name, fin.s) / Math.max(0.01, valeur(name, dep.s)) }, ecart(name, dep.s, fin.s));
    out.push(o);
  }
  return out;
}

// Petite courbe. L'échelle couvre toujours au moins 40 % de la valeur : une répétition de plus ne ressemble plus à un exploit.
function courbe(p, sens) {
  if (p.length < 2) return '<svg class="ev-c" viewBox="0 0 76 34" aria-hidden="true"><circle cx="70" cy="17" r="4"/></svg>';
  const hi = Math.max(...p), lo = Math.min(...p), span = Math.max(hi - lo, hi * 0.4, 1), mid = (hi + lo) / 2;
  const P = p.map((v, i) => (5 + i * 65 / (p.length - 1)).toFixed(1) + ',' + (17 - (v - mid) / span * 24).toFixed(1));
  return '<svg class="ev-c s' + sens + '" viewBox="0 0 76 34" aria-hidden="true"><polyline points="' + P.join(' ') + '"/><circle cx="' + P[P.length - 1].split(',')[0] + '" cy="' + P[P.length - 1].split(',')[1] + '" r="4"/></svg>';
}
const rang = (e) => '<button type="button" class="ev" data-act="exo" data-name="' + esc(e.name) + '"><span class="sl-fig">' + figure(e.name, 'still') + '</span><span class="sl-tx"><b>' + esc(exoName(e.name)) + '</b><span>'
  + (e.dep && e.sens ? serie(e.dep, e.name) + ' → ' : '') + serie(e.fin, e.name) + '</span></span>'
  + '<span class="ev-d">' + (e.dep ? courbe(e.pts, e.sens) + '<em class="s' + e.sens + '">' + e.t + '</em>' : '<em>' + (e.n > 2 ? 'Encore récent' : plural(e.n, 'séance', 'séances')) + '</em>') + '</span></button>';

// Sur l'écran Séance : les trois plus belles hausses. Rien à montrer : rien du tout, jamais une carte vide.
export function hausses() {
  const L = evolutions().filter((e) => e.sens > 0).sort((a, b) => b.q - a.q);
  if (!L.length) return '';
  return '<div class="ac-t"><b>Tu progresses</b><button type="button" data-act="porte" data-i="0">Tout voir</button></div><div class="evs">' + L.slice(0, 3).map(rang).join('') + '</div>';
}

// En haut de Progrès : la réponse, puis tous les exercices.
export function viewForce() {
  const L = evolutions(), C = L.filter((e) => e.dep), up = C.filter((e) => e.sens > 0), moins = C.filter((e) => e.sens < 0), neuf = L.filter((e) => !e.dep);
  const ordre = up.sort((a, b) => b.q - a.q).concat(C.filter((e) => !e.sens), moins.sort((a, b) => b.q - a.q));
  const titre = !L.length ? 'Rien à comparer' : !C.length ? 'Encore trop tôt' : up.length ? 'Plus fort sur ' + (up.length === C.length && C.length > 1 ? 'tout' : plural(up.length, 'exercice', 'exercices')) : moins.length > C.length / 2 ? 'En dessous en ce moment' : 'Tu tiens ton niveau';
  const sous = !L.length ? 'Fais une séance, puis une deuxième : tu verras ici ce que tu as gagné.' : !C.length ? 'Il me faut trois séances d’un même exercice, sur une semaine au moins, pour te répondre honnêtement.'
    : 'Sur ' + C.length + ', comparé' + (C.length > 1 ? 's' : '') + ' à il y a un mois ou à ta première séance. Lest compris.';
  let h = '<section class="ev-haut"><h2>' + titre + '</h2>' + (C.length ? '<div class="ev-bar" role="img" aria-label="' + up.length + ' en hausse sur ' + C.length + '">' + ordre.map((e) => '<i class="s' + e.sens + '"></i>').join('') + '</div>' : '') + '<p>' + sous + '</p></section>';
  if (ordre.length) h += '<div class="evs">' + ordre.map(rang).join('') + '</div>';
  if (neuf.length) h += '<div class="ac-t"><b>Pas encore assez de séances</b></div><div class="evs">' + neuf.map(rang).join('') + '</div>';
  return h;
}
