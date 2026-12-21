// Démarrage « soleil tranché » (son idée, d'après l'icône de Drengr) : le soleil se lève derrière les collines,
// un trait de lumière le traverse, tout se fige un instant, puis les deux moitiés glissent.
// La dernière image est celle de l'icône. Couches dessinées dans img/demarrage/ (fabriquées par MesApps/drengr-icone/couches.py) ;
// le soleil, la lame et les étincelles sont dessinés ici. Un toucher passe.

const IMG = 'img/demarrage/';
// Moments, en millisecondes
// v95 : plus courte (2,5 s au lieu de 3,7) et plus légère : la couche « multiply » plein écran, recalculée à chaque image, est remplacée par un simple voile.
const LAME = 800, COUP = 1060, FIN = 2500;
// Scène : x de -512 à 512, y de -900 à 1100 (unités de l'icône)
const R = 265, SY = 35, CY = 23, ROT = -24, GLI = 62, ECART = 10;
const TOUCHERS = ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'contextmenu'];
const VITE = 'cubic-bezier(.12,.9,.2,1)';

const CSS = '#intro{position:fixed;inset:0;z-index:9999;background:#0D0520;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}'
  + '#intro .sc{position:absolute;left:0;top:0;width:1024px;height:2000px;transform-origin:0 0;will-change:transform,opacity}'
  + '#intro .sc>*{position:absolute;left:0;top:0;width:1024px;height:2000px;display:block;pointer-events:none}'
  + '#intro .voile{position:absolute;inset:0;pointer-events:none}'
  + '#intro canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}'
  + '#intro .ititre{position:absolute;left:0;right:0;text-align:center;font:800 58px/1 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-2.4px;color:#FFF6E3}'
  + '#intro .irang{position:absolute;left:0;right:0;text-align:center;font:600 18px/1 "Bricolage Grotesque",system-ui,sans-serif;color:#FFD271}'
  + '#intro .iskip{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12px;color:rgba(255,255,255,.35)}'
  + '#intro.vide>*{transition:opacity .28s ease;opacity:0!important}#intro.out{transition:opacity .35s ease;opacity:0}#intro.fast.vide>*{transition-duration:.14s}#intro.fast.out{transition-duration:.2s}'
  + 'html.demarre body>*:not(#intro){opacity:0!important}html.demarre.prepare body>*:not(#intro){opacity:.01!important}html.arrive #app .soleil{opacity:0}'
  + '#intro .vol{position:absolute;inset:0;pointer-events:none}#intro .vol.bas{-webkit-mask:linear-gradient(#000 430px,transparent 492px);mask:linear-gradient(#000 430px,transparent 492px)}'
  + '#intro .vol .dq{transition:none}#intro .vol .soleil{will-change:transform,opacity}#intro .vol .av{position:absolute;left:0;right:0;height:var(--ds);border-radius:50%;background:radial-gradient(circle closest-side,#fff,#FFF6D0 45%,#FFD668 82%,#FFB03A)}#intro .vol .d1 .av{top:0}#intro .vol .d2 .av{bottom:0}';

const f = (n) => n.toFixed(1);
// Le trait : large au milieu, en pointe aux deux bouts (repère de la coupe, centré en 0,0)
function trait(large, bord) {
  const haut = [], bas = [];
  for (let a = -760; a <= 760; a += 40) { const e = Math.pow(1 - Math.abs(a) / 760, .6), w = (large + bord) * e; haut.push(f(a) + ' ' + f(-w)); bas.unshift(f(a) + ' ' + f(w)); }
  return 'M' + haut.join('L') + 'L' + bas.join('L') + 'Z';
}
const VB = 'viewBox="-512 -900 1024 2000"';
const COUPE = 'transform="translate(0 ' + CY + ') rotate(' + ROT + ')"';

