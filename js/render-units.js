/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/render-units.js                                |
 *  |  Description : Dessin des combattants : squelette animé (marche, |
 *  |                inclinaison, recul, ragdoll), armes lumineuses,   |
 *  |                traînées d'attaque, effets de capacités, boss.    |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

Object.assign(Render, {
  unit(ctx, u, t) {
    const d = u.def, s = d.size, f = u.face;
    const acc = u.side === 0 ? PAL.tq : PAL.red;
    const col = u.flash > 0 ? '#ffffff' : (u.side === 0 ? PAL.p : PAL.e);
    ctx.save();
    ctx.translate(u.x, u.lane);
    if (u.dead) {
      const r = u.rag;
      ctx.translate(r.x, r.y); ctx.rotate(r.rot);
      ctx.globalAlpha *= Math.max(0, 1 - Math.max(0, u.deadT - 0.45) / 0.22);
    }
    if (u.spawnT > 0) {
      const a = u.spawnT / 0.5;
      const g = ctx.createLinearGradient(0, -110 * s, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, u.side ? 'rgba(255,61,110,0.6)' : 'rgba(34,227,211,0.6)');
      ctx.fillStyle = g; ctx.globalAlpha *= 1; ctx.fillRect(-10 * s * a, -110 * s, 20 * s * a, 110 * s);
      ctx.globalAlpha *= 1 - a;
    }
    ctx.scale(s * f, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const ph = u.anim * 11;
    const w = u.moving ? Math.sin(ph) : 0;
    const b = u.moving ? Math.abs(Math.cos(ph)) * 1.6 : Math.sin(t * 2 + u.x) * 0.4;
    const lean = u.moving ? (u.rush ? 5 : 2.5) : 0;
    const P = { hy: -24 - b, ny: -42 - b, hd: -49 - b, lean, w };

    if (u.rush) {
      ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.globalAlpha *= 0.6;
      for (const y of [-14, -30, -44]) this.seg(ctx, [[-10, y], [-26 - Math.random() * 8, y]]);
      ctx.globalAlpha /= 0.6;
    }

    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = s > 2 ? 3.6 : u.type === 'garde' ? 3.2 : 2.8;
    const lift1 = u.moving ? Math.max(0, Math.cos(ph)) * 3 : 0, lift2 = u.moving ? Math.max(0, -Math.cos(ph)) * 3 : 0;
    this.seg(ctx, [[0, P.hy], [w * 5 + 3, -12 - lift1], [w * 9, -lift1]]);
    this.seg(ctx, [[0, P.hy], [-w * 5 + 3, -12 - lift2], [-w * 9, -lift2]]);
    this.seg(ctx, [[0, P.hy], [1.5 + lean, P.ny]]);
    ctx.beginPath(); ctx.arc(2.5 + lean, P.hd, 6, 0, 7); ctx.fill();
    ctx.fillStyle = acc;
    ctx.fillRect(4 + lean, P.hd - 2, 5, 2.2);
    ctx.beginPath(); ctx.arc(0.8 + lean * 0.6, P.ny + 9, 1.7, 0, 7); ctx.fill();

    const sh = [1.5 + lean, P.ny + 2];
    this['w_' + u.type](ctx, u, sh, u.atkAnim, P, acc, col, t);
    ctx.restore();
  },

  /* Trait lumineux : halo large et transparent, puis trait net */
  glow(ctx, pts, color, w) {
    ctx.strokeStyle = color;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * 0.25; ctx.lineWidth = w * 3.2; this.seg(ctx, pts);
    ctx.globalAlpha = a; ctx.lineWidth = w; this.seg(ctx, pts);
  },

  /* Traînée en arc pendant une frappe */
  swoosh(ctx, c, a, r, from, to, acc) {
    if (a <= 0.08 || a >= 0.97) return;
    const cur = from + (to - from) * (1 - a);
    const al = ctx.globalAlpha;
    ctx.strokeStyle = acc; ctx.lineWidth = 6; ctx.globalAlpha = al * a * 0.55;
    ctx.beginPath(); ctx.arc(c[0], c[1], r, Math.max(from, cur - 1.4), cur); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.globalAlpha = al * a * 0.6;
    ctx.beginPath(); ctx.arc(c[0], c[1], r, Math.max(from, cur - 0.6), cur); ctx.stroke();
    ctx.globalAlpha = al;
  },

  backArm(ctx, sh, P, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2.8;
    this.seg(ctx, [sh, [sh[0] - 3 - P.w * 4, sh[1] + 7], [sh[0] - 4 - P.w * 6, sh[1] + 13]]);
  },

  w_collecteur(ctx, u, sh, a, P, acc, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.strokeRect(-10 + P.lean * 0.5, sh[1], 6, 14);
    if (u.carry) { ctx.fillStyle = acc; this.gem(ctx, -7 + P.lean * 0.5, sh[1] - 5, 4.5); }
    this.backArm(ctx, sh, P, col);
    const ang = 0.5 - a * 1.9, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 12, hy = sh[1] + s * 12, ex = hx + c * 12, ey = hy + s * 12;
    ctx.strokeStyle = col; ctx.lineWidth = 2.8; this.seg(ctx, [sh, [hx, hy]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[hx, hy], [ex, ey]]);
    this.glow(ctx, [[ex - s * 6, ey + c * 6], [ex + s * 6, ey - c * 6]], acc, 2.4);
  },

  w_lame(ctx, u, sh, a, P, acc, col, t) {
    ctx.strokeStyle = acc; ctx.lineWidth = 2;
    this.seg(ctx, [[1.5 + P.lean, P.ny + 1], [-6, P.ny + 3 + Math.sin(t * 9 + u.x) * 2], [-12 - P.lean, P.ny + 5 + Math.sin(t * 9 + u.x + 1) * 3]]);
    this.backArm(ctx, sh, P, col);
    const ang = a > 0 ? -2.3 + (1 - a) * 2.9 : -0.9 + P.w * 0.15, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 11, hy = sh[1] + s * 11;
    this.swoosh(ctx, sh, a, 32, -2.3, 0.6, acc);
    ctx.strokeStyle = col; ctx.lineWidth = 2.8; this.seg(ctx, [sh, [hx, hy]]);
    this.glow(ctx, [[hx, hy], [hx + c * 22, hy + s * 22]], acc, 2.6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9; this.seg(ctx, [[hx + c * 3, hy + s * 3], [hx + c * 20, hy + s * 20]]);
  },

  w_tireur(ctx, u, sh, a, P, acc, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    this.seg(ctx, [[-5, P.ny + 2], [-10, P.ny + 16]]);
    ctx.strokeStyle = acc; this.seg(ctx, [[-7, P.ny - 1], [-9, P.ny + 5]]); this.seg(ctx, [[-9, P.ny], [-11, P.ny + 6]]);
    const pull = Math.max(0, Math.min(1, 1 - u.cd / u.def.cd));
    const bx = 14 + P.lean * 0.3, by = sh[1] + 1, hx = bx - 6 - pull * 9;
    ctx.strokeStyle = col; ctx.lineWidth = 2.8;
    this.seg(ctx, [sh, [bx, by]]);
    this.seg(ctx, [sh, [hx, by + 1]]);
    const ox = bx - 6, ty = Math.sin(1.05) * 13, tx = ox + Math.cos(1.05) * 13;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1;
    this.seg(ctx, [[tx, by - ty], [hx, by], [tx, by + ty]]);
    ctx.strokeStyle = acc; ctx.lineWidth = 2.2;
    const al = ctx.globalAlpha;
    ctx.globalAlpha = al * 0.25; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(ox, by, 13, -1.05, 1.05); ctx.stroke();
    ctx.globalAlpha = al; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(ox, by, 13, -1.05, 1.05); ctx.stroke();
    if (pull > 0.4) this.glow(ctx, [[hx, by], [bx + 9, by]], u.salvo > 0 ? '#ffffff' : acc, 1.5);
  },

  w_garde(ctx, u, sh, a, P, acc, col) {
    const th = a * 12;
    ctx.strokeStyle = acc; ctx.lineWidth = 2.4;
    this.seg(ctx, [[-4 + P.lean, P.hd - 4], [2 + P.lean, P.hd - 9], [9 + P.lean, P.hd - 6]]);
    this.backArm(ctx, sh, P, col);
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    this.seg(ctx, [sh, [5 + th * 0.5, sh[1] + 5]]);
    const ly = sh[1] + 5;
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[-12 + th, ly], [30 + th, ly]]);
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.moveTo(30 + th, ly - 3.5); ctx.lineTo(39 + th, ly); ctx.lineTo(30 + th, ly + 3.5); ctx.closePath(); ctx.fill();
    if (a > 0.3) this.glow(ctx, [[34 + th, ly], [46 + th, ly]], acc, 1.4);
    const x0 = 9 + P.lean, al = ctx.globalAlpha;
    if (u.wall) {
      ctx.globalAlpha = al * 0.35; ctx.fillStyle = acc;
      ctx.beginPath(); ctx.ellipse(x0 + 6, (P.ny + P.hy) / 2 + 4, 13, 30, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = al;
    }
    ctx.fillStyle = u.side === 0 ? PAL.tqA : PAL.redA; ctx.strokeStyle = acc; ctx.lineWidth = u.wall ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(x0, P.ny - 2); ctx.lineTo(x0 + 7, P.ny); ctx.lineTo(x0 + 7, P.hy + 8); ctx.lineTo(x0 + 3, P.hy + 12); ctx.lineTo(x0, P.hy + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  },

  w_arcaniste(ctx, u, sh, a, P, acc, col, t) {
    ctx.strokeStyle = col; ctx.lineWidth = 2.6;
    this.seg(ctx, [[-5 + P.lean, P.hd + 6], [1 + P.lean, P.hd - 12], [10 + P.lean, P.hd - 3]]);
    this.seg(ctx, [[0, P.hy], [-8 - P.w * 2, -6]]); this.seg(ctx, [[0, P.hy], [8 - P.w * 2, -6]]);
    this.backArm(ctx, sh, P, col);
    const hx = 10 + P.lean, hy = sh[1] + 6 - a * 12;
    ctx.strokeStyle = col; ctx.lineWidth = 2.6; this.seg(ctx, [sh, [hx, hy]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[hx + 1, hy - 20], [hx + 1, hy + 26]]);
    const r = 4 + a * 3 + Math.sin(t * 5) * 0.6, oy = hy - 25, al = ctx.globalAlpha;
    ctx.fillStyle = u.side === 0 ? PAL.tqA : PAL.redA;
    ctx.beginPath(); ctx.arc(hx + 1, oy, r * 2.4, 0, 7); ctx.fill();
    ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(hx + 1, oy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.globalAlpha = al * 0.8; ctx.beginPath(); ctx.arc(hx + 1, oy, r * 0.4, 0, 7); ctx.fill();
    ctx.globalAlpha = al;
    ctx.fillStyle = acc;
    for (let i = 0; i < 3; i++) { const an = t * 3 + i * 2.1; ctx.fillRect(hx + 1 + Math.cos(an) * 10 - 1, oy + Math.sin(an) * 4 - 1, 2, 2); }
  },

  w_titan(ctx, u, sh, a, P, acc, col) {
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(sh[0], sh[1] + 1, 4.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = acc; ctx.lineWidth = 2;
    if (u.side === 0) this.seg(ctx, [[-3 + P.lean, P.hd - 5], [3 + P.lean, P.hd - 10], [8 + P.lean, P.hd - 5]]);
    else { this.seg(ctx, [[-1 + P.lean, P.hd - 4], [-5 + P.lean, P.hd - 12]]); this.seg(ctx, [[6 + P.lean, P.hd - 4], [10 + P.lean, P.hd - 12]]); }
    this.backArm(ctx, sh, P, col);
    const ang = a > 0 ? -2.4 + (1 - a) * 3 : -1.2 + P.w * 0.1, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 12, hy = sh[1] + s * 12;
    this.swoosh(ctx, sh, a, 38, -2.4, 0.6, acc);
    ctx.strokeStyle = col; ctx.lineWidth = 3.6; this.seg(ctx, [sh, [hx, hy]]);
    ctx.strokeStyle = '#6f8a94'; ctx.lineWidth = 4.5; this.seg(ctx, [[hx, hy], [hx + c * 24, hy + s * 24]]);
    const al = ctx.globalAlpha;
    ctx.fillStyle = acc; ctx.globalAlpha = al * 0.3; ctx.beginPath(); ctx.arc(hx + c * 26, hy + s * 26, 10, 0, 7); ctx.fill();
    ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(hx + c * 26, hy + s * 26, 5.5, 0, 7); ctx.fill();
  },

  w_souverain(ctx, u, sh, a, P, acc, col, t) {
    const al = ctx.globalAlpha;
    ctx.fillStyle = '#3a0d1a'; ctx.strokeStyle = acc; ctx.lineWidth = 1.2; ctx.globalAlpha = al * 0.95;
    ctx.beginPath(); ctx.moveTo(-1 + P.lean, P.ny + 1); ctx.lineTo(-18 - Math.sin(t * 3) * 3, -4); ctx.lineTo(-6, -2); ctx.lineTo(-1, P.hy); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = al;
    ctx.strokeStyle = acc; ctx.lineWidth = 1.6;
    this.seg(ctx, [[-3 + P.lean, P.hd - 5], [-3 + P.lean, P.hd - 12], [0 + P.lean, P.hd - 7], [2.5 + P.lean, P.hd - 14], [5 + P.lean, P.hd - 7], [8 + P.lean, P.hd - 12], [8 + P.lean, P.hd - 5]]);
    ctx.fillStyle = '#fff'; ctx.fillRect(4 + P.lean, P.hd - 2, 2, 1.2); ctx.fillRect(7 + P.lean, P.hd - 2, 2, 1.2);
    this.backArm(ctx, sh, P, col);
    const ang = a > 0 ? -2.4 + (1 - a) * 3 : -1.1, c = Math.cos(ang), s = Math.sin(ang);
    const hx = sh[0] + c * 12, hy = sh[1] + s * 12;
    this.swoosh(ctx, sh, a, 44, -2.4, 0.6, acc);
    ctx.strokeStyle = col; ctx.lineWidth = 3.4; this.seg(ctx, [sh, [hx, hy]]);
    ctx.strokeStyle = PAL.steel; ctx.lineWidth = 2; this.seg(ctx, [[hx - s * 4, hy + c * 4], [hx + s * 4, hy - c * 4]]);
    this.glow(ctx, [[hx, hy], [hx + c * 34, hy + s * 34]], acc, 3.2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; this.seg(ctx, [[hx + c * 4, hy + s * 4], [hx + c * 31, hy + s * 31]]);
  },

  gem(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.7, y); ctx.closePath(); ctx.fill();
  },

  /* Icône d'unité pour la boutique et l'aide */
  icon(cv, type) {
    const ctx = cv.getContext('2d'), s = UNITS[type].size, k = 76 / (62 * s);
    ctx.setTransform(k, 0, 0, k, 42, 90);
    const fake = { def: UNITS[type], type, side: 0, face: 1, x: 0, lane: 0, moving: false, anim: 0, atkAnim: 0, flash: 0, cd: 0,
      carry: type === 'collecteur', dead: false, spawnT: 0, salvo: 0 };
    this.unit(ctx, fake, 0);
  },
});
