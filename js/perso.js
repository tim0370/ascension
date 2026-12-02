// v87 : ton personnage. Il te représente (emblème du profil, animation de démarrage), choisi une fois,
// changeable dans les Réglages. On le reconnaît par son nom et sa légende, pas par le dessin.
// Emblèmes 3D faits avec Blender (muscu/.tmp-test/blender/emblemes/emblemes.py), rangés dans img/perso/.
import { state, save } from './store.js';
import { esc, ACTIONS, sheet, closeSheet } from './ui.js';
import { intro } from './flammes.js';

const rerender = () => import('./app.js').then((a) => a.render());

export const PERSOS = [
  ['musashi', 'Miyamoto Musashi', '#9FB0C4', 'Plus de 60 duels, jamais vaincu. Il se battait avec deux sabres à la fois.'],
  ['kintaro', 'Kintarō', '#E0A93A', 'L’enfant d’or des montagnes. Il luttait avec les ours, une hache plus grande que lui sur l’épaule.'],
  ['benkei', 'Benkei', '#D9473F', 'Le moine géant aux sept armes. Il a tenu un pont seul contre une armée, debout jusqu’au bout.'],
  ['daruma', 'Daruma', '#D8443A', 'Tombe sept fois, relève-toi huit. On lui peint un œil pour un vœu, l’autre quand il est réalisé.'],
  ['ushiwaka', 'Ushiwakamaru', '#6C86F0', 'Petit et léger, entraîné en secret dans la montagne. Il a battu le géant Benkei sur un pont.'],
  ['raiden', 'Raiden', '#3FB8F0', 'Le lutteur de sumo le plus fort de l’histoire : 254 victoires pour 10 défaites.'],
  ['wusong', 'Wu Song', '#EE8A2A', 'Le héros qui a tué un tigre à mains nues, seul sur la colline.'],
  ['mouromets', 'Ilya Mouromets', '#8FB86A', 'Cloué au lit jusqu’à 33 ans, il s’est levé et il est devenu le plus grand héros russe.'],
  ['sviatogor', 'Sviatogor', '#A9A0C4', 'Le géant si fort que la terre avait du mal à le porter. Il a transmis sa force à Ilya.'],
].map(([k, name, col, legend]) => ({ k, name, col, legend, img: 'img/perso/' + k + '.webp' }));

export const persoNow = () => PERSOS.find((p) => p.k === state.settings.perso) || null;
// Emblème rond du personnage (null s'il n'en a pas choisi : on garde alors l'ancien emblème de rang).
export const persoImg = (cls) => { const p = persoNow(); return p ? '<img class="pimg ' + (cls || '') + '" src="' + p.img + '" alt="' + esc(p.name) + '">' : ''; };

// Animation de démarrage avec le personnage (sound = seulement après un toucher : l'iPhone bloque le son sinon).
export function playPerso(p, sound) {
  if (!p) return;
  intro({ emblem: p.img, name: p.name, col: p.col, sound: sound ? 'media/demarrage.m4a' : null });
}

export function sheetPerso(first) {
  const cur = state.settings.perso;
  const h = '<div class="col" style="gap:6px"><h1 class="h1">' + (first ? 'Choisis ton personnage' : 'Ton personnage') + '</h1>'
    + '<span class="mut">Il te représente dans l’app : sur ton profil et à chaque ouverture. ' + (first ? 'Tu pourras changer dans les Réglages.' : 'Touche-en un pour le choisir.') + '</span></div>'
    + '<div class="pgrid">' + PERSOS.map((p) => '<button type="button" class="pcardp' + (p.k === cur ? ' on' : '') + '" data-act="perso-pick" data-k="' + p.k + '" style="--c:' + p.col + '">'
      + '<img src="' + p.img + '" alt=""><b>' + esc(p.name) + '</b><small>' + esc(p.legend) + '</small>' + (p.k === cur ? '<span class="ptag">Ton personnage</span>' : '') + '</button>').join('') + '</div>'
    + (first ? '<button type="button" class="pill sm glass wide" data-act="perso-later">Plus tard</button>' : '');
  sheet(h, 1, 'perso');
}

Object.assign(ACTIONS, {
  perso: () => sheetPerso(false),
  'perso-pick': (el) => {
    const p = PERSOS.find((x) => x.k === el.dataset.k); if (!p) return;
    state.settings.perso = p.k; state.settings.persoAsked = true; save();
    closeSheet(); rerender(); playPerso(p, true);
  },
  'perso-later': () => { state.settings.persoAsked = true; save(); closeSheet(); },
});
