// « Est-ce que je deviens plus fort ? » (v108) : chaque exercice, maintenant contre il y a environ un mois.
// On compare à poids égal, sinon une série sans lest passait pour un gain de répétitions (erreur de la v108).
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

// Ce qui change entre deux séries (v109 : sans jamais mélanger les poids). { sens: 1, 0, -1 ou null, t }
// Même poids : l'écart en répétitions ou en secondes. Plus lourd ET au moins autant de répétitions : plus fort, sans discussion.
// Tout le reste (plus lourd mais moins, plus léger mais plus) ne se compare pas : sens null, on dit que le poids a changé.
export function ecart(name, a, b) {
  const dw = (b.w || 0) - (a.w || 0), d = val(b) - val(a), n = (x, u) => (x > 0 ? '+' : '−') + u(Math.abs(x));
  if (!dw) return { sens: Math.sign(d), t: d ? n(d, (x) => (b.r ? x + ' rép.' : x + ' s')) : 'Pareil' };
  if (dw > 0 ? d >= 0 : d <= 0) return { sens: Math.sign(dw), t: isBand(name) ? (dw > 0 ? 'Plus dur' : 'Plus souple') : n(dw, kilos) };
  return { sens: null, t: isBand(name) ? 'Élastique changé' : 'Poids changé' };
}
// La meilleure série d'une séance, au poids demandé.
export const auPoids = (sets, w) => sets.filter((s) => s.done !== false && val(s) && (s.w || 0) === w).sort((a, b) => val(b) - val(a))[0] || null;
export const serie = (s, name) => unite(s, val(s)) + (s.w && !isBand(name) ? ' à ' + kilos(s.w) : '');

// Une entrée par exercice fait depuis six semaines (course à part), le plus récent d'abord.
// Maintenant = la meilleure série des 21 derniers jours ; avant = la meilleure d'il y a 3 à 9 semaines, AU MÊME POIDS.
export function evolutions() {
  const now = Date.now(), by = new Map();
  for (const w of sorted()) for (const e of w.exercises) {
    if (e.name === 'Running') continue;
    const s = top(e.name, e.sets); if (!s) continue;
    if (!by.has(e.name)) by.set(e.name, []);
    const L = by.get(e.name);
    // Un exercice compté en secondes un jour et en répétitions un autre : on garde l'unité d'aujourd'hui.
    if (!L.length || !!L[0].s.r === !!s.r) L.push({ d: w.start, s, sets: e.sets.filter((x) => !!x.r === !!s.r) });
  }
  const out = [];
  for (const [name, L] of by) {
    if (now - L[0].d > 42 * JOUR) continue;
    const age = (x) => (L[0].d - x.d) / JOUR, mieux = (P, w) => P.map((x) => auPoids(x.sets, w)).filter(Boolean).sort((a, b) => val(b) - val(a))[0] || null;
    let apres = L.filter((x) => age(x) < 21), avant = L.filter((x) => age(x) >= 21 && age(x) <= 63);
    // Exercice commencé il y a moins de trois semaines : sa première séance sert de départ, à six jours au moins.
    if (!avant.length && L.length >= 3 && age(L[L.length - 1]) >= 6 && age(L[L.length - 1]) <= 63) { avant = [L[L.length - 1]]; apres = L.slice(0, -1).filter((x) => age(x) < 21); }
    const o = { name, n: L.length, fin: L[0].s, pts: [] };
    if (avant.length) {
      // Le poids de ta dernière séance d'abord, puis les autres poids pris récemment.
      const poids = [...new Set(apres.flatMap((x) => [x.s].concat(x.sets)).map((s) => s.w || 0))], W = poids.find((w) => mieux(avant, w) && mieux(apres, w));
      if (W !== undefined) {
        const a = mieux(avant, W), b = mieux(apres, W);
        Object.assign(o, { dep: a, fin: b, q: val(b) / val(a), pts: L.slice(0, 16).map((x) => auPoids(x.sets, W)).filter(Boolean).slice(0, 12).reverse().map(val) }, ecart(name, a, b));
      } else {
        const a = avant.map((x) => x.s).sort((x, y) => valeur(name, y) - valeur(name, x))[0], b = L[0].s, c = ecart(name, a, b);
        Object.assign(o, { dep: a, fin: b, q: valeur(name, b) / Math.max(0.01, valeur(name, a)) }, c);
      }
    }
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
  + (e.dep && e.sens !== 0 ? serie(e.dep, e.name) + ' → ' : '') + serie(e.fin, e.name) + '</span></span>'
  + '<span class="ev-d">' + (e.dep ? (e.pts.length > 1 ? courbe(e.pts, e.sens) : '') + '<em class="s' + e.sens + '">' + e.t + '</em>' : '<em>' + (e.n > 2 ? 'Encore récent' : plural(e.n, 'séance', 'séances')) + '</em>') + '</span></button>';

// Sur l'écran Séance : les trois plus belles hausses. Rien à montrer : rien du tout, jamais une carte vide.
export function hausses() {
  const L = evolutions().filter((e) => e.sens > 0).sort((a, b) => b.q - a.q);
  if (!L.length) return '';
  return '<div class="ac-t"><b>Tu progresses</b><button type="button" data-act="porte" data-i="0">Tout voir</button></div><div class="evs">' + L.slice(0, 3).map(rang).join('') + '</div>';
}

// En haut de Progrès : la réponse, puis tous les exercices.
export function viewForce() {
  const L = evolutions(), C = L.filter((e) => e.dep && e.sens !== null), autre = L.filter((e) => e.sens === null), up = C.filter((e) => e.sens > 0), moins = C.filter((e) => e.sens < 0), neuf = L.filter((e) => !e.dep);
  const ordre = up.sort((a, b) => b.q - a.q).concat(C.filter((e) => !e.sens), moins.sort((a, b) => b.q - a.q));
  const titre = !L.length ? 'Rien à comparer' : !C.length ? 'Encore trop tôt' : up.length ? 'Plus fort sur ' + (up.length === C.length && C.length > 1 ? 'tout' : plural(up.length, 'exercice', 'exercices')) : moins.length > C.length / 2 ? 'En dessous en ce moment' : 'Tu tiens ton niveau';
  const sous = !L.length ? 'Fais une séance, puis une deuxième : tu verras ici ce que tu as gagné.' : !C.length ? 'Il me faut trois séances d’un même exercice, sur une semaine au moins, pour te répondre honnêtement.'
    : 'Sur ' + C.length + ', comparé' + (C.length > 1 ? 's' : '') + ' à il y a un à deux mois, ou à ta première séance. Toujours à poids égal.';
  let h = '<section class="ev-haut"><h2>' + titre + '</h2>' + (C.length ? '<div class="ev-bar" role="img" aria-label="' + up.length + ' en hausse sur ' + C.length + '">' + ordre.map((e) => '<i class="s' + e.sens + '"></i>').join('') + '</div>' : '') + '<p>' + sous + '</p></section>';
  if (ordre.length) h += '<div class="evs">' + ordre.map(rang).join('') + '</div>';
  if (autre.length) h += '<div class="ac-t"><b>Le poids a changé</b></div><p class="bl-mot">Impossible de comparer honnêtement : ces exercices ne comptent ni en hausse, ni en baisse.</p><div class="evs">' + autre.map(rang).join('') + '</div>';
  if (neuf.length) h += '<div class="ac-t"><b>Pas encore assez de séances</b></div><div class="evs">' + neuf.map(rang).join('') + '</div>';
  return h;
}
