/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/render-world.js                                |
 *  |  Description : Dessin du décor et de la scène : ciel à aurores,  |
 *  |                ville néon en parallaxe, sol réfléchissant,       |
 *  |                Noyaux, défenses, projectiles, effets, overlays.  |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Render = {
  stars: [], mounts: [], city: [], towers: [], cracks: [[], []],

  /* ---------- Décor généré une fois (aléatoire mais fixe) ---------- */
  init() {
    let seed = 1337;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) this.stars.push({ x: rnd(), y: rnd(), r: rnd() * 1.3 + 0.3, p: rnd() * 6 });
    let raw = [];
    for (let x = 0; x <= 4000; x += 60) raw.push(40 + rnd() * 110);
    this.mounts = raw.map((h, i) => (h + (raw[i - 1] || h) + (raw[i + 1] || h)) / 3);
    let x = 0;
    while (x < 4000) {
      const w = 40 + rnd() * 80, h = 30 + rnd() * 140, win = [];
      for (let j = 0; j < 8; j++) if (rnd() > 0.4) win.push([rnd() * (w - 8) + 3, rnd() * (h - 12) + 6]);
      const sign = rnd() > 0.72 ? (rnd() > 0.5 ? PAL.tq : PAL.violet) : null;
      this.city.push({ x, w, h, win, sign, antenna: rnd() > 0.7 });
      x += w + 6 + rnd() * 30;
    }
    for (let tx = 100; tx < 4000; tx += 350 + rnd() * 400) this.towers.push({ x: tx, h: 120 + rnd() * 120, w: 8 + rnd() * 10, p: rnd() * 6 });
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < 7; i++) {
        const sx = (rnd() - 0.5) * 34, sy = -24 - rnd() * 100, pts = [[sx, sy]];
        for (let j = 0; j < 3; j++) pts.push([pts[j][0] + (rnd() - 0.5) * 16, pts[j][1] - 6 - rnd() * 12]);
        this.cracks[s].push(pts);
      }
    }
  },

  /* ---------- Image complète ---------- */
  frame(ctx, V, G, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, k = V.k, gy = V.groundPx, cx = G.cam.x;
    const shx = G.shake ? (Math.random() - 0.5) * G.shake * k : 0, shy = G.shake ? (Math.random() - 0.5) * G.shake * k * 0.6 : 0;
    this.sky(ctx, W, H, gy, k, cx, t);

    ctx.setTransform(k, 0, 0, k, -cx * k + shx, gy + shy);
    const L = cx - 80, R = cx + V.w + 80;
    const vis = u => u.x > L - 60 && u.x < R + 60;
    this.ground(ctx, L, R, cx + V.w / 2, G);

    /* Reflets sur le sol */
    ctx.save();
    ctx.beginPath(); ctx.rect(L, 0, R - L, 400); ctx.clip();
    ctx.transform(1, 0, 0, -0.42, 0, 0);
    ctx.globalAlpha = 0.14;
    for (let s = 0; s < 2; s++) this.coreAt(ctx, G, s, t);
    for (const u of G.units) if (!u.dead && !u.hidden && vis(u)) this.unit(ctx, u, t);
    ctx.restore();

    for (let s = 0; s < 2; s++) for (const mx of CFG.MINE_X[s]) if (mx > L - 50 && mx < R + 50) this.crystals(ctx, mx, t);
    for (let s = 0; s < 2; s++) this.coreAt(ctx, G, s, t);
    if (G.sides) for (let s = 0; s < 2; s++) {
      const D = G.sides[s].def;
      this.turret(ctx, s, D, t, s === 0 && G.mode !== 'demo');
      this.sentries(ctx, s, D, t);
    }

    const list = G.units.filter(vis).sort((a, b) => a.lane - b.lane);
    for (const u of list) if (!u.hidden) this.unit(ctx, u, t);
    for (const u of list) if (!u.dead && !u.hidden && u.hp < u.maxHp) this.hpBar(ctx, u);
    if (G.controlled) this.marker(ctx, G.controlled, t);

    if (G.sides) for (let s = 0; s < 2; s++) {
      const S = G.sides[s];
      if (S.core && S.core.hp > 0) { this.shield(ctx, s, S.def, t); this.beam(ctx, s, S.def); }
    }
    for (const p of G.projs) this.proj(ctx, p);
    this.fx(ctx, G);
    this.motes(ctx, L, R, t);

    this.overlay(ctx, W, H, G, k);
  },

  /* ---------- Ciel ---------- */
  sky(ctx, W, H, gy, k, cx, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, PAL.sky0); g.addColorStop(0.55, PAL.sky1); g.addColorStop(1, PAL.sky2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    /* Aurores : rideaux de lumière verticaux qui ondulent */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const step = Math.max(3, Math.round(W / 420));
    for (let i = 0; i < 2; i++) {
      const base = gy * (0.1 + i * 0.12), len = 120 * k, off = cx * (0.04 + i * 0.02) * k;
      const c = i ? '138,125,255' : '34,227,211', a = i ? 0.08 : 0.11;
      const ag = ctx.createLinearGradient(0, 0, 0, len);
      ag.addColorStop(0, `rgba(${c},0)`); ag.addColorStop(0.18, `rgba(${c},${a})`); ag.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = ag;
      for (let x = 0; x < W; x += step) {
        const u = (x + off) / k;
        const y = base + Math.sin(u * 0.006 + t * 0.3 + i * 2) * 30 * k + Math.sin(u * 0.017 - t * 0.5) * 9 * k;
        const fade = 0.35 + 0.65 * Math.max(0, Math.sin(u * 0.0023 + t * 0.12 + i));
        ctx.globalAlpha = fade;
        ctx.save(); ctx.translate(x, y); ctx.fillRect(0, 0, step, len * (0.6 + 0.4 * Math.sin(u * 0.03 + t))); ctx.restore();
      }
    }
    ctx.restore();

    /* Étoiles + étoile filante */
    ctx.fillStyle = '#d6fbff';
    for (const s of this.stars) {
      const sx = ((s.x * W * 1.3 - cx * 0.06 * k) % W + W) % W;
      ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.8 + s.p));
      ctx.fillRect(sx, s.y * gy * 0.85, s.r * 1.5, s.r * 1.5);
    }
    const ph = t % 9;
    if (ph < 0.9) {
      const n = Math.floor(t / 9), sx0 = W * (0.15 + ((n * 0.37) % 0.6)), sy0 = gy * 0.12;
      const px = sx0 + ph * 340 * k, py = sy0 + ph * 120 * k;
      const lg = ctx.createLinearGradient(px, py, px - 90 * k, py - 32 * k);
      lg.addColorStop(0, 'rgba(255,255,255,0.9)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1 - ph / 0.9; ctx.strokeStyle = lg; ctx.lineWidth = Math.max(1, 1.4 * k);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 90 * k, py - 32 * k); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* Planète */
    const px = W * 0.72 - cx * 0.04 * k, py = gy * 0.34, pr = Math.max(26, 54 * k);
    const halo = ctx.createRadialGradient(px, py, pr * 0.5, px, py, pr * 3.4);
    halo.addColorStop(0, 'rgba(34,227,211,0.2)'); halo.addColorStop(1, 'rgba(34,227,211,0)');
    ctx.fillStyle = halo; ctx.fillRect(px - pr * 3.4, py - pr * 3.4, pr * 6.8, pr * 6.8);
    const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
    pg.addColorStop(0, '#174452'); pg.addColorStop(1, '#06141c');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(34,227,211,0.55)'; ctx.lineWidth = Math.max(1, k);
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.75, pr * 0.32, -0.25, 0, 7); ctx.stroke();

    /* Montagnes lointaines */
    const mk = k * 0.5, moff = ((cx * 0.15 * mk) % (4000 * mk) + 4000 * mk) % (4000 * mk);
    ctx.fillStyle = PAL.mount;
    for (let rep = 0; rep <= Math.ceil(W / (4000 * mk)) + 1; rep++) {
      ctx.beginPath(); ctx.moveTo(rep * 4000 * mk - moff, gy);
      this.mounts.forEach((h, i) => ctx.lineTo(i * 60 * mk + rep * 4000 * mk - moff, gy - h * mk * 1.4));
      ctx.lineTo((rep + 1) * 4000 * mk - moff, gy); ctx.fill();
    }

    /* Ville néon */
    const ck = k * 0.6, span = 4000 * ck, off = ((cx * 0.35 * ck) % span + span) % span;
    for (let rep = 0; rep <= Math.ceil(W / span) + 1; rep++) {
      for (const b of this.city) {
        const bx = b.x * ck - off + rep * span, top = gy - b.h * ck;
        if (bx > W || bx + b.w * ck < 0) continue;
        ctx.fillStyle = PAL.city; ctx.fillRect(bx, top, b.w * ck, b.h * ck);
        if (b.antenna) { ctx.fillRect(bx + b.w * ck * 0.5, top - 18 * ck, 1.5 * ck, 18 * ck); ctx.fillStyle = PAL.red; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + b.x); ctx.fillRect(bx + b.w * ck * 0.5 - ck, top - 20 * ck, 3 * ck, 3 * ck); ctx.globalAlpha = 1; }
        if (b.sign) { ctx.fillStyle = b.sign; ctx.globalAlpha = 0.15; ctx.fillRect(bx - 2 * ck, top + 2 * ck, b.w * ck + 4 * ck, 9 * ck); ctx.globalAlpha = 0.75; ctx.fillRect(bx + 3 * ck, top + 5 * ck, b.w * ck - 6 * ck, 2.5 * ck); ctx.globalAlpha = 1; }
        ctx.fillStyle = 'rgba(34,227,211,0.35)';
        for (const [wx, wy] of b.win) ctx.fillRect(bx + wx * ck, top + wy * ck, 2.5 * ck, 2.5 * ck);
      }
    }

    /* Pylônes proches */
    const tk = k * 0.85, tspan = 4000 * tk, toff = ((cx * 0.65 * tk) % tspan + tspan) % tspan;
    for (let rep = 0; rep <= Math.ceil(W / tspan) + 1; rep++) {
      for (const p of this.towers) {
        const bx = p.x * tk - toff + rep * tspan;
        if (bx < -40 * tk || bx > W + 40 * tk) continue;
        ctx.fillStyle = PAL.near;
        ctx.beginPath(); ctx.moveTo(bx - p.w * tk, gy); ctx.lineTo(bx - 2 * tk, gy - p.h * tk); ctx.lineTo(bx + 2 * tk, gy - p.h * tk); ctx.lineTo(bx + p.w * tk, gy); ctx.fill();
        ctx.fillStyle = PAL.tq; ctx.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + p.p));
        ctx.fillRect(bx - 2 * tk, gy - p.h * tk - 3 * tk, 4 * tk, 4 * tk); ctx.globalAlpha = 1;
      }
    }

    const haze = ctx.createLinearGradient(0, gy - 80 * k, 0, gy);
    haze.addColorStop(0, 'rgba(13,42,58,0)'); haze.addColorStop(1, 'rgba(13,42,58,0.85)');
    ctx.fillStyle = haze; ctx.fillRect(0, gy - 80 * k, W, 80 * k);
  },

  /* ---------- Sol ---------- */
  ground(ctx, L, R, mid, G) {
    const g = ctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, '#08202b'); g.addColorStop(1, PAL.ground);
    ctx.fillStyle = g; ctx.fillRect(L, 0, R - L, 700);
    for (let s = 0; s < 2; s++) {
      const x = CFG.BASE_X[s];
      if (x < L - 300 || x > R + 300) continue;
      if (s === 1 && G.mode === 'survie') continue;
      ctx.save(); ctx.translate(x, 0); ctx.scale(1, 0.22);
      const lg = ctx.createRadialGradient(0, 0, 10, 0, 0, 280);
      lg.addColorStop(0, s ? 'rgba(255,61,110,0.28)' : 'rgba(34,227,211,0.28)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, 0, 280, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(34,227,211,0.1)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(L / 80) * 80; x < R; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x + (x - mid) * 0.35, 100); }
    for (const y of [12, 30, 58, 96]) { ctx.moveTo(L, y); ctx.lineTo(R, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34,227,211,0.25)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(R, 0); ctx.stroke();
    ctx.strokeStyle = PAL.tq; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(R, 0); ctx.stroke();
  },

  crystals(ctx, x, t) {
    const glow = 0.55 + 0.25 * Math.sin(t * 2 + x);
    const gl = ctx.createRadialGradient(x, -10, 2, x, -10, 50);
    gl.addColorStop(0, `rgba(34,227,211,${0.25 * glow})`); gl.addColorStop(1, 'rgba(34,227,211,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 50, -60, 100, 70);
    const shards = [[-16, 24, 8], [0, 38, 10], [14, 22, 8], [26, 13, 6], [-27, 12, 5]];
    for (const [dx, h, w] of shards) {
      const g = ctx.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, `rgba(230,255,252,${glow})`); g.addColorStop(1, 'rgba(34,227,211,0.3)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + dx - w, 0); ctx.lineTo(x + dx - w * 0.6, -h * 0.7); ctx.lineTo(x + dx, -h);
      ctx.lineTo(x + dx + w * 0.6, -h * 0.7); ctx.lineTo(x + dx + w, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x + dx, -h); ctx.lineTo(x + dx, -h * 0.2); ctx.stroke();
    }
  },

  /* ---------- Noyaux ---------- */
  coreAt(ctx, G, s, t) {
    const surv = G.mode === 'survie' && G.running;
    if (s === 1 && surv) { this.rift(ctx, CFG.WORLD_W - 40, t); return; }
    const S = G.sides ? G.sides[s] : null, c = S ? S.core : null;
    this.core(ctx, s, CFG.BASE_X[s], c ? c.hp / c.max : 1, t, S ? S.def.deploy : 0);
  },

  core(ctx, side, x, ratio, t, deploy) {
    ctx.save(); ctx.translate(x, 0);
    if (ratio > 0 && ratio < 0.3 && Math.sin(t * 18) > 0.6) ctx.globalAlpha *= 0.7;
    const col = side ? PAL.red : PAL.tq;
    if (side === 0) {
      ctx.fillStyle = '#0b2230'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(60, 0); ctx.lineTo(46, -18); ctx.lineTo(-46, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; for (let i = -2; i <= 2; i++) { ctx.globalAlpha *= 1; ctx.fillRect(i * 16 - 4, -10, 8, 2); }
      if (ratio > 0) {
        ctx.fillStyle = '#081a24';
        ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-14, -112); ctx.lineTo(14, -112); ctx.lineTo(34, -18); ctx.closePath(); ctx.fill();
        const eg = ctx.createLinearGradient(0, -112, 0, -18);
        eg.addColorStop(0, 'rgba(34,227,211,0.55)'); eg.addColorStop(1, 'rgba(34,227,211,0.05)');
        ctx.fillStyle = eg; ctx.fillRect(-4 - Math.sin(t * 7) * 1.5, -110, 8 + Math.sin(t * 7) * 3, 92);
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-14, -112); ctx.moveTo(34, -18); ctx.lineTo(14, -112); ctx.stroke();
        this.coreCracks(ctx, 0, ratio);
        if (deploy > 0) {
          ctx.fillStyle = '#0b2230'; ctx.fillRect(-72 * deploy, -116, 144 * deploy, 6);
          ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(-72 * deploy, -116, 144 * deploy, 6);
        }
        const fy = -150 + Math.sin(t * 2) * 5;
        const g = ctx.createRadialGradient(0, fy, 4, 0, fy, 80);
        g.addColorStop(0, `rgba(34,227,211,${0.25 + ratio * 0.35})`); g.addColorStop(1, 'rgba(34,227,211,0)');
        ctx.fillStyle = g; ctx.fillRect(-80, fy - 80, 160, 160);
        const cg = ctx.createLinearGradient(0, fy - 26, 0, fy + 22);
        cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, col);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.moveTo(0, fy - 27); ctx.lineTo(15, fy); ctx.lineTo(0, fy + 22); ctx.lineTo(-15, fy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(34,227,211,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, fy, 30, 7, Math.sin(t) * 0.2, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, fy, 22, 5, -Math.sin(t * 1.3) * 0.3, 0, 7); ctx.stroke();
      } else this.rubble(ctx, col);
    } else {
      ctx.fillStyle = '#1a0a12'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(38, -16); ctx.lineTo(-38, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (ratio > 0) {
        ctx.beginPath(); ctx.moveTo(-30, -16); ctx.lineTo(-17, -150); ctx.lineTo(0, -178); ctx.lineTo(17, -150); ctx.lineTo(30, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,61,110,0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-22, -40); ctx.lineTo(22, -40); ctx.moveTo(-19, -80); ctx.lineTo(19, -80); ctx.stroke();
        this.coreCracks(ctx, 1, ratio);
        if (deploy > 0) {
          ctx.fillStyle = '#1a0a12'; ctx.fillRect(-72 * deploy, -128, 144 * deploy, 6);
          ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(-72 * deploy, -128, 144 * deploy, 6);
        }
        const p = 0.6 + 0.4 * Math.sin(t * 3);
        const g = ctx.createRadialGradient(0, -110, 2, 0, -110, 50);
        g.addColorStop(0, `rgba(255,61,110,${0.6 * p})`); g.addColorStop(1, 'rgba(255,61,110,0)');
        ctx.fillStyle = g; ctx.fillRect(-50, -160, 100, 100);
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -110, 9, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#1a0a12'; ctx.beginPath(); ctx.ellipse(Math.sin(t * 0.7) * 3, -110, 2.5, 5, 0, 0, 7); ctx.fill();
      } else this.rubble(ctx, col);
    }
    ctx.restore();
  },

  coreCracks(ctx, side, ratio) {
    const n = Math.round((1 - ratio) * this.cracks[side].length);
    if (!n) return;
    ctx.strokeStyle = side ? '#ffd0dc' : '#d8fffb'; ctx.lineWidth = 1.2;
    for (let i = 0; i < n; i++) this.seg(ctx, this.cracks[side][i]);
  },

  rubble(ctx, col) {
    ctx.fillStyle = '#0b1a22'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    for (const [x, w, h] of [[-30, 22, 16], [-6, 26, 24], [20, 18, 12]]) { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x + w * 0.3, -18 - h); ctx.lineTo(x + w, -18 - h * 0.5); ctx.lineTo(x + w, -18); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  },

  rift(ctx, x, t) {
    ctx.save(); ctx.translate(x, -80);
    const g = ctx.createRadialGradient(0, 0, 5, 0, 0, 120);
    g.addColorStop(0, 'rgba(255,61,110,0.35)'); g.addColorStop(1, 'rgba(255,61,110,0)');
    ctx.fillStyle = g; ctx.fillRect(-120, -120, 240, 240);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(255,61,110,${0.25 + i * 0.15})`; ctx.lineWidth = 3 - i * 0.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 20 - i * 3 + Math.sin(t * 3 + i) * 2, 80 - i * 11, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20,4,10,0.9)'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 56, 0, 0, 7); ctx.fill();
    ctx.restore();
  },

  /* ---------- Défenses ---------- */
  turret(ctx, s, D, t, slot) {
    const x = Defense.turretX(s), col = s ? PAL.red : PAL.tq, dark = s ? '#1a0a12' : '#0b2230';
    ctx.save(); ctx.translate(x, 0);
    if (D.turret === 0) {
      if (slot) {
        ctx.globalAlpha *= 0.3 + 0.15 * Math.sin(t * 3);
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-14, -34); ctx.lineTo(14, -34); ctx.lineTo(22, 0); ctx.stroke();
        ctx.setLineDash([]);
        this.seg(ctx, [[-6, -17], [6, -17]]); this.seg(ctx, [[0, -23], [0, -11]]);
      }
      ctx.restore(); return;
    }
    const lv = D.turret;
    ctx.fillStyle = dark; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(17, -14); ctx.lineTo(-17, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(-6, -50, 12, 36); ctx.strokeRect(-6, -50, 12, 36);
    ctx.fillStyle = col;
    for (let i = 0; i < lv; i++) ctx.fillRect(-4, -22 - i * 9, 8, 3);
    ctx.translate(0, -58); ctx.rotate(D.aim); ctx.translate(-D.rec * 4, 0);
    ctx.fillStyle = dark; ctx.beginPath(); ctx.roundRect(-13, -9, 26, 18, 4); ctx.fill(); ctx.stroke();
    ctx.lineCap = 'round';
    for (let i = 0; i < lv; i++) {
      const y = (i - (lv - 1) / 2) * 6;
      ctx.strokeStyle = PAL.steel; ctx.lineWidth = 3; this.seg(ctx, [[10, y], [27, y]]);
      ctx.fillStyle = col; ctx.fillRect(26, y - 2, 3, 4);
    }
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-2, 0, 3.2, 0, 7); ctx.fill();
    if (D.rec > 0.6) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(32, 0, 5 * D.rec, 0, 7); ctx.fill(); }
    ctx.restore();
  },

  sentries(ctx, s, D, t) {
    if (D.deploy <= 0.05 || !D.sentries) return;
    ctx.save(); ctx.globalAlpha *= D.deploy;
    for (let i = 0; i < D.sentries; i++) {
      const p = Defense.sentryPos(s, i, D.sentries);
      const fake = { def: UNITS.tireur, type: 'tireur', side: s, face: s ? -1 : 1, x: p.x, lane: p.y, moving: false, anim: 0, atkAnim: 0, flash: 0,
        cd: D.shot === i && D.shotT > 0 ? UNITS.tireur.cd * D.shotT / 0.35 : 0, dead: false, spawnT: 0, sentry: true };
      this.unit(ctx, fake, t);
    }
    ctx.restore();
  },

  shield(ctx, s, D, t) {
    if (D.deploy <= 0.02 || D.shield <= 0) return;
    const x = CFG.BASE_X[s], col = s ? '255,61,110' : '34,227,211';
    const str = D.shield / D.shieldMax, fl = Math.max(0, D.sflash) * 2;
    ctx.save(); ctx.translate(x, 0);
    const rx = 118, ry = 200 * D.deploy;
    const g = ctx.createLinearGradient(0, -ry, 0, 0);
    g.addColorStop(0, `rgba(${col},${(0.12 + fl * 0.2) * D.deploy})`); g.addColorStop(1, `rgba(${col},${0.03 * D.deploy})`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${col},${(0.35 + 0.4 * str + fl) * D.deploy})`; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineWidth = 0.8; ctx.strokeStyle = `rgba(${col},${0.18 * D.deploy})`;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.ellipse(0, 0, rx * (1 - i * 0.22), ry * (1 - i * 0.05), 0, Math.PI, Math.PI * 2); ctx.stroke(); }
    const sweep = (t * 0.8) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.25 * D.deploy})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI + sweep * Math.PI - 0.15, Math.PI + sweep * Math.PI + 0.15); ctx.stroke();
    ctx.restore();
  },

  beam(ctx, s, D) {
    if (!D.beam) return;
    const x0 = CFG.BASE_X[s], y0 = s ? -110 : -150, b = D.beam, col = s ? PAL.red : PAL.tq;
    const pts = [[x0, y0]];
    for (let i = 1; i < 7; i++) { const f = i / 7; pts.push([x0 + (b.x - x0) * f + (Math.random() - 0.5) * 14, y0 + (b.y - y0) * f + (Math.random() - 0.5) * 14]); }
    pts.push([b.x, b.y]);
    ctx.save(); ctx.lineJoin = 'round'; ctx.globalAlpha *= Math.min(1, b.t * 6);
    ctx.strokeStyle = col; ctx.globalAlpha *= 0.35; ctx.lineWidth = 8; this.seg(ctx, pts);
    ctx.globalAlpha /= 0.35; ctx.lineWidth = 2.5; this.seg(ctx, pts);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; this.seg(ctx, pts);
    ctx.restore();
  },

  /* ---------- Projectiles et effets ---------- */
  proj(ctx, p) {
    const col = p.side === 0 ? PAL.tq : PAL.red, a = Math.atan2(p.vy, p.vx), c = Math.cos(a), s = Math.sin(a);
    ctx.lineCap = 'round';
    if (p.kind === 'orb') {
      ctx.fillStyle = p.side === 0 ? PAL.tqA : PAL.redA;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 7); ctx.fill();
      return;
    }
    const len = p.kind === 'bolt' ? 22 : 16;
    const tg = ctx.createLinearGradient(p.x, p.y, p.x - c * len * 2, p.y - s * len * 2);
    tg.addColorStop(0, col); tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = tg; ctx.lineWidth = p.kind === 'bolt' ? 4 : 2.5;
    this.seg(ctx, [[p.x, p.y], [p.x - c * len * 2, p.y - s * len * 2]]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    this.seg(ctx, [[p.x, p.y], [p.x - c * len * 0.6, p.y - s * len * 0.6]]);
  },

  fx(ctx, G) {
    for (const r of G.rings) {
      const p = r.t / r.dur, rad = r.r * (0.3 + p * 0.9);
      ctx.strokeStyle = r.side ? PAL.red : PAL.tq; ctx.globalAlpha = (1 - p) * 0.8; ctx.lineWidth = 3 * (1 - p) + 0.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.22, 0, 0, 7); ctx.stroke();
    }
    for (const p of G.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max) * (p.soft ? 0.6 : 1);
      ctx.fillStyle = p.col;
      if (p.soft) { ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (1.6 - p.life / p.max), 0, 7); ctx.fill(); }
      else ctx.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const tx of G.texts) {
      ctx.globalAlpha = Math.min(1, tx.life * 2);
      ctx.font = tx.big ? '800 26px Orbitron, sans-serif' : '700 14px Rajdhani, sans-serif';
      ctx.fillStyle = tx.col; ctx.fillText(tx.txt, tx.x, tx.y);
    }
    ctx.globalAlpha = 1;
  },

  motes(ctx, L, R, t) {
    const span = R - L + 200;
    ctx.fillStyle = PAL.tq;
    for (let i = 0; i < 36; i++) {
      const x = L - 100 + ((i * 397 + t * 14 * (1 + i % 3)) % span), y = -((i * 131) % 230) - 10 + Math.sin(t * 0.7 + i) * 12;
      ctx.globalAlpha = 0.15 + 0.25 * Math.abs(Math.sin(t + i));
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  },

  /* ---------- Superpositions écran ---------- */
  overlay(ctx, W, H, G, k) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${G.flash * 0.55})`; ctx.fillRect(0, 0, W, H); }
    const b = G.boss;
    if (b && !b.dead && G.mode !== 'demo') {
      const d = G.view.dpr, bw = Math.min(W * 0.6, 520 * d), x = (W - bw) / 2, y = 14 * d;
      ctx.fillStyle = 'rgba(10,2,6,0.8)'; ctx.fillRect(x - 2 * d, y - 2 * d, bw + 4 * d, 14 * d);
      ctx.fillStyle = PAL.red; ctx.fillRect(x, y, bw * Math.max(0, b.hp / b.maxHp), 10 * d);
      ctx.font = `800 ${11 * d}px Orbitron, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText('SOUVERAIN DES OMBRES', W / 2, y + 26 * d);
    }
  },

  marker(ctx, u, t) {
    const y = u.lane - 78 * u.def.size + Math.sin(t * 6) * 3;
    ctx.fillStyle = PAL.tq;
    ctx.beginPath(); ctx.moveTo(u.x - 7, y - 8); ctx.lineTo(u.x + 7, y - 8); ctx.lineTo(u.x, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.tqA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(u.x, 2, 16 * u.def.size, 4, 0, 0, 7); ctx.stroke();
  },

  hpBar(ctx, u) {
    const s = u.def.size, w = 26 * Math.min(s, 1.6), y = u.lane - 68 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(u.x - w / 2 - 1, y - 1, w + 2, 5.5);
    ctx.fillStyle = u.side === 0 ? PAL.tq : PAL.red; ctx.fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.maxHp), 3.5);
  },

  seg(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  },
};
