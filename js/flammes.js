// Démarrage « flammes » (son choix du 02/12), version peaufinée.
// Deux tiges de lumière montent du bas ; au bout de chaque branche, une étincelle puis une flamme s'allume
// (aux couleurs du personnage, avec des flammes orange) ; l'emblème apparaît, puis s'embrase :
// une couronne de petites flammes fait le tour de la médaille du bas vers le haut. Ensuite « Ascension »
// et le nom du personnage. Un toucher passe ; le son baisse vite si on passe.

const NS = 'http://www.w3.org/2000/svg';
const GOLD = '#E2C27A', GOLD2 = '#FFE7B0';
const LONG = 3500;

function el(tag, a, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in a) e.setAttribute(k, a[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const f = (n) => n.toFixed(1);
const rnd = (a, b) => a + Math.random() * (b - a);
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function trace(g, d, o) {
  const halo = el('path', { d, fill: 'none', stroke: o.stroke, 'stroke-width': o.w * 5, 'stroke-linecap': 'round', opacity: .14 }, g);
  const ligne = el('path', { d, fill: 'none', stroke: o.stroke, 'stroke-width': o.w, 'stroke-linecap': 'round' }, g);
  const L = ligne.getTotalLength();
  for (const p of [halo, ligne]) {
    p.style.strokeDasharray = L + ' ' + (L + 2);
    p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: o.dur, delay: o.delay, easing: o.ease || 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  }
  return ligne;
}
function halo(defs, id, c, o = .55) {
  const g = el('radialGradient', { id, cx: .5, cy: .5, r: .5 }, defs);
  el('stop', { offset: '0', 'stop-color': c, 'stop-opacity': o }, g);
  el('stop', { offset: '1', 'stop-color': c, 'stop-opacity': '0' }, g);
}
// Langue de flamme : base arrondie en (0,0), pointe vers le haut, légèrement penchée (lean).
function langue(h, w, lean = 0) {
  const L = lean * h;
  return 'M0 0 C' + f(-w) + ' 0 ' + f(-w * 1.1) + ' ' + f(-h * .42) + ' ' + f(-w * .45 + L * .4) + ' ' + f(-h * .68)
    + ' C' + f(-w * .15 + L * .7) + ' ' + f(-h * .8) + ' ' + f(L * .9) + ' ' + f(-h * .88) + ' ' + f(L) + ' ' + f(-h)
    + ' C' + f(w * .3 + L * .8) + ' ' + f(-h * .78) + ' ' + f(w * 1.1 + L * .2) + ' ' + f(-h * .5) + ' ' + f(w) + ' ' + f(-h * .18)
    + ' C' + f(w * .92) + ' ' + f(-h * .02) + ' ' + f(w * .45) + ' 0 0 0Z';
}

const CSS = '#intro{position:fixed;inset:0;z-index:9999;background:#0E0E12;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}'
  + '#intro svg,#intro canvas{position:absolute;inset:0;width:100%;height:100%}#intro canvas{pointer-events:none}'
  + '#intro .ititre{position:absolute;left:0;right:0;text-align:center;font:700 34px/1 "Barlow Condensed",sans-serif;letter-spacing:5px;text-indent:5px;color:#F4F4F6;text-transform:uppercase;text-shadow:0 2px 18px rgba(0,0,0,.6)}'
  + '#intro .iperso{position:absolute;left:0;right:0;text-align:center;font:600 15px/1 "Barlow Condensed",sans-serif;letter-spacing:4px;text-indent:4px;text-transform:uppercase}'
  + '#intro .iskip{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12px;color:rgba(255,255,255,.3);opacity:0;transition:opacity .4s}'
  + '#intro .flk{transform-box:fill-box;transform-origin:50% 100%;animation:iflk var(--d,.5s) ease-in-out infinite alternate}'
  + '@keyframes iflk{0%{transform:scale(1,1) skewX(0)}35%{transform:scale(.93,1.1) skewX(4deg)}70%{transform:scale(1.05,.94) skewX(-3deg)}100%{transform:scale(.98,1.04) skewX(2deg)}}'
  + '#intro .ispark{position:absolute;left:0;top:0;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#fff;box-shadow:0 0 8px 3px #FFD27A,0 0 22px 8px rgba(255,138,61,.55);offset-rotate:0deg;pointer-events:none}'
  + '#intro.out{transition:opacity .45s ease,transform .45s ease;opacity:0;transform:scale(1.04);pointer-events:none}#intro.fast{transition-duration:.22s}';

export function intro(opts = {}) {
  const old = document.getElementById('intro'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'intro'; box.setAttribute('aria-hidden', 'true');
  const st = document.createElement('style'); st.textContent = CSS; box.appendChild(st);
  document.body.appendChild(box);

  let done = false, raf = 0, timer = 0;
  const audio = opts.sound ? new Audio(opts.sound) : null;
  const finish = (fast) => {
    if (done) return; done = true;
    clearTimeout(timer);
    if (fast) {
      box.classList.add('fast');
      if (audio && !audio.paused) { const i = setInterval(() => { if (audio.volume > .07) audio.volume -= .07; else { clearInterval(i); audio.pause(); } }, 45); }
    }
    box.classList.add('out');
    setTimeout(() => { cancelAnimationFrame(raf); box.remove(); }, fast ? 260 : 520);
  };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); finish(true); });
  box.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); });
  if (!opts.stay) { timer = setTimeout(() => finish(false), LONG); setTimeout(() => { if (box.isConnected) box.remove(); }, LONG + 2500); }
  if (audio) { audio.volume = .8; audio.play().catch(() => {}); }

  const COL = opts.col || '#7C5CF5';
  // Trois sortes de flammes : couleur du personnage, orange, violet de l'app. [dehors, milieu, cœur]
  const vif = (() => { const v = [1, 3, 5].map((i) => parseInt(COL.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) > 90; })();
  const PAL = [vif ? [COL, mix(COL, '#FFFFFF', .45), '#FFFFFF'] : ['#FF8A3D', '#FFD27A', '#FFFBEA'], ['#FF6A2B', '#FFB347', '#FFF3D6'], ['#7C5CF5', '#B9A6FF', '#FFFFFF']];
  const W = innerWidth, H = innerHeight;
  const S = Math.min(W * .54, 220, H * .29);
  const cx = W / 2, cy = H * .4, RIM = S * .335;   // rayon de la médaille dans l'image
  const parts = [];

  const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' }, box);
  const defs = el('defs', {}, svg);
  const gt = el('linearGradient', { id: 'ftg', gradientUnits: 'userSpaceOnUse', x1: 0, y1: H, x2: 0, y2: cy - S }, defs);
  el('stop', { offset: '0', 'stop-color': '#7C5CF5', 'stop-opacity': '.2' }, gt);
  el('stop', { offset: '.55', 'stop-color': '#A994FF' }, gt);
  el('stop', { offset: '1', 'stop-color': '#FFC27A' }, gt);
  halo(defs, 'fglow', '#FF9F4A', .4);
  halo(defs, 'fglow2', COL, .45);
  const lueur = el('circle', { cx, cy, r: S * 1.2, fill: 'url(#fglow)', opacity: 0 }, svg);
  const lueur2 = el('circle', { cx, cy, r: S * .8, fill: 'url(#fglow2)', opacity: 0 }, svg);
  const sol = el('radialGradient', { id: 'fsol', cx: .5, cy: 1, r: .7 }, defs);
  el('stop', { offset: '0', 'stop-color': '#FF7A2B', 'stop-opacity': '.38' }, sol);
  el('stop', { offset: '.5', 'stop-color': '#7C5CF5', 'stop-opacity': '.12' }, sol);
  el('stop', { offset: '1', 'stop-color': '#7C5CF5', 'stop-opacity': '0' }, sol);
  el('rect', { x: 0, y: H * .55, width: W, height: H * .45, fill: 'url(#fsol)' }, svg)
    .animate([{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: .7 }], { duration: 2600, delay: 0, fill: 'both' });
  for (let q = 0; q < 46; q++) parts.push({ x: rnd(W * .1, W * .9), y: H + 5, vx: rnd(-10, 10), vy: rnd(-170, -70), ne: rnd(0, 2600), vie: rnd(1400, 2600), r: rnd(.6, 1.8), c: Math.random() < .7 ? '#FFB347' : '#C9BBFF', sway: rnd(4, 14), ph: rnd(0, 6) });
  const tiges = el('g', {}, svg), feux = el('g', {}, svg);

  let nh = 0;
  // Une flamme : trois couches qui tremblent + deux petites langues sur les côtés + halo + braises.
  function flamme(parent, x, y, h, t0, pal, rot = 0, embers = true) {
    const id = 'fh' + (nh++);
    halo(defs, id, pal[0], .5);
    el('circle', { cx: x, cy: y - h * .35, r: h * 1.05, fill: 'url(#' + id + ')', opacity: 0 }, parent)
      .animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: .75 }], { duration: 1300, delay: t0, fill: 'both' });
    const g = el('g', { transform: 'translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(rot) + ')' }, parent);
    const pop = el('circle', { cx: 0, cy: -h * .2, r: h * .5, fill: 'none', stroke: pal[1], 'stroke-width': 1.5 }, g);
    pop.animate([{ transform: 'scale(.2)', opacity: .9 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 420, delay: t0, easing: 'ease-out', fill: 'both' });
    const tongues = [[-h * .22, .55, -.35], [h * .22, .55, .35], [0, 1, 0]];
    for (const [dx, k, lean] of tongues) {
      const tg = el('g', { transform: 'translate(' + f(dx) + ' 0)' }, g);
      [[1, .42, pal[0]], [.72, .3, pal[1]], [.42, .17, pal[2]]].forEach(([s, w, c], i) => {
        if (k < 1 && i === 2) return;
        const inner = el('g', {}, tg);
        const p = el('path', { d: langue(h * k * s, h * k * w, lean * .25), fill: c, class: 'flk', style: '--d:' + rnd(.22, .42).toFixed(2) + 's' }, inner);
        p.style.animationDelay = (-Math.random()).toFixed(2) + 's';
        inner.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 480, delay: t0 + 60 + i * 60 + (k < 1 ? 90 : 0), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
      });
    }
    if (!embers) return;
    const a = (rot - 90) * Math.PI / 180;
    for (let q = 0; q < 12; q++) {
      const v = rnd(50, 110);
      parts.push({ x: x + Math.cos(a) * h * .6 + rnd(-h * .2, h * .2), y: y + Math.sin(a) * h * .6, vx: Math.cos(a) * v * .3 + rnd(-12, 12), vy: Math.sin(a) * v, ne: t0 + 150 + Math.random() * 1100, vie: rnd(600, 1200), r: rnd(.6, 1.6), c: Math.random() < .6 ? pal[1] : GOLD2, sway: rnd(3, 9), ph: rnd(0, 6) });
    }
  }
  function rameau(ligne, k, ang, len, t, h, pal) {
    const L = ligne.getTotalLength(), a = ligne.getPointAtLength(L * k);
    const ex = a.x + Math.cos(ang) * len, ey = a.y + Math.sin(ang) * len;
    const mx = a.x + Math.cos(ang) * len * .5, my = a.y + Math.sin(ang) * len * .5 + len * .22;
    trace(tiges, 'M' + f(a.x) + ' ' + f(a.y) + ' Q' + f(mx) + ' ' + f(my) + ' ' + f(ex) + ' ' + f(ey), { stroke: 'url(#ftg)', w: 1.6, dur: 420, delay: t, ease: 'cubic-bezier(.2,.6,.3,1)' });
    flamme(feux, Math.max(h * .6, Math.min(W - h * .6, ex)), ey, h, t + 330, pal);
  }

  // Deux tiges qui montent du bas et s'écartent autour de l'emblème.
  const fh = Math.min(W * .13, 52), DUR = 1150;
  for (const s of [-1, 1]) {
    const x0 = cx + s * W * .05, y0 = H + 10, top = [cx + s * S * .52, cy - S * .66];
    const d = 'M' + f(x0) + ' ' + f(y0) + ' C' + f(cx + s * W * .02) + ' ' + f(H * .84) + ', ' + f(cx + s * W * .5) + ' ' + f(H * .78) + ', ' + f(cx + s * W * .4) + ' ' + f(cy + S * .45)
      + ' S' + f(top[0] + s * S * .5) + ' ' + f(top[1] + S * .2) + ', ' + f(top[0]) + ' ' + f(top[1]);
    const delay = s < 0 ? 0 : 80;
    const ligne = trace(tiges, d, { stroke: 'url(#ftg)', w: 2.6, dur: DUR, delay });
    const L = ligne.getTotalLength();
    const sp = document.createElement('div'); sp.className = 'ispark';
    if (window.CSS && window.CSS.supports('offset-path', "path('M0 0 L1 1')")) {
      sp.style.offsetPath = "path('" + d + "')";
      box.appendChild(sp);
      sp.animate([{ offsetDistance: '0%', opacity: 1 }, { offsetDistance: '100%', opacity: 1, offset: .98 }, { offsetDistance: '100%', opacity: 0 }], { duration: DUR, delay, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
    }
    for (let q = 0; q < 14; q++) {
      const k = Math.random(), p = ligne.getPointAtLength(L * k);
      parts.push({ x: p.x, y: p.y, vx: rnd(-8, 8), vy: rnd(-30, -10), ne: delay + DUR * Math.pow(k, .8), vie: rnd(700, 1200), r: rnd(.6, 1.2), c: '#C9BBFF' });
    }
    const at = (k) => delay + DUR * Math.pow(k, .8);
    rameau(ligne, .5, s < 0 ? -Math.PI * .92 : -Math.PI * .08, W * .1, at(.5), fh * .72, PAL[1]);
    rameau(ligne, .7, s < 0 ? -.4 : -Math.PI + .4, S * .26, at(.7), fh * .62, PAL[0]);
    rameau(ligne, .86, s < 0 ? -Math.PI * .8 : -Math.PI * .2, W * .1, at(.86), fh * .8, PAL[2]);
    flamme(feux, top[0], top[1], fh * 1.12, delay + DUR - 80, PAL[s < 0 ? 0 : 1]);
  }

  // L'emblème apparaît.
  const img = document.createElement('img');
  img.src = opts.emblem;
  img.style.cssText = 'position:absolute;width:' + S + 'px;height:' + S + 'px;left:' + (cx - S / 2) + 'px;top:' + (cy - S / 2) + 'px;pointer-events:none';
  box.appendChild(img);
  img.animate([{ opacity: 0, transform: 'scale(.6)', filter: 'brightness(2.2)' }, { opacity: 1, transform: 'scale(1.06)', filter: 'brightness(1.3)', offset: .6 }, { opacity: 1, transform: 'none', filter: 'brightness(1)' }], { duration: 700, delay: 1350, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
  lueur.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: .75 }], { duration: 1400, delay: 1300, fill: 'both' });
  const flash = el('circle', { cx, cy, r: S * .5, fill: 'none', stroke: '#FFE7B0', 'stroke-width': 3 }, svg);
  flash.style.transformOrigin = cx + 'px ' + cy + 'px';
  flash.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(.7)', opacity: .9, offset: .1 }, { transform: 'scale(2.4)', opacity: 0, strokeWidth: .5 }], { duration: 650, delay: 1560, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
  const shake = [0, 0, -3, 2, 3, -2, -1.5, 1, 0, 0];
  svg.parentNode.animate(shake.map((v, i) => ({ transform: i === 0 || i === shake.length - 1 ? 'none' : 'translate(' + v + 'px,' + (-v * .6) + 'px)' })), { duration: 280, delay: 1580, easing: 'linear' });
  lueur2.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: .6 }], { duration: 1400, delay: 1500, fill: 'both' });

  // La médaille s'embrase : une couronne de petites flammes qui part du bas et monte des deux côtés.
  const ring = el('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' }, box);
  box.insertBefore(ring, img);   // derrière la médaille : le feu monte de derrière
  // Les flammes poussent vers le haut sur la moitié haute de la médaille, en partant des côtés.
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = Math.ceil(i / 2), side = i % 2 ? 1 : -1;            // 0 = en haut, 4 = sur les côtés
    const a = -Math.PI / 2 + side * k * (Math.PI * .44 / 4);
    const x = cx + Math.cos(a) * RIM * .96, y = cy + Math.sin(a) * RIM * .96;
    const rot = (a + Math.PI / 2) * 180 / Math.PI * .5;
    flamme(ring, x, y, S * (.3 - .035 * k), 1700 + (4 - k) * 70, k % 2 ? PAL[0] : PAL[1], rot, true);
  }
  const sh = document.createElement('div');
  sh.style.cssText = img.style.cssText + ';mix-blend-mode:screen;-webkit-mask:url(' + opts.emblem + ') center/contain no-repeat;mask:url(' + opts.emblem + ') center/contain no-repeat;'
    + 'background:linear-gradient(115deg,transparent 38%,rgba(255,255,255,.7) 50%,transparent 62%) 0 0/300% 100% no-repeat;background-position:100% 0';
  box.insertBefore(sh, img.nextSibling);
  sh.animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 800, delay: 1950, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
  for (let q = 0; q < 50; q++) {
    const a = Math.random() * Math.PI * 2, v = rnd(50, 170);
    parts.push({ x: cx + Math.cos(a) * S * .3, y: cy + Math.sin(a) * S * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, ne: 1400 + Math.random() * 150, vie: rnd(700, 1500), r: rnd(.7, 2), c: Math.random() < .7 ? GOLD2 : '#fff', frein: 2.4, g: 14 });
  }
  tiges.animate([{ opacity: 1 }, { opacity: .55 }], { duration: 700, delay: 2100, fill: 'both' });

  // Titre et nom du personnage.
  const ty = cy + S / 2 + 40;
  const titre = document.createElement('div'); titre.className = 'ititre'; titre.textContent = 'Drengr';
  titre.style.top = ty + 'px'; box.appendChild(titre);
  titre.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 1900, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
  const perso = document.createElement('div'); perso.className = 'iperso'; perso.textContent = opts.name || '';
  perso.style.top = (ty + 46) + 'px'; perso.style.color = mix(COL, '#FFFFFF', .25); box.appendChild(perso);
  perso.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 2200, fill: 'both' });

  // Braises et étincelles.
  const cv = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr; box.insertBefore(cv, titre);
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const d0 = performance.now();
  const image = (now) => {
    const t = box._freeze ?? (now - d0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const age = t - p.ne; if (age < 0 || age > p.vie) continue;
      const s = age / 1000, k = p.frein ? (1 - Math.exp(-p.frein * s)) / p.frein : s;
      const x = p.x + p.vx * k + (p.sway ? Math.sin(age / 180 + p.ph) * p.sway : 0);
      const y = p.y + p.vy * k + (p.g || 0) * s * s;
      const vie = age / p.vie, al = vie < .12 ? vie / .12 : 1 - Math.pow((vie - .12) / .88, 2);
      const sc = .65 + .35 * Math.sin(age / 60 + p.r * 9);
      ctx.globalAlpha = Math.max(0, al * sc); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill();
      ctx.globalAlpha = Math.max(0, al * sc * .18);
      ctx.beginPath(); ctx.arc(x, y, p.r * 4, 0, 7); ctx.fill();
    }
    if (box.isConnected && (opts.stay || t < LONG + 600)) raf = requestAnimationFrame(image);
  };
  raf = requestAnimationFrame(image);

  const skip = document.createElement('div'); skip.className = 'iskip'; skip.textContent = 'Toucher pour passer';
  box.appendChild(skip);
  setTimeout(() => { skip.style.opacity = 1; }, 700);
}

