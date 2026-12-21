// Apple Santé (v83). Une web app ne peut pas lire Santé : c'est un Raccourci de l'iPhone qui le fait.
// Il se lance tout seul quand le mode Sommeil se coupe, lit l'heure du coucher, l'heure du lever et les pas,
// et les envoie au programme Cloudflare (/sante?id=…), qui envoie aussi le rappel « bilan du matin ».
// L'app relit ces envois à l'ouverture (/sante/lire). Sans montre : sommeil estimé par l'iPhone, pas de pouls.
// settings.sante = { id, got (dernier envoi reçu), day: { k, at, bed, wake, pas } }.
import { apresIntro } from './soleil.js';
import { state, save } from './store.js';
import { $, esc, ACTIONS, sheet, toast, copyText } from './ui.js';

const API = 'https://ascension-push.tim0370.workers.dev/sante';
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const S = () => state.settings.sante || null;
export const santeOn = () => !!(S() && S().id && S().got);
// Reçu ces 4 derniers jours : le Raccourci marche (sinon le rappel du matin part à heure fixe).
export const santeRecent = () => santeOn() && Date.now() - S().got < 4 * 864e5;

function ensureId() {
  const s = state.settings;
  if (!s.sante) s.sante = {};
  // Même identifiant que les notifications : le serveur peut ainsi envoyer le rappel du matin à ce téléphone.
  if (!s.sante.id) s.sante.id = s.pushId || Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 20);
  save();
  return s.sante.id;
}
export const santeLink = () => API + '?id=' + ensureId();

// Les dates du Raccourci : ISO 8601 (« 2026-11-30T07:02:00+01:00 ») ou texte (« 30 nov. 2026 à 07:02 »).
function hhmm(v) {
  v = String(v || '');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) { const d = new Date(v); if (!isNaN(d)) return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  const m = /(\d{1,2})\s*[:h]\s*(\d{2})/.exec(v);
  return m && +m[1] < 24 && +m[2] < 60 ? pad(+m[1]) + ':' + m[2] : '';
}
function hours(bed, wake) {
  const a = /^(\d{2}):(\d{2})$/.exec(bed), b = /^(\d{2}):(\d{2})$/.exec(wake);
  if (!a || !b) return null;
  let d = (+b[1] * 60 + +b[2]) - (+a[1] * 60 + +a[2]);
  if (d <= 0) d += 1440;
  return d / 60;
}
const steps = (v) => { const n = parseInt(String(v == null ? '' : v).replace(/[^\d]/g, ''), 10); return isFinite(n) && n < 200000 ? n : null; };

// La nuit de ce matin, si le Raccourci l'a envoyée aujourd'hui.
export function santeToday() {
  const s = S(), d = s && s.day;
  return d && d.k === dayKey(Date.now()) ? d : null;
}

let busy = null;
export function santeSync() {
  const s = S();
  if (!s || !s.id || navigator.onLine === false) return Promise.resolve(false);
  if (busy) return busy;
  busy = (async () => {
    try {
      const r = await fetch(API + '/lire', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ id: s.id, rappel: !(state.settings.notifOff || {}).matin }) });
      const L = ((await r.json()) || {}).list || [];
      if (!L.length) return false;
      const was = s.got;
      s.got = L[0].at;
      const t = L.find((x) => dayKey(x.at) === dayKey(Date.now()));
      if (t) {
        let bed = hhmm(t.coucher), wake = hhmm(t.lever);
        const h = hours(bed, wake);
        if (h === null || h < 2 || h > 14) { if (!wake) bed = ''; else bed = h === null ? bed : ''; } // nuit invraisemblable : on garde seulement ce qui tient
        s.day = { k: dayKey(t.at), at: t.at, bed, wake, pas: steps(t.pas) };
      }
      save();
      return s.got !== was;
    } catch (e) { return false; } finally { busy = null; }
  })();
  return busy;
}

