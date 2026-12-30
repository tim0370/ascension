// La première séance de calisthénie (v98, 30/12/2026) : une routine à part, ajoutée seulement au programme complet.
// Tant qu'elle n'a pas été faite une fois, elle prend la place de la séance du jour sur l'accueil (accueil.js).
// how = la consigne écrite sous le nom de l'exercice, rest = repos en secondes, coach = la version plus facile.
import { state } from './store.js';

const x = (n, v) => Array.from({ length: n }, () => Object.assign({ r: 0, w: 0, t: 0 }, v));
export const CALI = { id: 'cali1', title: 'Calisthénie', label: 'Calisthénie', fixed: true, exercises: [
  { name: 'Shoulder Taps', sets: x(1, { r: 20 }), rest: 30, how: 'Échauffement. 1 minute de cercles de poignets, puis à quatre pattes, mains à plat, avance doucement les épaules 10 fois. Ensuite 20 touchers : en position de pompe, une main va toucher l’épaule d’en face.' },
  { name: 'Handstand Hold', sets: x(4, { t: 20 }), rest: 75, how: 'Ventre face au mur : mains au sol, monte les pieds sur le mur en reculant les mains vers lui. Doigts écartés, bras tendus, pousse le sol. Redescends en marchant, avant d’être à bout.', coach: 'Trop dur ? Reste plus loin du mur, le corps en biais.' },
  { name: 'Crow Pose', sets: x(4, { t: 10 }), rest: 45, how: 'Accroupi, mains à plat, genoux posés sur l’arrière des bras. Penche-toi en avant jusqu’à décoller les pieds. Un coussin devant la tête.', coach: 'Trop dur ? Décolle un seul pied à la fois.' },
  { name: 'Planche Lean', sets: x(3, { t: 15 }), rest: 60, how: 'Position de pompe, bras tendus. Avance les épaules devant les mains, les pieds restent au sol, et tiens.', coach: 'Trop dur ? Avance moins les épaules.' },
  { name: 'Planche Hold (Tuck)', sets: x(3, { t: 3 }), rest: 60, how: 'Accroupi, mains au sol, bras tendus. Penche-toi en avant et décolle les pieds, genoux contre la poitrine, sans les poser sur les bras. Une seconde, c’est déjà bien.', coach: 'Ça ne décolle pas ? Garde la pointe d’un pied au sol.' },
  { name: 'Elevated Pike Push Up', sets: x(4, { r: 6 }), rest: 90, how: 'Pieds sur le banc, fesses en l’air, corps en V à l’envers. La tête descend vers le sol, un peu devant les mains, puis tu repousses.', coach: 'Trop dur ? Pareil, avec les pieds au sol.' },
  { name: 'Inverted Row', sets: x(3, { r: 8 }), rest: 75, how: 'Allongé sous les barres de dips, une main sur chaque barre, corps droit, talons au sol. Tire la poitrine vers les barres. Vérifie d’abord qu’elles ne bougent pas.', coach: 'Trop dur ? Plie les genoux, pieds à plat.' },
  { name: 'Tuck L-Sit', sets: x(3, { t: 10 }), rest: 60, how: 'Sur les barres de dips, bras tendus, épaules basses. Monte les genoux contre la poitrine et tiens.', coach: 'Trop dur ? Monte un genou à la fois.' },
] };

// Une seule fois, et seulement chez lui : programme complet et historique fourni (pas sur le téléphone de sa sœur).
export function addCali(list) {
  if (state.settings.g98) return false;
  state.settings.g98 = 1;
  if (state.settings.noProg || state.settings.level === 'debutant' || state.workouts.length < 30) return true;
  if (!list.some((r) => r.id === CALI.id)) list.unshift(JSON.parse(JSON.stringify(CALI)));
  return true;
}
// La séance à proposer sur l'accueil, tant qu'elle n'a jamais été faite.
export function caliDue() {
  if (state.settings.noProg || state.settings.level === 'debutant') return null;
  const r = (state.routines || []).find((k) => k.id === CALI.id);
  return r && !state.workouts.some((w) => w.title === CALI.title) ? r : null;
}