function soleilSvg() {
  const a = ROT * Math.PI / 180, d = SY - CY, sx = d * Math.sin(a), sy = d * Math.cos(a); // centre du soleil dans le repère de la coupe
  const moitie = (id, haut) => '<g id="' + id + '" clip-path="url(#ic' + id + ')"><circle cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + R + '" fill="url(#isol)"/>'
    + '<rect class="tr" x="-300" y="' + (haut ? -16 : 0) + '" width="600" height="16" fill="url(#it' + id + ')" clip-path="url(#idisc)" opacity="0"/></g>';
  return '<svg class="sol" ' + VB + '><defs>'
    + '<radialGradient id="isol"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#FFF6D0"/><stop offset=".82" stop-color="#FFD668"/><stop offset="1" stop-color="#FFB03A"/></radialGradient>'
    + '<linearGradient id="itih" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
    + '<linearGradient id="itib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
    + '<clipPath id="icih"><rect x="-400" y="-400" width="800" height="400.4"/></clipPath><clipPath id="icib"><rect x="-400" y="0" width="800" height="400"/></clipPath>'
    + '<clipPath id="idisc"><circle cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + R + '"/></clipPath></defs>'
    + '<g ' + COUPE + '><g id="mh">' + moitie('ih', true) + '</g><g id="mb">' + moitie('ib', false) + '</g></g></svg>';
}

// Ce qui doit attendre la fin de l'animation (synchros, mise à jour) : tout de suite s'il n'y en a pas.
let enCours = null;
export const apresIntro = (fn) => setTimeout(() => { if (enCours) enCours.then(fn); else fn(); }, 0);

export function intro(opts = {}) {
  let libre; enCours = new Promise((r) => { libre = r; });
  const old = document.getElementById('intro'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'intro'; box.setAttribute('aria-hidden', 'true');
  const st = document.createElement('style'); st.textContent = CSS; box.appendChild(st);
  // L'app reste cachée dessous jusqu'à la fin. « prepare » (1 %, sous un fond opaque, donc invisible) la fait dessiner tout de suite,
  // avant l'animation : sinon le téléphone la dessinait d'un coup au moment du passage et l'écran se figeait.
  document.documentElement.classList.add('demarre', 'prepare');
  document.body.appendChild(box);

  let done = false, raf = 0, film = null, scene = null, arme = false, pret = false;
  const timers = [];
  const finish = (fast) => {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    if (fast) box.classList.add('fast');
    // D'abord l'image s'éteint sur le fond uni, ensuite seulement l'app apparaît : jamais les deux images mélangées.
    box.classList.add('vide');
    setTimeout(() => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('demarre', 'prepare');
      requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('out')));
      setTimeout(() => { box.remove(); libre(); enCours = null; setTimeout(() => TOUCHERS.forEach((t) => window.removeEventListener(t, bouclier, true)), fast ? 250 : 100); }, fast ? 260 : 420);
    }, fast ? 150 : 300);
  };
  // v97 : l'accueil prend la suite. Les moitiés se recollent, on avance dans le ciel (les nuages tombent pile sur ceux de l'accueil)
  // et le soleil glisse à sa place en prenant ses couleurs du soir ; le titre, la liste et la barre montent autour. 1 s.
  function suite() {
    if (done) return;
    const bouton = document.querySelector('#app .soleil'), couche = document.body.classList.contains('couche'), but = bouton || (couche && document.querySelector('#soir .sol'));
    if (!scene || !document.body.classList.contains('accueil') || !but || document.querySelector('#sheet > *')) { finish(false); return; }
    done = true; timers.forEach(clearTimeout);
    const { sc, W, k, X0, Y0 } = scene, r = but.getBoundingClientRect(), cx = X0 + 512 * k, cy = Y0 + (900 + SY) * k, s0 = 2 * R * k / r.width;
    const vol = document.createElement('div'); vol.className = 'vol' + (bouton ? '' : ' bas');
    vol.innerHTML = '<div class="soleil"><i class="dq"><i class="dm d1"><i class="av"></i></i><i class="dm d2"><i class="av"></i></i></i>' + (bouton ? '<span class="tx">' + bouton.querySelector('.tx').innerHTML + '</span>' : '') + '</div>';
    const s = vol.firstChild; s.style.cssText = 'position:absolute;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    box.appendChild(vol);
    const an = (e, frames, duration, delay = 0, easing = 'cubic-bezier(.2,.7,.25,1)') => e && e.animate(frames, { duration, delay, easing, fill: 'both' });
    document.documentElement.classList.add('arrive'); document.documentElement.classList.remove('demarre', 'prepare'); box.style.background = 'none';
    // le soleil : recollé, puis à sa place
    const dx = cx - r.left - r.width / 2, dy = cy - r.top - r.height / 2;
    an(sc.querySelector('#mh'), [{ transform: 'translate(' + GLI + 'px,' + -ECART + 'px)' }, { transform: 'none' }], 300, 0, 'cubic-bezier(.5,0,.15,1)');
    an(sc.querySelector('#mb'), [{ transform: 'translate(' + -GLI + 'px,' + ECART + 'px)' }, { transform: 'none' }], 300, 0, 'cubic-bezier(.5,0,.15,1)');
    sc.querySelectorAll('.tr').forEach((t) => an(t, [{ opacity: 1 }, { opacity: 0 }], 160, 140, 'linear'));
    an(s, [{ opacity: 0 }, { opacity: 1 }], 150, 250, 'linear');
    an(s, [{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s0 + ')' }, { transform: 'none' }], 620, 300, 'cubic-bezier(.45,0,.15,1)');
    vol.querySelectorAll('.av').forEach((a) => an(a, [{ opacity: 1 }, { opacity: 0 }], 480, 360, 'ease-in-out'));
    an(vol.querySelector('.tx'), [{ opacity: 0 }, { opacity: 1 }], 260, 700, 'ease-out');
    // le ciel du démarrage avance et laisse la place à celui de l'accueil
    an(sc.querySelector('.sol'), [{ opacity: 1 }, { opacity: 0 }], 70, 335, 'linear'); an(sc.querySelector('.lam'), [{ opacity: 1 }, { opacity: 0 }], 190, 60, 'linear');
    box.querySelectorAll('.ititre,.irang,.iskip').forEach((t) => an(t, [{ opacity: 1 }, { opacity: 0 }], 200, 0, 'ease-out'));
    const haut = parseFloat(getComputedStyle(document.body).getPropertyValue('--haut')) || 44, K = 800 / 1024;
    an(sc, [{ transform: sc.style.transform }, { transform: 'translate(' + (W / 2 - 400) + 'px,' + (-330 - haut) + 'px) scale(' + K + ')' }], 640, 300, 'cubic-bezier(.45,0,.15,1)');
    an(sc, [{ opacity: 1 }, { opacity: 0 }], 400, 420, 'ease-in-out');
    // l'écran monte autour
    const monte = [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], el = [];
    [['#app .ac-haut', 490], ['#app .ac-dit', 540], ['#app .ac-liste', 570], ['#app .ac-plus', 610], ['#app .ac-defis', 640], ['#app .ac-alertes', 670], ['#barre', 650]].forEach(([q, d]) => el.push(an(document.querySelector(q), monte, 480, d)));
    el.push(an(document.getElementById('fab'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], 520, 690, 'cubic-bezier(.34,1.4,.64,1)'));
    if (!bouton) an(vol, [{ opacity: 1 }, { opacity: 0 }], 200, 880, 'linear');
    const fin = () => { if (!box.isConnected) return; cancelAnimationFrame(raf); document.documentElement.classList.remove('arrive'); box.remove(); libre(); enCours = null; setTimeout(() => { el.forEach((a) => a && a.cancel()); TOUCHERS.forEach((t) => window.removeEventListener(t, bouclier, true)); }, 300); };
    setTimeout(fin, bouton ? 970 : 1090);
  }
  // Rien ne passe au travers : tant que l'animation est là (et un court instant après), l'app dessous ne reçoit aucun toucher.
  // Un doigt posé avant que « Toucher pour passer » soit écrit ne compte pas (v96 : celui qui ouvre l'app coupait l'animation).
  // On ferme quand le doigt se lève, pas quand il se pose : sinon la fin du toucher arrivait sur le bouton du dessous.
  const bouclier = (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (e.type === 'pointerdown') arme = pret; else if (e.type === 'pointerup' && arme) { if (film && film.currentTime > COUP + 300) suite(); else finish(true); } };
  TOUCHERS.forEach((t) => window.addEventListener(t, bouclier, { capture: true, passive: false }));

  // Les images d'abord (gardées dans le téléphone). Si elles n'arrivent pas, l'app s'ouvre sans animation.
  const couche = (n) => { const i = new Image(); i.src = IMG + n; i.alt = ''; return i; };
  const ciel = couche('ciel.webp'), nuages = couche('nuages.webp'), collines = couche('collines.webp');
  const garde = opts.stay ? 0 : setTimeout(() => finish(true), 4000);
  Promise.all([ciel, nuages, collines].map((i) => i.decode())).then(calme).then(() => { clearTimeout(garde); if (!done) joue(); }).catch(() => { clearTimeout(garde); finish(true); });

  // On part quand le téléphone a fini de préparer l'app : 3 images de suite sans à-coup, ou 900 ms au plus.
  function calme() {
    return new Promise((ok) => {
      const t0 = performance.now(); let av = t0, n = 0;
      const pas = () => { const t = performance.now(); n = t - av < 40 ? n + 1 : 0; av = t; if (n >= 3 || t - t0 > 900) ok(); else requestAnimationFrame(pas); };
      requestAnimationFrame(pas); setTimeout(ok, 1200);
    });
  }

  function joue() {
    // Sur l'iPhone, la hauteur donnée juste au lancement est parfois trop petite : on prend celle de l'écran.
    const W = innerWidth, H = navigator.standalone === true && innerWidth < innerHeight ? Math.max(innerHeight, screen.height) : innerHeight, k = Math.max(W / 1000, H / 1960);
    const X0 = W / 2 - 512 * k, Y0 = Math.min(0, Math.max(H - 2000 * k, H * .43 - (900 + SY) * k)); // le soleil un peu au-dessus du milieu
    const sc = document.createElement('div'); sc.className = 'sc'; sc.style.transform = 'translate(' + X0 + 'px,' + Y0 + 'px) scale(' + k + ')';
    const monde = document.createElement('div'); monde.className = 'voile'; // tout ce qui tremble au moment du coup
    sc.appendChild(ciel);
    sc.insertAdjacentHTML('beforeend', soleilSvg());
    sc.append(nuages, collines);
    sc.insertAdjacentHTML('beforeend', '<div class="nuit" style="background:#14042E"></div>'
      + '<svg class="lam" ' + VB + '><defs><radialGradient id="ilg"><stop offset="0" stop-color="#FFFBE8"/><stop offset=".4" stop-color="#FFF1C4" stop-opacity=".7"/><stop offset="1" stop-color="#FFE0A0" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="ilb"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FFE7A8" stop-opacity=".7"/><stop offset="1" stop-color="#FF9A4A" stop-opacity="0"/></radialGradient></defs>'
      + '<g ' + COUPE + '><ellipse id="ieclat" rx="620" ry="150" fill="url(#ilb)" opacity="0"/>'
      + '<g id="ifente" opacity="0"><ellipse rx="520" ry="46" fill="url(#ilg)"/><path d="' + trait(13, 4.5) + '" fill="#fff"/><path d="' + trait(13, 0) + '" fill="#06010F"/></g>'
      + '<path id="ifil" d="' + trait(3.4, 0) + '" fill="#fff" opacity="0"/></g></svg>');
    monde.appendChild(sc); box.appendChild(monde); scene = { sc, W, k, X0, Y0 };
    const q = (s) => sc.querySelector(s);
    const an = (e, frames, o) => e.animate(frames, { fill: 'both', easing: 'linear', ...o });

    // 1. Le soleil se lève, la lumière arrive, les nuages avancent doucement.
    const nuit = q('.nuit');
    an(monde, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); // part exactement du fond de l'app, sans saut
    an(nuit, [{ opacity: .94 }, { opacity: 0 }], { duration: 760, easing: 'ease-out' });
    an(q('.sol'), [{ transform: 'translateY(150px)' }, { transform: 'none' }], { duration: 780, easing: 'cubic-bezier(.2,.7,.25,1)' });
    film = an(nuages, [{ transform: 'translateX(-26px)' }, { transform: 'none' }], { duration: FIN, easing: 'cubic-bezier(.3,.5,.4,1)' });

    // 2. La lame passe (90 ms), tout devient sombre et se fige.
    const fil = q('#ifil');
    an(fil, [{ opacity: 1, transform: 'translateX(-1300px)' }, { opacity: 1, transform: 'none' }], { duration: 110, delay: LAME, fill: 'forwards', easing: 'cubic-bezier(.3,0,.2,1)' });
    an(nuit, [{ opacity: 0 }, { opacity: .74, offset: .3 }, { opacity: .8, offset: .96 }, { opacity: 0 }], { duration: COUP - LAME, delay: LAME, fill: 'forwards' });

    // 3. Le coup : les moitiés glissent, la fente s'ouvre, éclat et secousse.
    an(q('#mh'), [{ transform: 'none' }, { transform: 'translate(' + GLI + 'px,' + -ECART + 'px)' }], { duration: 900, delay: COUP, easing: VITE });
    an(q('#mb'), [{ transform: 'none' }, { transform: 'translate(' + -GLI + 'px,' + ECART + 'px)' }], { duration: 900, delay: COUP, easing: VITE });
    sc.querySelectorAll('.tr').forEach((e) => an(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: COUP }));
    an(q('#ifente'), [{ opacity: 1, transform: 'scaleY(.15)' }, { opacity: 1, transform: 'scaleY(1.35)', offset: .3 }, { opacity: 1, transform: 'none' }], { duration: 620, delay: COUP, fill: 'forwards', easing: 'ease-out' });
    an(fil, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: COUP, fill: 'forwards' });
    an(q('#ieclat'), [{ opacity: 0, transform: 'scale(.6,.3)' }, { opacity: 1, transform: 'scale(1,1)', offset: .12 }, { opacity: 0, transform: 'scale(1.25,1.5)' }], { duration: 800, delay: COUP, easing: 'ease-out' });
    const sec = [0, -7, 6, -4, 3, -2, 1, 0];
    an(monde, sec.map((v) => ({ transform: 'translate(' + v + 'px,' + f(-v * .45) + 'px) scale(' + (v ? 1.02 : 1) + ')' })), { duration: 340, delay: COUP, fill: 'none' });

    // 4. Le nom, dans l'ombre des collines.
    const ty = Math.min(H - 150, Y0 + (900 + 470) * k);
    const mot = (cl, t, top, delay) => { const d = document.createElement('div'); d.className = cl; d.textContent = t; d.style.top = top + 'px'; box.appendChild(d); an(d, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay, easing: 'cubic-bezier(.2,.7,.3,1)' }); };
    mot('ititre', 'Drengr', ty, COUP + 260);
    if (opts.name) mot('irang', opts.name, ty + 66, COUP + 420);
    const skip = document.createElement('div'); skip.className = 'iskip'; skip.textContent = 'Toucher pour passer'; box.appendChild(skip);
    an(skip, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 700 });

    // Étincelles jetées le long de la coupe.
    const cv = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr; monde.appendChild(cv);
    const g = cv.getContext('2d'), c = Math.cos(ROT * Math.PI / 180), s = Math.sin(ROT * Math.PI / 180);
    const ox = X0 + 512 * k, oy = Y0 + (900 + CY) * k, parts = [];
    for (let i = 0; i < 70; i++) {
      const sens = Math.random() < .5 ? -1 : 1, a = sens * R * (.15 + Math.random() * .95) * k, v = (160 + Math.random() * 520) * k * sens, n = (Math.random() < .5 ? -1 : 1) * (60 + Math.random() * 420) * k;
      parts.push({ x: ox + a * c, y: oy + a * s, vx: v * c - n * s, vy: v * s + n * c, vie: 500 + Math.random() * 900, r: (2 + Math.random() * 6) * k * 1.3, c: Math.random() < .5 ? '#FFFFFF' : '#FFD27A' });
    }
    const image = () => {
      const t = (box._t ?? (film.currentTime || 0)) - COUP;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (t > 0) for (const p of parts) {
        if (t > p.vie) continue;
        const u = t / 1000, e = (1 - Math.exp(-2.6 * u)) / 2.6, al = 1 - Math.pow(t / p.vie, 2), vx = p.vx * Math.exp(-2.6 * u), vy = p.vy * Math.exp(-2.6 * u) + 90 * u;
        g.globalAlpha = al; g.fillStyle = p.c; g.beginPath();
        g.ellipse(p.x + p.vx * e, p.y + p.vy * e + 45 * u * u, p.r * (1 + Math.hypot(vx, vy) / 130), p.r * al, Math.atan2(vy, vx), 0, 7); g.fill();
      }
      if (t < 1500 || box._t !== undefined) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    timers.push(setTimeout(() => { pret = true; }, 700));
    // La fin suit l'animation elle-même, pas une montre à côté : si le téléphone rame, rien n'est coupé.
    if (!opts.stay) { film.finished.then(suite).catch(() => {}); timers.push(setTimeout(suite, FIN + 3000)); }
  }
}
