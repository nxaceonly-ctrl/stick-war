/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/game.js                                        |
 *  |  Description : Moteur de partie : état, production, ciblage,     |
 *  |                dégâts, projectiles, caméra, fin de partie et     |
 *  |                sauvegarde de la progression.                     |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

/* ---------- Sauvegarde locale (niveaux débloqués, record Survie) ---------- */
const Save = {
  data: { unlocked: 0, done: [], best: 0 },
  load() { try { const d = JSON.parse(localStorage.getItem('elyx-war')); if (d) Object.assign(this.data, d); } catch (e) { /* stockage indisponible */ } },
  write() { try { localStorage.setItem('elyx-war', JSON.stringify(this.data)); } catch (e) { /* stockage indisponible */ } },
};

/* ---------- Partie ---------- */
const Game = {
  running: false, paused: false, over: false,
  mode: 'campagne', li: 0, L: null,
  units: [], projs: [], parts: [], texts: [],
  sides: null, cam: { x: 0 },
  view: { k: 1, scale: 1, dpr: 1, w: 800, groundPx: 400 },
  time: 0, controlled: null, nextId: 1,
  input: { left: false, right: false, attack: false },
  stats: { made: 0, lost: 0, kills: 0 },

  start(mode, li = 0) {
    this.mode = mode; this.li = li;
    const L = this.L = mode === 'campagne' ? LEVELS[li] : SURVIE;
    this.units = []; this.projs = []; this.parts = []; this.texts = [];
    this.sides = [0, 1].map(i => ({
      crystals: L.start[i], stance: 'defend', queue: {},
      core: L.coreHp[i] ? { hp: L.coreHp[i], max: L.coreHp[i] } : null,
    }));
    this.time = 0; this.controlled = null; this.over = false; this.paused = false; this.running = true;
    this.input.left = this.input.right = this.input.attack = false;
    this.cam.x = 0;
    for (let i = 0; i < 2; i++) this.spawn(0, 'collecteur');
    if (mode === 'campagne') for (let i = 0; i < 2; i++) this.spawn(1, 'collecteur');
    this.stats = { made: 0, lost: 0, kills: 0 };
    AI.reset(); Waves.reset();
  },

  stop() {
    this.running = false; this.over = false; this.paused = false;
    this.units = []; this.projs = []; this.parts = []; this.texts = [];
    this.controlled = null; this.sides = null;
  },

  /* ---------- Recrutement ---------- */
  spawn(side, type, x, mult = 1) {
    const u = new Unit(side, type, x ?? CFG.BASE_X[side] + (side === 0 ? 30 : -30), mult);
    this.units.push(u);
    if (side === 0) this.stats.made++;
    return u;
  },

  popOf(side) {
    let p = 0;
    for (const u of this.units) if (u.side === side && !u.dead) p += u.def.pop;
    const q = this.sides[side].queue;
    for (const t in q) p += q[t].n * UNITS[t].pop;
    return p;
  },

  buy(side, type) {
    const S = this.sides[side], d = UNITS[type];
    const q = S.queue[type] || (S.queue[type] = { n: 0, t: 0 });
    if (q.n >= CFG.QUEUE_MAX) return 'file';
    if (S.crystals < d.cost) return 'cristaux';
    if (this.popOf(side) + d.pop > CFG.POP_CAP) return 'pop';
    S.crystals -= d.cost; q.n++;
    return true;
  },

  /* ---------- Boucle ---------- */
  update(dt) {
    if (!this.running || this.paused) return;
    this.updateFx(dt);
    this.updateCam(dt);
    if (this.over) return;
    this.time += dt;

    for (let s = 0; s < 2; s++) {
      const q = this.sides[s].queue;
      for (const type in q) {
        const e = q[type];
        if (e.n <= 0) continue;
        e.t += dt;
        if (e.t >= UNITS[type].time) { e.t = 0; e.n--; this.spawn(s, type); }
      }
    }
    if (this.mode === 'campagne') AI.update(dt, this); else Waves.update(dt, this);

    for (const u of this.units) { if (u.dead) u.deadT += dt; else u.update(dt, this); }
    this.units = this.units.filter(u => !u.dead || u.deadT < 1.6);
    for (const p of this.projs) this.moveProj(p, dt);
    this.projs = this.projs.filter(p => !p.done);
  },

  /* ---------- Ciblage : unité ou Noyau ennemi le plus proche ---------- */
  nearestFoe(u) {
    let best = null, bd = Infinity;
    for (const o of this.units) {
      if (o.side === u.side || o.dead || o.hidden) continue;
      const d = Math.abs(o.x - u.x) - 6 * o.def.size;
      if (d < bd) { bd = d; best = o; }
    }
    const foe = 1 - u.side, core = this.sides[foe].core;
    if (core && core.hp > 0) {
      const cx = CFG.BASE_X[foe], d = Math.abs(cx - u.x) - CFG.CORE_R;
      if (d < bd) { bd = d; best = { core: true, side: foe, x: cx }; }
    }
    return best ? { t: best, x: best.x, d: Math.max(0, bd) } : null;
  },

  /* ---------- Dégâts ---------- */
  hitUnit(o, amt) {
    if (o.dead) return;
    o.hp -= amt * (1 - (o.def.armor || 0));
    o.flash = 0.1;
    this.sparks(o.x, o.lane - 30 * o.def.size, o.side === 0 ? PAL.tq : PAL.red, 4, 120);
    if (o.hp > 0) return;
    o.dead = true; o.deadT = 0;
    if (o.side === 0) this.stats.lost++; else this.stats.kills++;
    if (o === this.controlled) this.release();
  },

  hitCore(side, amt) {
    const c = this.sides[side].core;
    if (!c || c.hp <= 0) return;
    c.hp = Math.max(0, c.hp - amt);
    const col = side === 0 ? PAL.tq : PAL.red;
    this.sparks(CFG.BASE_X[side] + (Math.random() - 0.5) * 40, -40 - Math.random() * 80, col, 5, 160);
    if (c.hp <= 0) {
      for (let i = 0; i < 4; i++) this.sparks(CFG.BASE_X[side], -40 - i * 35, col, 30, 420);
      this.end(side === 1);
    }
  },

  hitTarget(t, amt) { if (t.core) this.hitCore(t.side, amt); else this.hitUnit(t, amt); },

  areaHit(x, r, side, amt) {
    const foe = 1 - side;
    for (const o of this.units) if (o.side === foe && !o.dead && !o.hidden && Math.abs(o.x - x) <= r) this.hitUnit(o, amt);
    if (this.sides[foe].core && Math.abs(CFG.BASE_X[foe] - x) <= r + CFG.CORE_R) this.hitCore(foe, amt);
  },

  /* ---------- Projectiles (flèches plasma, orbes) ---------- */
  fire(u, tx, power, tgt) {
    const s = u.def.size, sx = u.x + u.face * 12 * s, sy = u.lane - 38 * s;
    const T = Math.min(1, Math.max(0.3, Math.abs(tx - sx) / 620));
    if (tgt && tgt.vx) tx += tgt.vx * T;
    const ty = -24;
    this.projs.push({
      x: sx, y: sy, vx: (tx - sx) / T, vy: (ty - sy - 0.5 * CFG.GRAVITY * T * T) / T,
      t: 0, T, side: u.side, dmg: u.def.dmg * power * u.mult, aoe: u.def.aoe || 0, done: false,
    });
  },

  moveProj(p, dt) {
    p.t += dt; p.vy += CFG.GRAVITY * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.t < p.T) return;
    p.done = true;
    const foe = 1 - p.side;
    if (p.aoe) {
      this.areaHit(p.x, p.aoe, p.side, p.dmg);
      this.sparks(p.x, -8, p.side === 0 ? PAL.tq : PAL.red, 22, 240);
      return;
    }
    let best = null, bd = 22;
    for (const o of this.units) {
      if (o.side !== foe || o.dead || o.hidden) continue;
      const d = Math.abs(o.x - p.x);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) this.hitUnit(best, p.dmg);
    else if (this.sides[foe].core && Math.abs(CFG.BASE_X[foe] - p.x) < CFG.CORE_R + 10) this.hitCore(foe, p.dmg);
    else this.sparks(p.x, p.y, PAL.steel, 3, 60);
  },

  /* ---------- Effets ---------- */
  updateFx(dt) {
    for (const p of this.parts) {
      p.life -= dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > 0) { p.y = 0; p.vy *= -0.3; p.vx *= 0.6; }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const tx of this.texts) { tx.life -= dt; tx.y -= 30 * dt; }
    this.texts = this.texts.filter(tx => tx.life > 0);
  },

  sparks(x, y, col, n, sp = 150) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * sp;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.4 + Math.random() * 0.5, max: 0.9, col, sz: 1.5 + Math.random() * 2 });
    }
    if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
  },

  text(x, y, txt, col, big = false) { this.texts.push({ x, y, txt, col, big, life: big ? 2.4 : 1.1 }); },

  /* ---------- Caméra ---------- */
  updateCam(dt) {
    const V = this.view, max = CFG.WORLD_W - V.w;
    if (this.controlled) {
      const tx = this.controlled.x - V.w / 2;
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 5);
    } else {
      const sp = 900 * dt;
      if (this.input.left) this.cam.x -= sp;
      if (this.input.right) this.cam.x += sp;
    }
    this.clampCam(max);
  },

  clampCam(max = CFG.WORLD_W - this.view.w) {
    this.cam.x = max > 0 ? Math.min(max, Math.max(0, this.cam.x)) : max / 2;
  },

  /* ---------- Contrôle manuel ---------- */
  control(u) { this.controlled = u; u.hidden = false; UI.showCtrl(u); },

  release() {
    if (!this.controlled) return;
    this.controlled = null;
    this.input.left = this.input.right = this.input.attack = false;
    UI.hideCtrl();
  },

  /* ---------- Fin de partie ---------- */
  end(win) {
    if (this.over) return;
    this.over = true;
    this.release();
    let wave = 0;
    if (this.mode === 'campagne') {
      if (win) {
        const d = Save.data;
        d.unlocked = Math.max(d.unlocked, Math.min(LEVELS.length - 1, this.li + 1));
        if (!d.done.includes(this.li)) d.done.push(this.li);
        Save.write();
      }
    } else {
      wave = Waves.active ? Waves.n - 1 : Waves.n;
      Save.data.best = Math.max(Save.data.best, wave);
      Save.write();
    }
    setTimeout(() => UI.showEnd(win, wave), 1400);
  },
};
