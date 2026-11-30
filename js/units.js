/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/units.js                                       |
 *  |  Description : Comportement d'une unité : récolte, ordres,       |
 *  |                combat, recul, mort en ragdoll, contrôle manuel   |
 *  |                et attaques spéciales du boss.                    |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

class Unit {
  constructor(side, type, x, hpMul = 1, dmgMul = 1) {
    this.id = Game.nextId++;
    this.side = side; this.type = type; this.def = UNITS[type];
    this.dir = side === 0 ? 1 : -1; this.face = this.dir;
    this.x = x; this.vx = 0; this.kb = 0; this.lane = ((this.id * 7) % 5 - 2) * 3;
    this.dmgMul = dmgMul; this.maxHp = this.def.hp * hpMul; this.hp = this.maxHp;
    this.cd = 0.4; this.atkAnim = 0; this.flash = 0; this.anim = Math.random() * 10;
    this.moving = false; this.hidden = false; this.dead = false; this.deadT = 0; this.dissolved = false;
    this.state = 'toMine'; this.timer = 0; this.carry = false; this.prevPh = 0;
    this.salvo = 0; this.rush = false; this.wall = false;
    this.spawnT = 0.5; this.dustT = Math.random() * 0.3;
    this.slamT = 6; this.summonT = 10;
    this.rag = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0 };
  }

  get fighter() { return this.def.kind !== 'miner'; }
  get armor() { return this.wall ? 0.75 : (this.def.armor || 0); }
  dmg(power = 1) { return this.def.dmg * this.dmgMul * power * (this.rush ? 1.4 : 1); }

  homeX() {
    const off = this.def.kind === 'melee' ? 330 : 240;
    return CFG.BASE_X[this.side] + this.dir * (off + ((this.id % 5) - 2) * 12);
  }

  moveTo(tx, dt, spd = 1) {
    tx = Math.max(30, Math.min(CFG.WORLD_W - 30, tx));
    const dx = tx - this.x;
    if (Math.abs(dx) < 3) { this.moving = false; return true; }
    const v = this.def.speed * spd * (this.rush ? 1.6 : 1);
    const step = Math.sign(dx) * Math.min(Math.abs(dx), v * dt);
    this.x += step; this.vx = step / dt; this.face = Math.sign(dx);
    this.moving = true; this.anim += dt * v / 80;
    return false;
  }

  update(dt, G) {
    const S = G.sides[this.side];
    this.vx = 0; this.cd -= dt; this.flash -= dt; this.spawnT -= dt;
    this.rush = this.type === 'lame' && S.buff.lame > 0;
    this.wall = this.type === 'garde' && S.buff.garde > 0;
    this.atkAnim = Math.max(0, this.atkAnim - dt * (this.def.size > 1.5 ? 1.8 : 3.5));
    if (this.kb) {
      this.x = Math.max(30, Math.min(CFG.WORLD_W - 30, this.x + this.kb * dt));
      this.kb *= Math.pow(0.03, dt);
      if (Math.abs(this.kb) < 6) this.kb = 0;
    }
    if (this.moving && !this.hidden) {
      this.dustT -= dt;
      if (this.dustT <= 0) { G.dust(this.x - this.face * 4, this.def.size); this.dustT = this.def.size > 1.5 ? 0.18 : 0.32; }
    }
    if (this.def.boss) this.bossSkills(dt, G);
    if (this === G.controlled) return this.updateControlled(dt, G);

    const stance = this.def.boss || (G.mode === 'survie' && this.side === 1) ? 'attack' : S.stance;
    if (stance === 'retreat') return this.retreat(dt);
    this.hidden = false;
    if (!this.fighter) return this.mine(dt, G);

    const f = G.nearestFoe(this);
    if (f && f.d <= this.def.range) {
      this.moving = false;
      this.face = Math.sign(f.x - this.x) || this.face;
      if (this.cd <= 0) this.attack(f, G);
      return;
    }
    const engage = f && (stance === 'attack' || Math.abs(f.x - CFG.BASE_X[this.side]) < 700);
    if (engage) this.moveTo(f.x - Math.sign(f.x - this.x) * this.def.range * 0.8, dt);
    else if (this.moveTo(this.homeX(), dt)) this.face = this.dir;
  }

  retreat(dt) {
    if (this.moveTo(CFG.BASE_X[this.side], dt, 1.25)) {
      this.hidden = true;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * dt);
    } else this.hidden = false;
  }

  mine(dt, G) {
    const S = G.sides[this.side];
    if (this.state === 'toMine') {
      const mx = CFG.MINE_X[this.side][this.id % 2] + ((this.id % 3) - 1) * 14;
      if (this.moveTo(mx, dt)) { this.state = 'mining'; this.timer = CFG.MINE_TIME; this.face = this.dir; }
    } else if (this.state === 'mining') {
      this.moving = false; this.timer -= dt;
      const ph = Math.sin(this.timer * 9);
      this.atkAnim = (ph + 1) / 2;
      if (this.prevPh > 0 && ph <= 0) {
        G.sparks(this.x + this.face * 22, -10, PAL.tq, 3, 90);
        if (this.side === 0) Sound.play('mine', this.x);
      }
      this.prevPh = ph;
      if (this.timer <= 0) { this.carry = true; this.state = 'toBase'; this.atkAnim = 0; }
    } else if (this.moveTo(CFG.BASE_X[this.side] + this.dir * 36, dt)) {
      const gain = Math.round(CFG.MINE_AMOUNT * S.mods.mine);
      S.crystals += gain;
      this.carry = false; this.state = 'toMine';
      if (this.side === 0 && G.mode !== 'demo') G.text(this.x, -72, '+' + gain, PAL.tq);
    }
  }

  attack(f, G, power = 1) {
    this.atkAnim = 1;
    const k = this.def.kind;
    if (this.salvo > 0) { this.salvo--; this.cd = 0.22; }
    else this.cd = this.def.cd * (power > 1 ? 0.7 : 1);
    if (k === 'ranged' || k === 'mage') { G.fire(this, f.x, power, f.t); return; }
    const x = this.x + this.face * this.def.range * 0.7;
    if (this.def.aoe) {
      G.areaHit(f.x, this.def.aoe, this.side, this.dmg(power), this.def.size > 2 ? 120 : 60);
      G.shake = Math.max(G.shake, this.def.boss ? 9 : 5);
      G.ring(f.x, 0, this.def.aoe, this.side);
      Sound.play('thud', this.x);
    } else {
      G.hitTarget(f.t, this.dmg(power), this.face * (this.type === 'garde' ? 90 : 50));
      Sound.play(this.type === 'garde' ? 'stab' : 'slash', this.x);
    }
    G.sparks(x, -30 * this.def.size, this.side === 0 ? PAL.tq : PAL.red, 3, 80);
  }

  updateControlled(dt, G) {
    this.hidden = false;
    const I = G.input;
    if (I.left && !I.right) this.moveTo(this.x - 200, dt, 1.2);
    else if (I.right && !I.left) this.moveTo(this.x + 200, dt, 1.2);
    else this.moving = false;
    if (!I.attack || this.cd > 0) return;
    const f = G.nearestFoe(this);
    const front = f && (Math.sign(f.x - this.x) === this.face || f.d < 6);
    const k = this.def.kind;
    if (k === 'ranged' || k === 'mage') {
      const tx = front && f.d <= this.def.range * 1.2 ? f.x : this.x + this.face * this.def.range * 0.8;
      this.cd = this.salvo > 0 ? (this.salvo--, 0.22) : this.def.cd * 0.7;
      this.atkAnim = 1;
      G.fire(this, tx, 1.4, front ? f.t : null);
    } else if (front && f.d <= this.def.range + 6) this.attack(f, G, 1.5);
    else { this.cd = this.def.cd * 0.5; this.atkAnim = 1; Sound.play('swing', this.x); }
  }

  /* Boss : onde de choc et invocations */
  bossSkills(dt, G) {
    this.slamT -= dt; this.summonT -= dt;
    if (this.slamT <= 0) {
      this.slamT = 9; this.atkAnim = 1;
      const x = this.x + this.face * 60;
      G.areaHit(x, 170, this.side, 80 * this.dmgMul, 320);
      G.shake = 16; G.ring(x, 0, 170, this.side); G.ring(x, 0, 110, this.side);
      for (let i = 0; i < 3; i++) G.sparks(x + (i - 1) * 60, 0, PAL.red, 14, 260);
      Sound.play('slam', this.x);
    }
    if (this.summonT <= 0) {
      this.summonT = 14;
      for (let i = 0; i < 2; i++) G.spawn(this.side, 'lame', this.x - this.face * (30 + i * 20));
      G.sparks(this.x, -60, PAL.red, 20, 200);
    }
  }

  /* Mort : projeté en arrière puis désintégré */
  die(G, dir) {
    this.dead = true; this.deadT = 0;
    const d = dir || -this.face;
    this.rag = { x: 0, y: 0, vx: d * (70 + Math.random() * 90), vy: -150 - Math.random() * 80, rot: 0, vr: d * (5 + Math.random() * 3) };
    if (this === G.controlled) G.release();
    if (this.def.boss) { G.shake = 22; for (let i = 0; i < 5; i++) G.sparks(this.x, -40 - i * 30, PAL.red, 30, 380); }
  }

  updateDead(dt, G) {
    this.deadT += dt;
    const r = this.rag;
    if (r.y < 0 || r.vy < 0) {
      r.vy += 700 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt;
      if (r.y >= 0) { r.y = 0; r.vy = 0; r.vx = 0; r.vr = 0; }
    }
    if (!this.dissolved && this.deadT > 0.65) {
      this.dissolved = true;
      G.dissolve(this.x + r.x, this.def.size, this.side === 0 ? PAL.p : PAL.e, this.side === 0 ? PAL.tq : PAL.red);
    }
  }
}