// ---------- La fenêtre : comment créer le Raccourci ----------
const STEPS1 = [
  'Ouvre l’app <b>Raccourcis</b>, onglet Raccourcis, touche <b>+</b>. Nomme-le « Ascension Santé ».',
  'Ajoute l’action <b>Rechercher des échantillons de santé</b>. Type : <b>Analyse du sommeil</b>. Ajoute le filtre <b>Date de début</b> « est dans les dernières » <b>12 heures</b>. Trier par : <b>Date de début</b>, ordre : <b>le plus ancien en premier</b>. Limite : <b>1</b>.',
  'Ajoute <b>Obtenir les détails des échantillons de santé</b> et choisis <b>Date de début</b>.',
  'Ajoute <b>Formater la date</b>, format : <b>ISO 8601</b>, avec l’heure.',
  'Ajoute encore <b>Rechercher des échantillons de santé</b> : même réglage, mais trier par <b>Date de fin</b>, ordre : <b>le plus récent en premier</b>. Limite : <b>1</b>.',
  'Ajoute <b>Obtenir les détails des échantillons de santé</b> et choisis <b>Date de fin</b>, puis <b>Formater la date</b> en <b>ISO 8601</b>.',
  'Ajoute <b>Rechercher des échantillons de santé</b> : Type <b>Nombre de pas</b>, filtre <b>Date de début</b> « est dans les dernières » <b>24 heures</b>, <b>Regrouper par : Jour</b>. Puis <b>Calculer les statistiques</b> : <b>Somme</b>.',
  'Ajoute <b>Obtenir le contenu de l’URL</b>. Colle le lien (bouton ci-dessous). Touche la flèche : Méthode <b>POST</b>, Corps de la requête <b>JSON</b>. Ajoute 3 champs de type Texte : <b>coucher</b> = la date formatée de l’étape 4, <b>lever</b> = celle de l’étape 6, <b>pas</b> = la somme de l’étape 7 (touche le champ, puis « Sélectionner la variable »).',
  'Touche <b>▶</b> en bas pour l’essayer. L’iPhone demande l’accès à Santé : autorise le sommeil et les pas. Il doit afficher « Envoyé à Ascension ».',
];
const STEPS2 = [
  'Dans Raccourcis, onglet <b>Automatisation</b>, touche <b>+</b>.',
  'Choisis <b>Concentration</b>, puis <b>Sommeil</b>, et coche <b>Lors de la désactivation</b>.',
  'Choisis <b>Exécuter immédiatement</b> (pas « Demander avant »), puis le raccourci « Ascension Santé ».',
];
const ht = (t) => String(t).replace(/^0(\d)/, '$1').replace(':', ' h ');
const when = (t) => new Date(t).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
const list = (L, o) => L.map((t, i) => '<div class="row" style="gap:12px;align-items:flex-start"><span class="num violet" style="font-size:20px;width:22px;flex:none">' + (i + o) + '</span><span class="small" style="line-height:1.5">' + t + '</span></div>').join('');
let layer2 = false;
export function sheetSante(l2) {
  layer2 = !!l2;
  ensureId();
  const s = S(), d = santeToday();
  let h = '<div class="col" style="gap:6px" id="santesheet"><span class="label violet">Bilan du matin</span><h1 class="h1">Apple Santé</h1><span class="small" style="color:var(--soft)">Un Raccourci de ton iPhone envoie ta nuit et tes pas à Drengr quand ton mode Sommeil se coupe. Ton bilan du matin est déjà rempli, et le rappel arrive pile à ton réveil.</span></div>';
  h += '<section class="glass card col" style="gap:4px">' + (s.got ? '<span style="font-weight:700;color:var(--vert)">Relié</span><span class="small mut">Dernier envoi reçu ' + esc(when(s.got)) + (d && d.wake ? '. Ce matin : ' + (d.bed ? 'couché à ' + ht(d.bed) + ', ' : '') + 'levé à ' + ht(d.wake) + (d.pas != null ? ', ' + d.pas.toLocaleString('fr-FR') + ' pas hier' : '') : '') + '.</span>' : '<span style="font-weight:700">Pas encore relié</span><span class="small mut">Crée le Raccourci une fois (5 minutes), puis l’automatisation. Ensuite tu n’as plus rien à faire.</span>') + '</section>';
  h += '<span class="label">1. Le Raccourci</span><section class="glass card col" style="gap:12px">' + list(STEPS1, 1) + '<button type="button" class="pill glass wide" data-act="sante-copy">Copier le lien pour l’étape 8</button></section>'
    + '<span class="label">2. L’automatisation</span><section class="glass card col" style="gap:12px">' + list(STEPS2, 1) + '</section>'
    + '<button type="button" class="pill gold-btn wide" data-act="sante-check">J’ai lancé le Raccourci : vérifier</button>'
    + '<span class="small mut">Sans montre, l’iPhone estime ton sommeil (ton horaire de sommeil et l’utilisation du téléphone) : tu peux toujours corriger les heures dans le bilan. Si un nom d’action est un peu différent sur ton iPhone, prends le plus proche. Drengr ne reçoit que ces trois chiffres.</span>';
  sheet(h + '<button type="button" class="pill sm glass wide" data-act="' + (l2 ? 'close2' : 'close') + '">' + (l2 ? 'Retour' : 'Fermer') + '</button>', l2 ? 2 : undefined);
}

Object.assign(ACTIONS, {
  'sante-open': (el) => sheetSante(el && el.dataset && el.dataset.l2),
  'sante-copy': async () => { await copyText(santeLink()); toast('Lien copié : colle-le à l’étape 8'); },
  'sante-check': async (el) => {
    if (el) { el.textContent = 'Vérification…'; el.disabled = true; }
    await santeSync();
    const d = santeToday();
    if (santeOn() && Date.now() - S().got < 30 * 60e3) toast(d && d.wake ? 'Reçu : levé à ' + ht(d.wake) + (d.pas != null ? ', ' + d.pas.toLocaleString('fr-FR') + ' pas' : '') : 'Reçu, mais sans heure de lever : vérifie les étapes 5 et 6', true);
    else toast('Rien reçu pour l’instant. Lance le Raccourci avec ▶, puis réessaie.');
    if ($('santesheet')) sheetSante(layer2);
  },
});

// À l'ouverture et à chaque retour dans l'app.
apresIntro(() => setTimeout(() => santeSync(), 900));
document.addEventListener('visibilitychange', () => { if (!document.hidden) santeSync(); });
