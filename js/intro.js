// Animation de démarrage (v86, son idée, inspirée de vidéos TikTok de branches qui poussent sur du noir).
// Deux tiges de lumière violette montent du bas, des vrilles s'enroulent, l'hexagone se dessine en or,
// la lettre du rang arrive avec des étincelles, puis tout s'efface sur l'accueil. 3 s, un toucher la passe.
// Jouée seulement quand l'app démarre vraiment (chargement de la page), jamais pendant une séance en cours.

const NS = 'http://www.w3.org/2000/svg';
const VIOLET = '#7C5CF5', VIOLET2 = '#A994FF', GOLD = '#E2C27A', GOLD2 = '#FFE7B0';
const LONG = 3000;

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

// Petite vrille en spirale qui part d'un point, dans une direction, enroulée d'un côté.
function spiral(x, y, ang, side, size) {
  let d = 'M' + x.toFixed(1) + ' ' + y.toFixed(1);
  let a = ang, px = x, py = y;
  const turns = 1.35, steps = 34;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    a += side * (turns * Math.PI * 2) / steps * (0.55 + t);
    const step = size * 0.19 * (1 - t * 0.82);
    px += Math.cos(a) * step; py += Math.sin(a) * step;
    d += ' L' + px.toFixed(1) + ' ' + py.toFixed(1);
  }
  return d;
}

// Feuille en amande (pointe vers « ang »).
function leaf(x, y, ang, len) {
  const w = len * 0.34;
  const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len;
  const nx = Math.cos(ang + Math.PI / 2) * w, ny = Math.sin(ang + Math.PI / 2) * w;
  const mx = (x + tx) / 2, my = (y + ty) / 2;
  const f = (n) => n.toFixed(1);
  return 'M' + f(x) + ' ' + f(y) + ' Q' + f(mx + nx) + ' ' + f(my + ny) + ' ' + f(tx) + ' ' + f(ty) + ' Q' + f(mx - nx) + ' ' + f(my - ny) + ' ' + f(x) + ' ' + f(y) + 'Z';
}

