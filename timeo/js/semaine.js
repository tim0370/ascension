// Ta semaine : le plan des 7 jours (refait tout seul si tu rates un jour) et le bilan du lundi
// (la semaine passée en chiffres, en équivalents parlants, et ce qui t'attend).
import { state, save, sorted, exoName, weekGoal, setText, fr } from './store.js';
import { esc, plural, ACTIONS, ICON, sheet, closeBtn, checkDark } from './ui.js';
import { rotation, title, plan, TYPES, minutes, weakQuality, testDue, isBeginner } from './programme.js';
import { forme, charge, loadOf, monday0, predictions, predLine, checkin, CI } from './forme.js';
import { tally, equiv, tonnes, allRecords } from './bilan.js';
import { rankInfo } from './stats.js';
import { streak } from './quetes.js';

const DAY = 864e5;
const NOMS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const counts = (w) => !w.boss && !w.quick;
const isRun = (w) => w.exercises.length && w.exercises.every((e) => e.name === 'Running');
const sp = (n) => Math.round(n).toLocaleString('fr-FR');
const todo = (d) => d.kind === 'seance' || d.kind === 'course';
// « 3 séances + la course » : la course du dimanche compte dans l'objectif.
export const goalWord = (n) => (n >= 2 ? plural(n - 1, 'séance', 'séances') + ' + la course' : plural(n, 'séance', 'séances'));

// ---------- Les jours où tu ne peux pas (v84, dits au coach) ----------
// state.noDays = { 'AAAA-MM-JJ': date où tu l'as dit } : aucune séance n'y est prévue, le plan se refait autour.
export const dayK = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const isBlocked = (ms) => !!(state.noDays || {})[dayK(ms)];
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
// off = jours à partir d'aujourd'hui, len = combien de jours. Renvoie les dates touchées.
export function blockDays(off, len, on) {
  const N = Object.assign({}, state.noDays || {}), out = [];
  for (const k of Object.keys(N)) if (Date.now() - N[k] > 30 * DAY) delete N[k];
  for (let i = 0; i < len; i++) { const a = addDays(today0(), off + i); out.push(a); if (on) N[dayK(a)] = Date.now(); else delete N[dayK(a)]; }
  state.noDays = N; save();
  return out;
}
// L'heure où tu t'entraînes d'habitude (médiane de tes 15 dernières séances), ou null s'il y en a moins de 5.
export function usualHour() {
  const L = state.workouts.filter((w) => counts(w) && !isRun(w) && w.exercises.length).sort((a, b) => b.start - a.start).slice(0, 15).map((w) => { const d = new Date(w.start); return d.getHours() + d.getMinutes() / 60; });
  if (L.length < 5) return null;
  L.sort((a, b) => a - b);
  return L[Math.floor(L.length / 2)];
}
// Hier était un de tes jours possibles, sans séance, et il en reste à faire cette semaine : séance ratée.
export function missedYesterday(P) {
  P = P || weekPlan();
  const ti = (new Date().getDay() + 6) % 7, y = P.days[ti - 1];
  return y && !y.done.length && P.poss && P.poss.includes(y.i) && !y.blocked && P.left > 0 ? y : null;
}

