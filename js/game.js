/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/game.js                                        |
 *  |  Description : Moteur de partie : état, production, ciblage,     |
 *  |                dégâts, projectiles, effets, caméra, ralenti de   |
 *  |                fin et calcul des étoiles.                        |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Game = {
  running: false, paused: false, over: false,
  mode: 'demo', li: 0, L: DEMO, diff: DIFFS.normal,
  units: [], projs: [], parts: [], rings: [], texts: [], rains: [],
  sides: null, brains: [null, null], boss: null,
  cam: { x: 0 }, view: { k: 1, scale: 1, dpr: 1, w: 800, groundPx: 400 },
  time: 0, controlled: null, nextId: 1, shake: 0, slowT: 0, flash: 0, result: null,
  input: { left: false, right: false, attack: false },
  stats: { made: 0, lost: 0, kills: 0 },

  /* ---------- Démarrage ---------- */
  start(mode, li = 0) {
    this.mode = mode; this.li = li;
    const L = this.L = mode === 'campagne' ? LEVELS[li] : mode === 'survie' ? SURVIE : DEMO;
    const D = this.diff = mode === 'demo' ? DIFFS.normal : DIFFS[Save.data.diff];
    const P = Progress.mods(mode === 'demo');
    this.units = []; this.projs = []; this.parts = []; this.rings = []; this.texts = []; this.rains = [];
    this.sides = [0, 1].map(i => {
      const coreMul = i === 0 ? P.core : D.hp;
      const hp = L.coreHp[i] * coreMul;
      return {
        crystals: L.start[i] + (i === 0 ? P.bonus : 0), stance: 'defend', queue: {}, ab: {}, buff: {},
        core: hp ? { hp, max: hp } : null,
        def: Defense.make(i, coreMul),
        mods: i === 0 ? { hp: P.hp, dmg: P.dmg, mine: P.mine, tower: P.tower } : { hp: D.hp, dmg: D.dmg, mine: 1, tower: 0 },
      };
    });
    this.brains = [
      mode === 'demo' ? new Brain(0, L) : null,
      mode === 'survie' ? null : new Brain(1, { ...L, income: L.income * D.income }),
    ];
    this.boss = null; this.result = null;
    this.time = 0; this.controlled = null; this.over = false; this.paused = false; this.running = true;
    this.shake = 0; this.slowT = 0; this.flash = 0;
    this.input.left = this.input.right = this.input.attack = false;
    this.cam.x = mode === 'demo' ? (CFG.WORLD_W - this.view.w) / 2 : 0;
    for (let i = 0; i < 2; i++) this.spawn(0, 'collecteur');
    if (mode !== 'survie') for (let i = 0; i < 2; i++) this.spawn(1, 'collecteur');
    if (mode === 'demo') this.demoArmies();
    this.stats = { made: 0, lost: 0, kills: 0 };
    Waves.reset();
  },

  /* ---------- Recrutement ---------- */
  spawn(side, type, x, extra = { hp: 1, dmg: 1 }) {
    const m = this.sides[side].mods;
    const u = new Unit(side, type, x ?? CFG.BASE_X[side] + (side === 0 ? 30 : -30), m.hp * extra.hp, m.dmg * extra.dmg);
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
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.3; }
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt * 1.5);
    this.updateFx(dt);
    this.updateCam(dt);

    if (!this.over) {
      this.time += dt;
      for (let s = 0; s < 2; s++) {
        const q = this.sides[s].queue;
        for (const type in q) {
          const e = q[type];
          if (e.n <= 0) continue;
          e.t += dt;
          if (e.t >= UNITS[type].time) {
            e.t = 0; e.n--;
            this.spawn(s, type);
            if (s === 0 && this.mode !== 'demo') Sound.play('spawn', CFG.BASE_X[0]);
          }
        }
      }
      for (const b of this.brains) if (b) b.update(dt, this);
      if (this.mode === 'survie') Waves.update(dt, this);
      Abilities.update(dt, this);
      Defense.update(dt, this);
    }

    for (const u of this.units) { if (u.dead) u.updateDead(dt, this); else u.update(dt, this); }
    this.units = this.units.filter(u => !u.dead || u.deadT < 0.7);
    if (this.boss && this.boss.dead) this.boss = null;
    for (const p of this.projs) this.moveProj(p, dt);
    this.projs = this.projs.filter(p => !p.done);
    if (this.mode === 'demo') this.demoUpkeep();
  },

  /* Démo : deux armées déjà au contact derrière le menu */
  demoArmies() {
    const mix = ['lame', 'lame', 'lame', 'tireur', 'tireur', 'garde', 'arcaniste', 'titan'];
    for (let s = 0; s < 2; s++) {
      mix.forEach((t, i) => this.spawn(s, t, CFG.WORLD_W / 2 + (s ? 1 : -1) * (120 + i * 26 + (UNITS[t].kind === 'melee' ? 0 : 140))));
      this.sides[s].stance = 'attack';
      this.sides[s].def.turret = 2;
    }
  },

  /* La démo tourne en boucle : on remet les Noyaux d'aplomb */
  demoUpkeep() {
    for (const S of this.sides) if (S.core.hp < S.core.max * 0.5) S.core.hp = S.core.max;
  },

  /* ---------- Ciblage ---------- */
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
  hitUnit(o, amt, kb = 0) {
    if (o.dead) return;
    o.hp -= amt * (1 - o.armor);
    o.flash = 0.1;
    if (kb && !o.def.boss) o.kb += kb / Math.max(1, o.def.size * o.def.size * 0.8);
    this.sparks(o.x, o.lane - 30 * o.def.size, o.side === 0 ? PAL.tq : PAL.red, 5, 130);
    Sound.play('hit', o.x);
    if (o.hp > 0) return;
    o.die(this, Math.sign(kb) || -o.face);
    if (o.side === 0) this.stats.lost++; else this.stats.kills++;
  },

  hitCore(side, amt) {
    const c = this.sides[side].core;
    if (!c || c.hp <= 0) return;
    amt = Defense.absorb(this, side, amt);
    c.hp = Math.max(0, c.hp - amt);
    const col = side === 0 ? PAL.tq : PAL.red;
    this.sparks(CFG.BASE_X[side] + (Math.random() - 0.5) * 40, -40 - Math.random() * 80, col, 5, 160);
    Sound.play('corehit', CFG.BASE_X[side]);
    if (c.hp <= 0) this.coreDown(side);
  },

  hitTarget(t, amt, kb = 0) { if (t.core) this.hitCore(t.side, amt); else this.hitUnit(t, amt, kb); },

  areaHit(x, r, side, amt, kb = 0) {
    const foe = 1 - side;
    for (const o of this.units) {
      if (o.side !== foe || o.dead || o.hidden || Math.abs(o.x - x) > r) continue;
      this.hitUnit(o, amt, kb ? Math.sign(o.x - x || 1) * kb : 0);
    }
    if (this.sides[foe].core && Math.abs(CFG.BASE_X[foe] - x) <= r + CFG.CORE_R) this.hitCore(foe, amt);
  },

  /* ---------- Projectiles ---------- */
  fire(u, tx, power, tgt) {
    const s = u.def.size;
    const kind = u.def.kind === 'mage' ? 'orb' : 'arrow';
    this.fireFrom({ x: u.x + u.face * 12 * s, y: u.lane - 38 * s, tx, side: u.side, dmg: u.dmg(power), aoe: u.def.aoe || 0, kind, tgt });
    Sound.play(kind === 'orb' ? 'orb' : 'arrow', u.x);
  },

  fireFrom(o) {
    let tx = o.tx;
    const T = o.T || Math.min(1, Math.max(0.3, Math.abs(tx - o.x) / (o.speed || 620)));
    if (o.tgt && o.tgt.vx) tx += o.tgt.vx * T;
    const ty = -24, g = o.kind === 'bolt' ? 200 : CFG.GRAVITY;
    this.projs.push({
      x: o.x, y: o.y, vx: (tx - o.x) / T, vy: (ty - o.y - 0.5 * g * T * T) / T, g,
      t: 0, T, side: o.side, dmg: o.dmg, aoe: o.aoe || 0, kind: o.kind, done: false,
    });
  },

  moveProj(p, dt) {
    p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'orb' && Math.random() < 0.7) this.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: -40, life: 0.35, max: 0.35, col: p.side ? PAL.red : PAL.tq, sz: 3 });
    if (p.t < p.T) return;
    p.done = true;
    const foe = 1 - p.side, col = p.side === 0 ? PAL.tq : PAL.red;
    if (p.aoe) {
      this.areaHit(p.x, p.aoe, p.side, p.dmg, 90);
      this.sparks(p.x, -8, col, 26, 260);
      this.ring(p.x, 0, p.aoe, p.side);
      this.shake = Math.max(this.shake, 4);
      Sound.play('boom', p.x);
      return;
    }
    let best = null, bd = 22;
    for (const o of this.units) {
      if (o.side !== foe || o.dead || o.hidden) continue;
      const d = Math.abs(o.x - p.x);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) this.hitUnit(best, p.dmg, Math.sign(p.vx) * 30);
    else if (this.sides[foe].core && Math.abs(CFG.BASE_X[foe] - p.x) < CFG.CORE_R + 10) this.hitCore(foe, p.dmg);
    else this.sparks(p.x, Math.min(0, p.y), PAL.steel, 4, 70);
  },

  /* ---------- Effets ---------- */
  updateFx(dt) {
    for (const p of this.parts) {
      p.life -= dt; p.vy += (p.g ?? 500) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > 0 && (p.g ?? 500) > 0) { p.y = 0; p.vy *= -0.3; p.vx *= 0.6; }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter(r => r.t < r.dur);
    for (const tx of this.texts) { tx.life -= dt; tx.y -= 30 * dt; }
    this.texts = this.texts.filter(tx => tx.life > 0);
  },

  sparks(x, y, col, n, sp = 150) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * sp;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.4 + Math.random() * 0.5, max: 0.9, col, sz: 1.5 + Math.random() * 2.2 });
    }
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  },

  dust(x, size) {
    for (let i = 0; i < (size > 1.5 ? 4 : 2); i++) {
      this.parts.push({ x: x + (Math.random() - 0.5) * 8 * size, y: -1, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 25, g: 40, life: 0.5, max: 0.5, col: 'rgba(143,179,191,0.5)', sz: 2 + size * 1.5, soft: true });
    }
  },

  dissolve(x, size, body, acc) {
    for (let i = 0; i < 18 * size; i++) {
      this.parts.push({ x: x + (Math.random() - 0.5) * 30 * size, y: -Math.random() * 14 * size, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 60, g: -30, life: 0.6 + Math.random() * 0.6, max: 1.2, col: Math.random() < 0.5 ? body : acc, sz: 2 + Math.random() * 2 });
    }
  },

  ring(x, y, r, side, dur = 0.45) { this.rings.push({ x, y, r, side, t: 0, dur }); },
  text(x, y, txt, col, big = false) { this.texts.push({ x, y, txt, col, big, life: big ? 2.4 : 1.1 }); },

  /* ---------- Caméra ---------- */
  updateCam(dt) {
    const V = this.view;
    if (this.mode === 'demo') {
      let sum = 0, n = 0;
      for (const u of this.units) if (u.fighter && !u.dead && !u.hidden) { sum += u.x; n++; }
      const tx = (n ? sum / n : CFG.WORLD_W / 2) - V.w / 2;
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 0.6);
    } else if (this.controlled) {
      const tx = this.controlled.x - V.w / 2;
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 5);
    } else {
      const sp = 900 * dt;
      if (this.input.left) this.cam.x -= sp;
      if (this.input.right) this.cam.x += sp;
    }
    this.clampCam();
  },

  clampCam() {
    const max = CFG.WORLD_W - this.view.w;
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
  coreDown(side) {
    if (this.mode === 'demo' || this.over) return;
    const x = CFG.BASE_X[side], col = side === 0 ? PAL.tq : PAL.red;
    for (let i = 0; i < 5; i++) this.sparks(x, -30 - i * 35, col, 40, 460);
    for (let i = 0; i < 3; i++) this.ring(x, -60, 80 + i * 70, side, 0.9 + i * 0.2);
    this.shake = 26; this.flash = 1; this.slowT = 1.4;
    this.cam.x = x - this.view.w / 2; this.release();
    Sound.play('explode', x);
    this.end(side === 1);
  },

  end(win) {
    if (this.over) return;
    this.over = true;
    let wave = 0, stars = 0, gained = 0;
    if (this.mode === 'campagne' && win) {
      const d = Save.data, c = this.sides[0].core;
      stars = Progress.starsFor(c.hp / c.max);
      gained = Math.max(0, stars - (d.stars[this.li] || 0));
      d.stars[this.li] = Math.max(d.stars[this.li] || 0, stars);
      d.unlocked = Math.max(d.unlocked, Math.min(LEVELS.length - 1, this.li + 1));
      Save.write();
    } else if (this.mode === 'survie') {
      wave = Waves.active ? Waves.n - 1 : Waves.n;
      const before = Progress.starsTotal();
      Save.data.best = Math.max(Save.data.best, wave);
      Save.write();
      gained = Progress.starsTotal() - before;
    }
    this.result = { win, wave, stars, gained };
    Sound.play(win ? 'win' : 'lose');
    setTimeout(() => UI.showEnd(), 2000);
  },
};