// v90 : la médaille du rang (hexagone et lettre), dessinée dans le téléphone à la taille attendue par l'animation.
export function medaille(letter) {
  const n = 560, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), R = n * .335, m = n / 2;
  const or = g.createLinearGradient(0, m - R, 0, m + R); or.addColorStop(0, '#FFF0C4'); or.addColorStop(.5, '#E2C27A'); or.addColorStop(1, '#A8803C');
  const fond = g.createRadialGradient(m, m - R * .4, 0, m, m, R * 1.1); fond.addColorStop(0, '#3A2A72'); fond.addColorStop(1, '#120C24');
  g.beginPath(); g.arc(m, m, R, 0, 7); g.fillStyle = fond; g.fill(); g.lineWidth = 7; g.strokeStyle = or; g.stroke();
  g.beginPath();
  for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2; g.lineTo(m + Math.cos(a) * R * .76, m + Math.sin(a) * R * .76); }
  g.closePath(); g.lineWidth = 10; g.lineJoin = 'round'; g.stroke();
  g.fillStyle = or; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '800 ' + Math.round(R * .98) + 'px "Barlow Condensed", "Arial Narrow", sans-serif';
  const b = g.measureText(letter); g.fillText(letter, m, m + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
  return c.toDataURL('image/png');
}
