/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/render.js                                      |
 *  |  Description : Tout le dessin : ciel, ville néon, sol, Noyaux,   |
 *  |                cristaux, combattants, projectiles et effets.     |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Render = {
  stars: [],
  city: [],

  /* ---------- Préparation du décor (aléatoire mais fixe) ---------- */
  init() {
    let seed = 1337;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) this.stars.push({ x: rnd(), y: rnd(), r: rnd() * 1.3 + 0.3, p: rnd() * 6 });
    let x = 0;
    while (x < 4000) {
      const w = 40 + rnd() * 80, h = 30 + rnd() * 130, win = [];
      for (let j = 0; j < 7; j++) if (rnd() > 0.4) win.push([rnd() * (w - 8) + 3, rnd() * (h - 12) + 6]);
      this.city.push({ x, w, h, win });
      x += w + 6 + rnd() * 30;
    }
  },

  /* ---------- Image complète ---------- */
  frame(ctx, V, G, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, k = V.k, gy = V.groundPx, cx = G.cam.x;
    this.sky(ctx, W, H, gy, k, cx, t);

    ctx.setTransform(k, 0, 0, k, -cx * k, gy);
    const L = cx - 40, R = cx + V.w + 40;
    this.ground(ctx, L, R, cx + V.w / 2);

    for (let s = 0; s < 2; s++) for (const mx of CFG.MINE_X[s]) this.crystals(ctx, mx, t);

    const surv = G.mode === 'survie' && G.running;
    for (let s = 0; s < 2; s++) {
      if (s === 1 && surv) { this.rift(ctx, CFG.WORLD_W - 40, t); continue; }
      const c = G.sides ? G.sides[s].core : null;
      this.core(ctx, s, CFG.BASE_X[s], c ? c.hp / c.max : 1, t);
    }

    const list = G.units.slice().sort((a, b) => a.lane - b.lane);
    for (const u of list) if (!u.hidden) this.unit(ctx, u, t);
    for (const u of list) if (!u.dead && !u.hidden && u.hp < u.maxHp) this.hpBar(ctx, u);
    if (G.controlled) this.marker(ctx, G.controlled, t);

    for (const p of G.projs) this.proj(ctx, p);
    this.fx(ctx, G);
  },

  /* ---------- Ciel, astre, étoiles, ville ---------- */
  sky(ctx, W, H, gy, k, cx, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, PAL.sky1); g.addColorStop(1, PAL.sky2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const px = W * 0.72 - cx * 0.04 * k, py = gy * 0.34, pr = Math.max(26, 54 * k);
    const halo = ctx.createRadialGradient(px, py, pr * 0.5, px, py, pr * 3.2);
    halo.addColorStop(0, 'rgba(34,227,211,0.22)'); halo.addColorStop(1, 'rgba(34,227,211,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, gy);
    ctx.fillStyle = '#0c2a35'; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(34,227,211,0.55)'; ctx.lineWidth = Math.max(1, k);
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.32, -0.25, 0, 7); ctx.stroke();

    ctx.fillStyle = '#d6fbff';
    for (const s of this.stars) {
      const sx = ((s.x * W * 1.3 - cx * 0.08 * k) % W + W) % W;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + s.p));
      ctx.fillRect(sx, s.y * gy * 0.8, s.r * 1.5, s.r * 1.5);
    }
    ctx.globalAlpha = 1;

    const ck = k * 0.6, span = 4000 * ck, off = ((cx * 0.35 * ck) % span + span) % span;
    for (let rep = 0; rep <= Math.ceil(W / span) + 1; rep++) {
      for (const b of this.city) {
        const bx = b.x * ck - off + rep * span;
        if (bx > W || bx + b.w * ck < 0) continue;
        ctx.fillStyle = PAL.city;
        ctx.fillRect(bx, gy - b.h * ck, b.w * ck, b.h * ck);
        ctx.fillStyle = 'rgba(34,227,211,0.35)';
        for (const [wx, wy] of b.win) ctx.fillRect(bx + wx * ck, gy - b.h * ck + wy * ck, 2.5 * ck, 2.5 * ck);
      }
    }
    const haze = ctx.createLinearGradient(0, gy - 60 * k, 0, gy);
    haze.addColorStop(0, 'rgba(10,33,48,0)'); haze.addColorStop(1, 'rgba(10,33,48,0.85)');
    ctx.fillStyle = haze; ctx.fillRect(0, gy - 60 * k, W, 60 * k);
  },

  /* ---------- Sol avec grille en perspective ---------- */
  ground(ctx, L, R, mid) {
    ctx.fillStyle = PAL.ground; ctx.fillRect(L, 0, R - L, 600);
    ctx.strokeStyle = 'rgba(34,227,211,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(L / 80) * 80; x < R; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x + (x - mid) * 0.35, 100); }
    for (const y of [14, 34, 64]) { ctx.moveTo(L, y); ctx.lineTo(R, y); }
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = PAL.tq; ctx.shadowBlur = 12;
    ctx.strokeStyle = PAL.tq; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(R, 0); ctx.stroke();
    ctx.restore();
  },

  /* ---------- Gisement de cristaux ---------- */
  crystals(ctx, x, t) {
    const glow = 0.55 + 0.25 * Math.sin(t * 2 + x);
    const shards = [[-16, 24, 8], [0, 36, 10], [14, 22, 8], [26, 13, 6]];
    for (const [dx, h, w] of shards) {
      const g = ctx.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, `rgba(220,255,252,${glow})`); g.addColorStop(1, 'rgba(34,227,211,0.35)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + dx - w, 0); ctx.lineTo(x + dx - w * 0.6, -h * 0.7); ctx.lineTo(x + dx, -h);
      ctx.lineTo(x + dx + w * 0.6, -h * 0.7); ctx.lineTo(x + dx + w, 0); ctx.closePath(); ctx.fill();
    }
  },

  /* ---------- Noyau ELYX / Monolithe des Ombres ---------- */
  core(ctx, side, x, ratio, t) {
    ctx.save(); ctx.translate(x, 0);
    if (ratio <= 0) { ctx.globalAlpha = 0.5; }
    else if (ratio < 0.3 && Math.sin(t * 18) > 0.5) ctx.globalAlpha = 0.65;
    if (side === 0) {
      ctx.fillStyle = '#0b2230'; ctx.strokeStyle = PAL.tq; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.lineTo(44, -18); ctx.lineTo(-44, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (ratio > 0) {
        ctx.fillStyle = '#081a24';
        ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-14, -112); ctx.lineTo(14, -112); ctx.lineTo(34, -18); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-14, -112); ctx.moveTo(34, -18); ctx.lineTo(14, -112); ctx.stroke();
        const fy = -146 + Math.sin(t * 2) * 5;
        const g = ctx.createRadialGradient(0, fy, 4, 0, fy, 70);
        g.addColorStop(0, `rgba(34,227,211,${0.25 + ratio * 0.35})`); g.addColorStop(1, 'rgba(34,227,211,0)');
        ctx.fillStyle = g; ctx.fillRect(-70, fy - 70, 140, 140);
        const cg = ctx.createLinearGradient(0, fy - 26, 0, fy + 22);
        cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, PAL.tq);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.moveTo(0, fy - 26); ctx.lineTo(15, fy); ctx.lineTo(0, fy + 22); ctx.lineTo(-15, fy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(34,227,211,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, fy, 28, 7, Math.sin(t) * 0.2, 0, 7); ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#1a0a12'; ctx.strokeStyle = PAL.red; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(50, 0); ctx.lineTo(38, -16); ctx.lineTo(-38, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (ratio > 0) {
        ctx.beginPath(); ctx.moveTo(-30, -16); ctx.lineTo(-17, -150); ctx.lineTo(0, -176); ctx.lineTo(17, -150); ctx.lineTo(30, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,61,110,0.6)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(4, -60); ctx.lineTo(-6, -84); ctx.moveTo(10, -40); ctx.lineTo(16, -70); ctx.stroke();
        const p = 0.6 + 0.4 * Math.sin(t * 3);
        const g = ctx.createRadialGradient(0, -116, 2, 0, -116, 40);
        g.addColorStop(0, `rgba(255,61,110,${0.6 * p})`); g.addColorStop(1, 'rgba(255,61,110,0)');
        ctx.fillStyle = g; ctx.fillRect(-40, -156, 80, 80);
        ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.ellipse(0, -116, 9, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#1a0a12'; ctx.beginPath(); ctx.ellipse(0, -116, 2.5, 5, 0, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  },

  /* ---------- Faille d'où sortent les Corrompus (Survie) ---------- */
  rift(ctx, x, t) {
    ctx.save(); ctx.translate(x, -70);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(255,61,110,${0.25 + i * 0.15})`; ctx.lineWidth = 3 - i * 0.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 18 - i * 3 + Math.sin(t * 3 + i) * 2, 70 - i * 10, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20,4,10,0.85)'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 50, 0, 0, 7); ctx.fill();
    ctx.restore();
  },

  /* ---------- Combattants ---------- */
  seg(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  },

  unit(ctx, u, t) {
    const d = u.def, s = d.size, f = u.face;
    const acc = u.side === 0 ? PAL.tq : PAL.red;
    const col = u.flash > 0 ? '#ffffff' : (u.side === 0 ? PAL.p : PAL.e);
    ctx.save();
    ctx.translate(u.x, u.lane);
    if (u.dead) { ctx.globalAlpha = Math.max(0, 1 - u.deadT / 1.6); ctx.rotate(-f * Math.min(1, u.deadT * 3) * 1.45); }
    ctx.scale(s * f, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const w = u.moving ? Math.sin(u.anim * 11) : 0;
    const b = u.moving ? Math.abs(Math.cos(u.anim * 11)) * 1.5 : 0;
    const P = { hy: -24 - b, ny: -42 - b, hd: -49 - b };
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = u.type === 'titan' ? 3.6 : u.type === 'garde' ? 3.2 : 2.8;
    this.seg(ctx, [[0, P.hy], [w * 5 + 3, -12], [w * 9, 0]]);
    this.seg(ctx, [[0, P.hy], [-w * 5 + 3, -12], [-w * 9, 0]]);
    this.seg(ctx, [[0, P.hy], [1.5, P.ny]]);
    ctx.beginPath(); ctx.arc(2.5, P.hd, 6, 0, 7); ctx.fill();
    ctx.fillStyle = acc; ctx.fillRect(4, P.hd - 2, 5, 2.2);
    this['w_' + u.type](ctx, u, [1.5, P.ny + 2], u.atkAnim, P, acc, col, t);
    ctx.restore();
  },

  w_collecteur(ctx, u, sh, a, P, acc, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.strokeRect(-10, sh[1], 6, 14);
    if (u.carry) { ctx.fillStyle = acc; this.gem(ctx, -7, sh[1] - 5, 4); }
    const ang = 0.5 - a * 1.9, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 12, hy = sh[1] + s * 12, ex = hx + c * 12, ey = hy + s * 12;
    ctx.lineWidth = 2.8;
    this.seg(ctx, [sh, [hx, hy]]);
    this.seg(ctx, [sh, [sh[0] - 4, sh[1] + 12]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[hx, hy], [ex, ey]]);
    ctx.strokeStyle = acc; ctx.lineWidth = 2.6; this.seg(ctx, [[ex - s * 6, ey + c * 6], [ex + s * 6, ey - c * 6]]);
  },

  w_lame(ctx, u, sh, a, P, acc, col, t) {
    ctx.strokeStyle = acc; ctx.lineWidth = 2;
    this.seg(ctx, [[1.5, P.ny + 1], [-9, P.ny + 4 + Math.sin(t * 9 + u.x) * 2]]);
    const ang = a > 0 ? -2.3 + (1 - a) * 2.9 : -0.9, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 11, hy = sh[1] + s * 11;
    ctx.strokeStyle = col; ctx.lineWidth = 2.8;
    this.seg(ctx, [sh, [hx, hy]]);
    this.seg(ctx, [sh, [sh[0] - 5, sh[1] + 12]]);
    ctx.strokeStyle = acc; ctx.lineWidth = 3; this.seg(ctx, [[hx, hy], [hx + c * 22, hy + s * 22]]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; this.seg(ctx, [[hx + c * 3, hy + s * 3], [hx + c * 20, hy + s * 20]]);
  },

  w_tireur(ctx, u, sh, a, P, acc, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    this.seg(ctx, [[-5, P.ny + 2], [-10, P.ny + 16]]);
    ctx.strokeStyle = acc; this.seg(ctx, [[-8, P.ny], [-10, P.ny + 5]]);
    const pull = Math.max(0, Math.min(1, 1 - u.cd / u.def.cd));
    const bx = 14, by = sh[1] + 1, hx = bx - 6 - pull * 9;
    ctx.strokeStyle = col; ctx.lineWidth = 2.8;
    this.seg(ctx, [sh, [bx, by]]);
    this.seg(ctx, [sh, [hx, by + 1]]);
    const ox = bx - 6, ty = Math.sin(1.05) * 13, tx = ox + Math.cos(1.05) * 13;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
    this.seg(ctx, [[tx, by - ty], [hx, by], [tx, by + ty]]);
    ctx.strokeStyle = acc; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(ox, by, 13, -1.05, 1.05); ctx.stroke();
    if (pull > 0.4) { ctx.lineWidth = 1.6; this.seg(ctx, [[hx, by], [bx + 9, by]]); }
  },

  w_garde(ctx, u, sh, a, P, acc, col) {
    const th = a * 12;
    ctx.strokeStyle = acc; ctx.lineWidth = 2.4;
    this.seg(ctx, [[-4, P.hd - 4], [2, P.hd - 9], [9, P.hd - 6]]);
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    this.seg(ctx, [sh, [5 + th * 0.5, sh[1] + 5]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2;
    const ly = sh[1] + 5;
    this.seg(ctx, [[-12 + th, ly], [30 + th, ly]]);
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.moveTo(30 + th, ly - 3.5); ctx.lineTo(39 + th, ly); ctx.lineTo(30 + th, ly + 3.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.side === 0 ? PAL.tqA : PAL.redA; ctx.strokeStyle = acc; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(9, P.ny - 2); ctx.lineTo(16, P.ny); ctx.lineTo(16, P.hy + 8); ctx.lineTo(12, P.hy + 12); ctx.lineTo(9, P.hy + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  },

  w_arcaniste(ctx, u, sh, a, P, acc, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2.6;
    this.seg(ctx, [[-5, P.hd + 6], [1, P.hd - 12], [10, P.hd - 3]]);
    this.seg(ctx, [[0, P.hy], [-8, -6]]); this.seg(ctx, [[0, P.hy], [8, -6]]);
    const hx = 10, hy = sh[1] + 6 - a * 12;
    this.seg(ctx, [sh, [hx, hy]]);
    this.seg(ctx, [sh, [-4, sh[1] + 12]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[hx + 1, hy - 20], [hx + 1, hy + 26]]);
    const r = 4 + a * 3;
    ctx.fillStyle = u.side === 0 ? PAL.tqA : PAL.redA;
    ctx.beginPath(); ctx.arc(hx + 1, hy - 25, r * 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(hx + 1, hy - 25, r, 0, 7); ctx.fill();
  },

  w_titan(ctx, u, sh, a, P, acc, col) {
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(sh[0], sh[1] + 1, 4.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = acc; ctx.lineWidth = 2;
    if (u.side === 0) this.seg(ctx, [[-3, P.hd - 5], [3, P.hd - 10], [8, P.hd - 5]]);
    else { this.seg(ctx, [[-1, P.hd - 4], [-5, P.hd - 12]]); this.seg(ctx, [[6, P.hd - 4], [10, P.hd - 12]]); }
    const ang = a > 0 ? -2.4 + (1 - a) * 3 : -1.2, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 12, hy = sh[1] + s * 12;
    ctx.strokeStyle = col; ctx.lineWidth = 3.6;
    this.seg(ctx, [sh, [hx, hy]]);
    this.seg(ctx, [sh, [sh[0] - 6, sh[1] + 12]]);
    ctx.strokeStyle = '#6f8a94'; ctx.lineWidth = 4.5; this.seg(ctx, [[hx, hy], [hx + c * 24, hy + s * 24]]);
    ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(hx + c * 26, hy + s * 26, 5.5, 0, 7); ctx.fill();
  },

  gem(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.7, y); ctx.closePath(); ctx.fill();
  },

  hpBar(ctx, u) {
    const s = u.def.size, w = 26 * Math.min(s, 1.6), y = u.lane - 66 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(u.x - w / 2, y, w, 3.5);
    ctx.fillStyle = u.side === 0 ? PAL.tq : PAL.red; ctx.fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.maxHp), 3.5);
  },

  marker(ctx, u, t) {
    const y = u.lane - 76 * u.def.size + Math.sin(t * 6) * 3;
    ctx.fillStyle = PAL.tq;
    ctx.beginPath(); ctx.moveTo(u.x - 7, y - 8); ctx.lineTo(u.x + 7, y - 8); ctx.lineTo(u.x, y); ctx.closePath(); ctx.fill();
  },

  /* ---------- Projectiles et effets ---------- */
  proj(ctx, p) {
    const col = p.side === 0 ? PAL.tq : PAL.red;
    if (p.aoe) {
      ctx.fillStyle = p.side === 0 ? PAL.tqA : PAL.redA;
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
      return;
    }
    const a = Math.atan2(p.vy, p.vx);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round';
    this.seg(ctx, [[p.x, p.y], [p.x - Math.cos(a) * 15, p.y - Math.sin(a) * 15]]);
  },

  fx(ctx, G) {
    for (const p of G.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.col; ctx.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const tx of G.texts) {
      ctx.globalAlpha = Math.min(1, tx.life * 2);
      ctx.font = tx.big ? '700 26px Orbitron, sans-serif' : '700 14px Rajdhani, sans-serif';
      ctx.fillStyle = tx.col; ctx.fillText(tx.txt, tx.x, tx.y);
    }
    ctx.globalAlpha = 1;
  },

  /* ---------- Icône d'unité pour la boutique ---------- */
  icon(cv, type) {
    const ctx = cv.getContext('2d'), s = UNITS[type].size, k = 76 / (62 * s);
    ctx.setTransform(k, 0, 0, k, 42, 90);
    const fake = { def: UNITS[type], type, side: 0, face: 1, x: 0, lane: 0, moving: false, anim: 0, atkAnim: 0, flash: 0, cd: 0, carry: type === 'collecteur', dead: false, deadT: 0 };
    this.unit(ctx, fake, 0);
  },
};