// ---------- Le plan de la semaine ----------
// Jours possibles (settings.days) : les seuls jours où une séance peut être prévue. Vide = tous les jours.
// Le dimanche garde la course ; avec « séance + course le dimanche » (settings.sunBoth), il porte aussi une séance.
export const possibleDays = () => { const L = state.settings.days || []; return L.length ? L : null; };
export const sunBoth = () => (state.settings.sunBoth === undefined ? !!possibleDays() : !!state.settings.sunBoth);
// Les meilleurs jours parmi les candidats : le plus d'écart possible entre deux séances, puis le moins de séances collées, puis le plus tôt.
function spread(cand, k, last) {
  if (k >= cand.length) return cand.slice();
  let best = null, bs = null;
  const rec = (start, acc) => {
    if (acc.length === k) {
      const idx = (last >= 0 ? [last] : []).concat(acc.map((d) => d.i));
      const g = []; for (let j = 1; j < idx.length; j++) g.push(idx[j] - idx[j - 1]);
      const s = [Math.min(state.settings.noProg ? 7 : 2, g.length ? Math.min(...g) : 7), // v110 : avec le programme, deux jours d'écart suffisent, puis le plus tôt
        -g.filter((x) => x === 1).length, -acc.reduce((n, d) => n + d.i, 0)];
      if (!bs || s[0] > bs[0] || (s[0] === bs[0] && (s[1] > bs[1] || (s[1] === bs[1] && s[2] > bs[2])))) { bs = s; best = acc.slice(); }
      return;
    }
    for (let j = start; j < cand.length; j++) { acc.push(cand[j]); rec(j + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return best;
}
export function weekPlan() {
  const now = Date.now();
  const mon = monday0(now);
  const ti = (new Date().getDay() + 6) % 7;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const a = addDays(mon, i), b = addDays(mon, i + 1);
    const ws = state.workouts.filter((w) => w.start >= a && w.start < b && counts(w)).sort((x, y) => x.start - y.start);
    days.push({ i, a, name: NOMS[i], letter: LETTRES[i], done: ws, today: i === ti, past: i < ti, blocked: isBlocked(a), kind: ws.length ? 'done' : i < ti ? 'repos' : null });
  }
  const doneN = days.reduce((n, d) => n + d.done.length, 0);
  const goal = weekGoal();
  let left = Math.max(0, goal - doneN);
  const poss = possibleDays(), both = sunBoth();
  const ok = (d) => (!poss || poss.includes(d.i)) && !d.blocked;
  const runDone = days.some((d) => d.done.some(isRun));
  const vit = rankInfo().q.slice().sort((a, b) => a.score - b.score)[0].id === 'vitesse';
  const sun = days[6];
  if (!runDone && !sun.blocked) { sun.run = true; sun.runLabel = vit ? 'Course rapide' : 'Course'; sun.runSub = vit ? 'Ta vitesse est ta qualité la plus basse : vise ton allure record' : 'Endurance et vitesse'; if (left) left -= 1; }
  const lift = (d) => d.done.filter((w) => !isRun(w)).length;
  // Candidats : aujourd'hui (sans séance faite) et les jours d'après, seulement les jours possibles.
  let cand = days.filter((d) => d.i >= ti && ok(d) && !lift(d) && (d.i === 6 ? !sun.run || both : !d.done.length));
  if (cand.length > left && cand[0] && cand[0].today && forme().low) cand = cand.slice(1); // forme basse : repos aujourd'hui si on a de la marge
  const lastI = Math.max(-1, ...days.filter((d) => d.i < ti && lift(d)).map((d) => d.i));
  const pick = left ? spread(cand, left, lastI) : [];
  const types = rotation(pick.length);
  pick.forEach((d, j) => { d.kind = 'seance'; d.type = types[j]; d.label = title(types[j]); d.sub = 'environ ' + minutes(plan(types[j], ''), types[j] === 'test') + ' min' + (d.run ? ', puis la course' : ''); d.desc = /^fb/.test(types[j]) ? TYPES[types[j]].desc : ''; });
  if (sun.run && sun.kind !== 'seance') { sun.kind = 'course'; sun.label = sun.runLabel; sun.sub = sun.runSub; }
  for (const d of days) if (!d.kind || d.kind === 'done') d.kind = d.done.length ? 'done' : 'repos';
  // Jours possibles encore libres : la séance peut y glisser si un jour prévu saute.
  const spare = cand.filter((d) => !pick.includes(d) && d.kind !== 'course');
  for (const d of spare) d.spare = true;
  return { days, doneN, goal, left: Math.max(0, goal - doneN), missing: Math.max(0, left - pick.length), spare, poss };
}
// La ligne « aujourd'hui » du plan, partagée par la carte, la tuile et le coach.
export function todayLine(P) {
  P = P || weekPlan();
  const t = P.days.find((d) => d.today);
  const nxt = P.days.find((d) => d.i > t.i && (d.kind === 'seance' || d.kind === 'course'));
  const alt = P.spare.find((d) => d.i > t.i);
  if (t.kind === 'seance') return 'Aujourd’hui : ' + t.label + (t.run ? ' et la course' : '') + (alt ? ', ou ' + alt.name.toLowerCase() + ' si tu ne peux pas' : '');
  if (t.kind === 'course') return 'Aujourd’hui : ' + t.label.toLowerCase() + (t.done.length ? ' (séance faite)' : '');
  if (t.done.length) return 'Aujourd’hui : fait' + (P.left ? ', encore ' + plural(P.left, 'séance', 'séances') + ' cette semaine' : '');
  if (!P.left && !nxt) return 'Aujourd’hui : repos, ta semaine est faite';
  return 'Aujourd’hui : repos' + (nxt ? ', prochaine séance ' + nxt.name.toLowerCase() : '') + (t.spare ? ' (tu peux la faire aujourd’hui si tu veux)' : '');
}

// Sept petits soleils : levé = séance faite, à moitié levé = prévue, couché = repos.
export function soleils(P) {
  P = P || weekPlan();
  return '<button type="button" class="sols" data-act="plan" aria-label="Ta semaine : ' + Math.min(P.doneN, P.goal) + ' séances faites sur ' + P.goal + '">' + P.days.map((d) => '<span class="' + (d.done.length ? 'fait' : d.kind === 'repos' ? 'rep' : 'prev') + (d.today ? ' auj' : '') + '"><i></i><em>' + d.letter + '</em></span>').join('') + '</button>';
}
export function weekCard() {
  const P = weekPlan();
  const line = todayLine(P);
  return '<section class="glass card col tap tint t-blue" role="button" tabindex="0" data-act="plan" style="gap:14px"><div class="row between" style="gap:10px"><span class="h2">Ta semaine</span>'
    + '<span class="row small mut" style="gap:4px;white-space:nowrap">' + (P.doneN >= P.goal ? 'Objectif atteint' : Math.min(P.doneN, P.goal) + ' sur ' + P.goal) + ICON.chev + '</span></div>'
    + '<div class="week">' + P.days.map((d) => '<div class="day' + (d.done.length && !todo(d) ? ' done' : ' k-' + d.kind) + (d.today ? ' today' : '') + '"><span class="dot">' + (d.done.length && !todo(d) ? checkDark : d.kind === 'course' ? '<i class="kd run"></i>' : d.kind === 'seance' ? '<i class="kd"></i>' : '') + '</span><span class="small">' + d.letter + '</span></div>').join('') + '</div>'
    + '<span class="small mut">' + esc(line) + ' · objectif ' + P.goal + ' (' + goalWord(P.goal) + ')</span></section>';
}

function sheetPlan() {
  const P = weekPlan();
  const st = streak();
  let h = '<div class="col" style="gap:4px"><span class="label violet">' + Math.min(P.doneN, P.goal) + ' sur ' + plural(P.goal, 'séance', 'séances') + ' · flamme de ' + plural(st.n, 'semaine', 'semaines') + '</span><h1 class="h1">Ta semaine</h1></div><div class="list">';
  for (const d of P.days) {
    const head = '<span style="font-weight:600' + (d.today ? ';color:var(--gold)' : '') + '">' + d.name + ' ' + new Date(d.a).getDate() + (d.today ? ' · aujourd’hui' : '') + '</span>';
    if (d.done.length) { for (const w of d.done) h += '<button type="button" class="item" data-act="detail" data-id="' + esc(w.id) + '"><span class="kdot done"></span><div class="col grow" style="gap:2px;min-width:0">' + head + '<span class="small mut">Fait · ' + esc(w.title) + '</span></div>' + ICON.chev + '</button>'; if (!todo(d)) continue; }
    if (d.kind === 'seance') h += '<button type="button" class="item" data-act="prog" data-type="' + d.type + '"><span class="kdot seance"></span><div class="col grow" style="gap:2px;min-width:0">' + head + '<span class="small mut">' + esc(d.label) + ' · ' + esc(d.sub) + '</span>' + (d.desc ? '<span class="small mut">' + esc(d.desc.replace(/^./, (c) => c.toUpperCase())) + '</span>' : '') + '</div>' + ICON.chev + '</button>';
    else if (d.kind === 'course') h += '<button type="button" class="item" data-act="gps"><span class="kdot course"></span><div class="col grow" style="gap:2px;min-width:0">' + head + '<span class="small mut">' + esc(d.label) + ' · ' + esc(d.sub) + '</span></div>' + ICON.chev + '</button>';
    else if (d.blocked && !d.past) h += '<button type="button" class="item" data-act="noday-undo" data-k="' + dayK(d.a) + '"><span class="kdot"></span><div class="col grow" style="gap:2px;min-width:0">' + head + '<span class="small mut">Pas possible, tu l’as dit au coach · touche si finalement tu peux</span></div>' + ICON.chev + '</button>';
    else if (d.spare) h += '<button type="button" class="item" data-act="prog"><span class="kdot"></span><div class="col grow" style="gap:2px;min-width:0">' + head + '<span class="small mut">Repos prévu · jour possible si un autre saute</span></div>' + ICON.chev + '</button>';
    else h += '<div class="item"><span class="kdot"></span><div class="col grow" style="gap:2px">' + head + '<span class="small mut">' + (d.past ? 'Repos' : 'Repos') + '</span></div></div>';
  }
  const fx = state.settings.days || [];
  h += '</div>' + (P.missing ? '<span class="small" style="color:#FFB4BE">' + plural(P.missing, 'séance ne rentre', 'séances ne rentrent') + ' plus dans tes jours possibles cette semaine. Ajoute un jour ci-dessous si tu peux.</span>' : '')
    + '<div class="col" style="gap:8px"><span class="label">Tes jours possibles</span><div class="dayfix">' + NOMS.map((n, i) => '<button type="button" class="pill sm ' + (fx.includes(i) ? 'gold-btn' : 'glass') + '" data-act="day-fix" data-i="' + i + '" aria-label="' + n + '">' + LETTRES[i] + '</button>').join('') + '</div><span class="small mut">' + (fx.length ? 'Les jours où tu peux t’entraîner. Aucune séance n’est prévue ailleurs ; si un jour saute, la séance passe au jour possible suivant.' : 'Choisis les jours où tu peux t’entraîner : sinon, l’app répartit les séances sur toute la semaine.') + '</span></div>'
    + '<div class="list"><button type="button" class="item" data-act="sun-both"><div class="col grow" style="gap:2px"><span style="font-weight:600">Le dimanche : séance + course</span><span class="small mut">' + (sunBoth() ? 'Oui : le dimanche, une séance puis ta course.' : 'Non : le dimanche, seulement la course.') + '</span></div><span class="sw' + (sunBoth() ? ' on' : '') + '"><i></i></span></button>'
    + '<button type="button" class="item" data-act="vac"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + ((state.settings.vac || 0) > Date.now() ? 'Mode vacances jusqu’au ' + new Date(state.settings.vac).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : 'Mode vacances') + '</span><span class="small mut">' + ((state.settings.vac || 0) > Date.now() ? 'Touche pour l’arrêter.' : '2 semaines : 3 séances courtes par semaine suffisent, ta flamme est gardée.') + '</span></div>' + ICON.chev + '</button></div>';
  h += '<section class="glass card why"><span class="label violet">Pourquoi ' + P.goal + ' par semaine</span>'
    + '<span class="whyl">' + (P.goal >= 3 ? goalWord(P.goal).replace(/^./, (c) => c.toUpperCase()) + ' du dimanche : c’est le rythme que tu as choisi. Les séances sont espacées au maximum sur tes jours possibles, pour récupérer entre deux.' : P.goal + ' séances : c’est l’objectif réglé dans les Réglages. Il se change quand tu veux.') + '</span>'
    + '<span class="whyl">Atteindre l’objectif fait grandir ta flamme d’une semaine. Toutes les 4 semaines réussies, tu gagnes un bouclier qui sauve une semaine ratée.</span>'
    + '<span class="whyl">Les pompes du jour, les programmes de 30 jours et ton ombre ne comptent pas : seules les vraies séances et la course comptent.</span></section>'
    + '<span class="small mut">Le plan se refait tout seul : si tu rates un jour, les séances qui restent passent sur tes jours possibles suivants. Si ta forme est basse le matin et qu’il reste un jour de marge, le repos passe en premier. La course reste le dimanche.</span>'
    + '<div class="row" style="gap:8px"><button type="button" class="pill sm glass grow" data-act="lundi">Semaine dernière</button><button type="button" class="pill sm glass grow" data-act="week">Historique</button></div>';
  sheet(h + closeBtn);
}

// ---------- Équivalents parlants ----------
export function funFacts(t) {
  const out = [];
  if (t.kg >= 100) out.push('Tu as soulevé ' + tonnes(t.kg) + ', soit environ ' + equiv(t.kg) + '.');
  if (t.pompes >= 20) {
    const m = t.pompes * 0.3;
    out.push('Tes ' + sp(t.pompes) + ' pompes ont fait monter ta poitrine de ' + sp(m) + ' m' + (m >= 330 ? ', soit ' + fr(m / 330, 1) + ' fois la tour Eiffel.' : m >= 50 ? ', soit ' + fr(m / 50, 1) + ' fois l’Arc de Triomphe.' : ', la hauteur d’un immeuble de ' + Math.max(1, Math.round(m / 3)) + ' étages.'));
  }
  if (t.km >= 1) out.push(fr(t.km, 1) + ' km courus' + (t.km >= 42.195 ? ', soit ' + fr(t.km / 42.195, 1) + ' marathon' + (t.km >= 84.39 ? 's' : '') + '.' : ', soit ' + sp(t.km / 0.4) + ' tours de piste.'));
  if (t.min >= 100) { const n = Math.round(t.min / 110); out.push(fr(t.min / 60, 1) + ' h d’effort, la durée de ' + (n > 1 ? n + ' films' : 'un film') + '.'); }
  if (t.dips >= 20) out.push('Tes ' + sp(t.dips) + ' dips : comme monter ' + sp(t.dips * 0.35 / 3) + ' étages à la force des bras.');
  return out;
}

// ---------- Le bilan du lundi ----------
const lastMonday = () => monday0(Date.now()) - 7 * DAY;
function inWeek(m) { return sorted().filter((w) => w.start >= m && w.start < addDays(m, 7)); }
export function lundiBanner() {
  const m = lastMonday();
  const dow = (new Date().getDay() + 6) % 7;
  if (dow > 1 || state.settings.lundiSeen === m || !inWeek(m).length) return '';
  return '<section class="glass card row tap tint t-gold" role="button" tabindex="0" data-act="lundi"><span class="ico" style="color:var(--gold)">' + ICON.star + '</span><div class="col grow" style="gap:2px;min-width:0"><span class="h2">Ton bilan de la semaine</span><span class="small mut">Tes chiffres, tes records et ta semaine qui commence.</span></div>' + ICON.chev + '</section>';
}
function sheetLundi(mArg) {
  const m = mArg || lastMonday();
  if (!mArg) { state.settings.lundiSeen = m; save(); }
  const ws = inWeek(m), prevWs = inWeek(m - 7 * DAY);
  const t = tally(ws), p = tally(prevWs);
  const real = ws.filter(counts).length;
  const goal = weekGoal();
  const ok = real >= goal;
  const fin = addDays(m, 6);
  const fmt = (ms, mo) => new Date(ms).toLocaleDateString('fr-FR', mo ? { day: 'numeric', month: 'long' } : { day: 'numeric' });
  const delta = (a, b) => (!b ? '' : a > b ? ' <span style="color:var(--vert)">+' + Math.round(((a - b) / b) * 100) + ' %</span>' : a < b ? ' <span class="mut">' + Math.round(((a - b) / b) * 100) + ' %</span>' : '');
  let h = '<div class="col" style="gap:4px"><span class="label" style="color:var(--gold)">Du ' + fmt(m) + ' au ' + fmt(fin, true) + '</span><h1 class="h1">Bilan de ta semaine</h1></div>';
  h += '<section class="glass card col center" style="gap:6px;padding:22px 16px"><span class="num ' + (ok ? 'gold-text' : '') + '" style="font-size:48px;line-height:1">' + real + '<span class="mut" style="font-size:22px"> / ' + goal + '</span></span><span class="small" style="color:var(--soft)">' + (ok ? 'Objectif atteint. Ta flamme grandit.' : real ? 'Objectif manqué de ' + plural(goal - real, 'séance', 'séances') + '.' : 'Semaine sans séance.') + '</span></section>';
  h += '<div class="stats3 glass card"><div><span class="num" style="font-size:22px">' + t.sets + '</span><span class="small mut">séries' + delta(t.sets, p.sets) + '</span></div><div><span class="num" style="font-size:22px">' + tonnes(t.kg) + '</span><span class="small mut">soulevées</span></div><div><span class="num" style="font-size:22px">' + t.recs.length + '</span><span class="small mut">records</span></div></div>';
  const F = funFacts(t);
  if (F.length) h += '<section class="glass card col" style="gap:8px"><span class="label" style="color:var(--gold)">En vrai, ça fait</span>' + F.map((x) => '<span class="small" style="color:var(--soft)">' + esc(x) + '</span>').join('') + '</section>';
  if (t.recs.length) h += '<section class="glass card col" style="gap:8px"><span class="label" style="color:var(--gold)">Tes records</span>' + t.recs.slice(0, 6).map((r) => '<div class="row between" style="gap:10px"><span class="small" style="font-weight:600">' + esc(exoName(r.name)) + '</span><span class="small mut" style="white-space:nowrap">' + esc(setText(r.set, r.name)) + '</span></div>').join('') + '</section>';
  // Charge et forme
  const lw = ws.reduce((n, w) => n + loadOf(w), 0), lp = prevWs.reduce((n, w) => n + loadOf(w), 0);
  const cis = Array.from({ length: 7 }, (_, i) => checkin(addDays(m, i) + 12 * 3600e3)).filter(Boolean);
  h += '<section class="glass card col" style="gap:8px"><span class="label violet">Charge et forme</span><span class="small" style="color:var(--soft)">Charge : ' + Math.round(lw) + ' points' + (lp ? ' (' + (lw >= lp ? '+' : '') + Math.round(((lw - lp) / lp) * 100) + ' % par rapport à la semaine d’avant)' : '') + '.</span>'
    + (cis.length ? '<span class="small" style="color:var(--soft)">' + plural(cis.length, 'bilan du matin', 'bilans du matin') + ' : sommeil moyen « ' + CI[0].o[Math.round(cis.reduce((n, c) => n + c.s, 0) / cis.length) - 1] + ' », énergie « ' + CI[2].o[Math.round(cis.reduce((n, c) => n + c.e, 0) / cis.length) - 1].toLowerCase() + ' ».</span>' : '<span class="small mut">Aucun bilan du matin cette semaine : fais-le, ton score de forme sera plus juste.</span>') + '</section>';
  // Ce qui arrive
  if (!mArg) {
    const pr = predictions().slice(0, 3);
    const q = weakQuality();
    const P = weekPlan();
    h += '<section class="glass card col" style="gap:8px"><span class="label violet">Cette semaine</span>'
      + '<span class="small" style="color:var(--soft)">' + (testDue() ? 'Semaine de re-test : tes lettres vont se mettre à jour.' : 'Objectif : ' + plural(P.goal, 'séance', 'séances') + '.' + (isBeginner() ? ' Ta séance point faible vise ' + q.name.toLowerCase() + ' (' + q.letter + ').' : '')) + '</span>'
      + (pr.length ? '<span class="small mut">Records prévus :</span>' + pr.map((x) => '<span class="small" style="color:var(--soft)">' + esc(predLine(x)) + '</span>').join('') : '') + '</section>';
  }
  h += '<div class="row" style="gap:8px"><button type="button" class="pill sm glass grow" data-act="lundi-at" data-m="' + (m - 7 * DAY) + '">Semaine d’avant</button>' + (m < lastMonday() ? '<button type="button" class="pill sm glass grow" data-act="lundi-at" data-m="' + (m + 7 * DAY) + '">Semaine d’après</button>' : '') + '</div>';
  sheet(h + closeBtn, 1, 'full');
  import('./app.js').then((a) => { if (!mArg) a.render(); });
}

Object.assign(ACTIONS, {
  plan: () => sheetPlan(),
  'sun-both': () => { state.settings.sunBoth = !sunBoth(); save(); sheetPlan(); import('./app.js').then((a) => a.render()); },
  'noday-undo': (el) => { const N = Object.assign({}, state.noDays || {}); delete N[el.dataset.k]; state.noDays = N; save(); if (document.querySelector('#sheet .dayfix')) sheetPlan(); import('./app.js').then((a) => a.render()); },
  'day-fix': (el) => { const i = +el.dataset.i, L = (state.settings.days || []).slice(); const k = L.indexOf(i); if (k >= 0) L.splice(k, 1); else L.push(i); state.settings.days = L.sort(); save(); sheetPlan(); import('./app.js').then((a) => a.render()); },
  vac: () => { const on = (state.settings.vac || 0) > Date.now(); const V = state.settings.vacs = state.settings.vacs || []; if (on) { if (V.length) V[V.length - 1][1] = Date.now(); state.settings.vac = 0; } else { state.settings.vac = Date.now() + 14 * DAY; V.push([Date.now(), state.settings.vac]); } save(); sheetPlan(); import('./app.js').then((a) => a.render()); },
  lundi: () => sheetLundi(0),
  'lundi-at': (el) => sheetLundi(+el.dataset.m),
});