// Trace un chemin petit à petit (halo large et pâle + trait fin).
function draw(g, d, o) {
  const halo = el('path', { d, fill: 'none', stroke: o.stroke, 'stroke-width': o.w * 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.16 }, g);
  const line = el('path', { d, fill: 'none', stroke: o.stroke, 'stroke-width': o.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  const L = line.getTotalLength();
  for (const p of [halo, line]) {
    p.style.strokeDasharray = L + ' ' + (L + 2);
    p.style.strokeDashoffset = L;
    p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: o.dur, delay: o.delay, easing: o.ease || 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  }
  return line;
}

const CSS = '#intro{position:fixed;inset:0;z-index:9999;background:#0E0E12;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:none;-webkit-user-select:none;user-select:none}'
  + '#intro svg,#intro canvas{position:absolute;inset:0;width:100%;height:100%}#intro canvas{pointer-events:none}'
  + '#intro .iword{position:absolute;left:0;right:0;text-align:center;font:700 22px/1 "Barlow Condensed",var(--display),sans-serif;letter-spacing:7px;text-indent:7px;color:#F4F4F6;opacity:0}'
  + '#intro .iskip{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12px;color:rgba(255,255,255,.28);letter-spacing:.5px;opacity:0;transition:opacity .4s}'
  + '#intro.out{transition:opacity .45s ease,transform .45s ease;opacity:0;transform:scale(1.04);pointer-events:none}#intro.fast{transition-duration:.22s}';

export function intro(letter) {
  const box = document.createElement('div');
  box.id = 'intro';
  box.setAttribute('aria-hidden', 'true');
  const st = document.createElement('style');
  st.textContent = CSS;
  box.appendChild(st);
  document.body.appendChild(box);

  let done = false, raf = 0, timer = 0;
  const finish = (fast) => {
    if (done) return; done = true;
    clearTimeout(timer);
    if (fast) box.classList.add('fast');
    box.classList.add('out');
    setTimeout(() => { cancelAnimationFrame(raf); box.remove(); }, fast ? 260 : 480);
  };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); finish(true); });
  // Le toucher qui passe l'animation ne doit pas toucher l'accueil derrière.
  box.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); });
  timer = setTimeout(() => finish(false), LONG);
  setTimeout(() => { if (box.isConnected) box.remove(); }, LONG + 2000); // filet de sécurité

  try {
    const W = innerWidth, H = innerHeight;
    const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' }, box);
    const defs = el('defs', {}, svg);
    const grad = el('linearGradient', { id: 'ivg', gradientUnits: 'userSpaceOnUse', x1: 0, y1: H, x2: 0, y2: H * 0.3 }, defs);
    el('stop', { offset: '0', 'stop-color': VIOLET, 'stop-opacity': '.35' }, grad);
    el('stop', { offset: '.55', 'stop-color': VIOLET2 }, grad);
    el('stop', { offset: '1', 'stop-color': GOLD2 }, grad);
    const lg = el('radialGradient', { id: 'ilg', cx: .5, cy: .5, r: .5 }, defs);
    el('stop', { offset: '0', 'stop-color': GOLD, 'stop-opacity': '.45' }, lg);
    el('stop', { offset: '1', 'stop-color': GOLD, 'stop-opacity': '0' }, lg);

    const cx = W / 2, cy = H * 0.43, R = Math.min(W * 0.17, 70);
    const vines = el('g', {}, svg);
    const glow = el('circle', { cx, cy, r: R * 2.6, fill: 'url(#ilg)', opacity: 0 }, svg);

    // Sommets de l'hexagone, pointe en haut : 0 haut, 1 haut droite, 2 bas droite, 3 bas, 4 bas gauche, 5 haut gauche.
    const P = [];
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; P.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }

    // Deux tiges qui montent du bas et touchent les deux sommets du bas de l'hexagone.
    const stems = [];
    for (const s of [-1, 1]) {
      const x0 = cx + s * W * 0.36, y0 = H + 10, end = s < 0 ? P[4] : P[2];
      const d = 'M' + x0 + ' ' + y0 + ' C' + (cx + s * W * 0.5) + ' ' + (H * 0.84) + ', ' + (cx + s * W * 0.1) + ' ' + (H * 0.75) + ', ' + (cx + s * W * 0.2) + ' ' + (H * 0.64)
        + ' S' + (end[0] + s * W * 0.22) + ' ' + (end[1] + 50) + ', ' + end[0] + ' ' + end[1];
      stems.push({ line: draw(vines, d, { stroke: 'url(#ivg)', w: 2.2, dur: 1250, delay: 0 }), s });
    }

    // Vrilles et feuilles le long des tiges, qui poussent quand la tige passe.
    for (const { line, s } of stems) {
      const L = line.getTotalLength();
      [0.2, 0.33, 0.46, 0.58, 0.7, 0.81].forEach((f, i) => {
        const p = line.getPointAtLength(L * f), q = line.getPointAtLength(L * f + 2);
        const tan = Math.atan2(q.y - p.y, q.x - p.x);
        const side = i % 2 === 0 ? 1 : -1; // 1 = vers l'extérieur
        const out = s * side;
        const size = (1 - f) * 48 + (side > 0 ? 30 : 18);
        const t = 1250 * Math.pow(f, 0.8);
        const col = f > 0.6 ? GOLD : VIOLET2;
        draw(vines, spiral(p.x, p.y, tan + out * 1.05, out, size), { stroke: col, w: 1.4, dur: 650, delay: t, ease: 'cubic-bezier(.2,.6,.3,1)' });
        for (const k of [0, 1]) {
          const lf = el('path', { d: leaf(p.x, p.y, tan - out * (0.7 + k * 0.5), 12 + size * 0.12 - k * 3), fill: col, opacity: 0 }, vines);
          lf.style.transformOrigin = p.x + 'px ' + p.y + 'px';
          lf.animate([{ opacity: 0, transform: 'scale(0)' }, { opacity: .85, transform: 'scale(1)' }], { duration: 380, delay: t + 120 + k * 90, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'both' });
        }
      });
    }

    // Hexagone : se dessine depuis le bas, des deux côtés à la fois.
    const hex = el('g', {}, svg);
    const pt = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    for (const d of ['M' + pt(P[3]) + ' L' + pt(P[2]) + ' L' + pt(P[1]) + ' L' + pt(P[0]), 'M' + pt(P[3]) + ' L' + pt(P[4]) + ' L' + pt(P[5]) + ' L' + pt(P[0])]) {
      draw(hex, d, { stroke: GOLD, w: 4, dur: 520, delay: 1150, ease: 'cubic-bezier(.5,0,.3,1)' });
    }
    const fill = el('path', { d: 'M' + P.map(pt).join(' L') + 'Z', fill: GOLD, opacity: 0 }, hex);
    fill.animate([{ opacity: 0 }, { opacity: .1 }], { duration: 400, delay: 1650, fill: 'both' });

    // Lettre du rang.
    const txt = el('text', { x: cx, y: cy + R * 0.36, 'text-anchor': 'middle', fill: GOLD2, 'font-family': 'Barlow Condensed, sans-serif', 'font-weight': 700, 'font-size': R * 1.05 }, hex);
    txt.textContent = letter || 'E';
    txt.style.transformOrigin = cx + 'px ' + cy + 'px';
    txt.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.12)', offset: .7 }, { opacity: 1, transform: 'scale(1)' }], { duration: 520, delay: 1650, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    hex.style.transformOrigin = cx + 'px ' + cy + 'px';
    hex.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 420, delay: 1660, easing: 'ease-out' });
    glow.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: .55 }], { duration: 1300, delay: 1620, fill: 'both' });

    // Mot ASCENSION au-dessus de l'emblème.
    const word = document.createElement('div');
    word.className = 'iword'; word.textContent = 'ASCENSION';
    word.style.top = (cy - R - 58) + 'px';
    box.appendChild(word);
    word.animate([{ opacity: 0, letterSpacing: '2px' }, { opacity: 1, letterSpacing: '7px' }], { duration: 600, delay: 1850, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });

    // Les tiges pâlissent à la fin pour laisser briller l'emblème.
    vines.animate([{ opacity: 1 }, { opacity: .45 }], { duration: 700, delay: 2000, fill: 'both' });

    // Étincelles.
    const cv = document.createElement('canvas');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    box.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const parts = [];
    for (let i = 0; i < 40; i++) { // poussière qui monte le long des tiges
      const { line } = stems[i % 2], L = line.getTotalLength();
      const f = Math.random() * 0.95, p = line.getPointAtLength(L * f);
      parts.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 12, vy: -10 - Math.random() * 25, born: 1250 * Math.pow(f, .8) + Math.random() * 200, life: 900 + Math.random() * 900, r: .6 + Math.random() * 1.3, c: f > .6 ? GOLD2 : VIOLET2 });
    }
    for (let i = 0; i < 70; i++) { // gerbe autour de l'emblème quand la lettre arrive
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 190;
      parts.push({ x: cx + Math.cos(a) * R * .6, y: cy + Math.sin(a) * R * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, born: 1660 + Math.random() * 120, life: 700 + Math.random() * 900, r: .7 + Math.random() * 1.6, c: Math.random() < .8 ? GOLD2 : '#fff', drag: 2.4 });
    }
    const t0 = performance.now();
    const frame = (now) => {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        const age = t - p.born; if (age < 0 || age > p.life) continue;
        const s = age / 1000, k = p.drag ? (1 - Math.exp(-p.drag * s)) / p.drag : s;
        const x = p.x + p.vx * k, y = p.y + p.vy * k + (p.drag ? 14 * s * s : 0);
        const life = age / p.life, a = life < .15 ? life / .15 : 1 - (life - .15) / .85;
        const tw = .65 + .35 * Math.sin(age / 55 + p.r * 9);
        ctx.globalAlpha = Math.max(0, a * tw); ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill();
        ctx.globalAlpha = Math.max(0, a * tw * .18);
        ctx.beginPath(); ctx.arc(x, y, p.r * 4, 0, 7); ctx.fill();
      }
      if (t < LONG + 600 && box.isConnected) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const skip = document.createElement('div');
    skip.className = 'iskip'; skip.textContent = 'Toucher pour passer';
    box.appendChild(skip);
    setTimeout(() => { skip.style.opacity = 1; }, 700);
  } catch (e) {
    console.error('intro', e);
    finish(true);
  }
}
