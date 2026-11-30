/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/units.js                                       |
 *  |  Description : Comportement d'une unité : récolte, ordres        |
 *  |                (Repli / Défendre / Attaquer), combat, contrôle   |
 *  |                manuel par le joueur.                             |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

class Unit {
  constructor(side, type, x, mult = 1) {
    this.id = Game.nextId++;
    this.side = side; this.type = type; this.def = UNITS[type];
    this.dir = side === 0 ? 1 : -1; this.face = this.dir;
    this.x = x; this.vx = 0; this.lane = ((this.id * 7) % 5 - 2) * 3;
    this.mult = mult; this.maxHp = this.def.hp * mult; this.hp = this.maxHp;
    this.cd = 0.4; this.atkAnim = 0; this.flash = 0; this.anim = Math.random() * 10;
    this.moving = false; this.hidden = false; this.dead = false; this.deadT = 0;
    this.state = 'toMine'; this.timer = 0; this.carry = false;
  }

  get fighter() { return this.def.kind !== 'miner'; }

  /* Position de garde devant le Noyau (mêlée devant, tireurs derrière) */
  homeX() {
    const off = this.def.kind === 'melee' ? 330 : 240;
    return CFG.BASE_X[this.side] + this.dir * (off + ((this.id % 5) - 2) * 12);
  }

  /* Avance vers tx ; renvoie true une fois arrivé */
  moveTo(tx, dt, spd = 1) {
    tx = Math.max(30, Math.min(CFG.WORLD_W - 30, tx));
    const dx = tx - this.x;
    if (Math.abs(dx) < 3) { this.moving = false; return true; }
    const step = Math.sign(dx) * Math.min(Math.abs(dx), this.def.speed * spd * dt);
    this.x += step; this.vx = step / dt; this.face = Math.sign(dx);
    this.moving = true; this.anim += dt * this.def.speed / 80;
    return false;
  }

  update(dt, G) {
    this.vx = 0; this.cd -= dt; this.flash -= dt;
    this.atkAnim = Math.max(0, this.atkAnim - dt * (this.type === 'titan' ? 2 : 3.5));
    if (this === G.controlled) return this.updateControlled(dt, G);
    const stance = (G.mode === 'survie' && this.side === 1) ? 'attack' : G.sides[this.side].stance;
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

  /* Repli : on rentre dans le Noyau, invisible et soigné */
  retreat(dt) {
    if (this.moveTo(CFG.BASE_X[this.side], dt, 1.2)) {
      this.hidden = true;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * dt);
    } else this.hidden = false;
  }

  /* Collecteur : gisement -> extraction -> retour au Noyau */
  mine(dt, G) {
    if (this.state === 'toMine') {
      const mx = CFG.MINE_X[this.side][this.id % 2] + ((this.id % 3) - 1) * 14;
      if (this.moveTo(mx, dt)) { this.state = 'mining'; this.timer = CFG.MINE_TIME; this.face = this.dir; }
    } else if (this.state === 'mining') {
      this.moving = false; this.timer -= dt;
      this.atkAnim = (Math.sin(this.timer * 9) + 1) / 2;
      if (this.timer <= 0) { this.carry = true; this.state = 'toBase'; this.atkAnim = 0; }
    } else if (this.moveTo(CFG.BASE_X[this.side] + this.dir * 36, dt)) {
      G.sides[this.side].crystals += CFG.MINE_AMOUNT;
      this.carry = false; this.state = 'toMine';
      if (this.side === 0) G.text(this.x, -72, '+' + CFG.MINE_AMOUNT, PAL.tq);
    }
  }

  attack(f, G, power = 1) {
    this.cd = this.def.cd * (power > 1 ? 0.7 : 1);
    this.atkAnim = 1;
    const k = this.def.kind;
    if (k === 'ranged' || k === 'mage') G.fire(this, f.x, power, f.t);
    else if (this.def.aoe) G.areaHit(f.x, this.def.aoe, this.side, this.def.dmg * power * this.mult);
    else G.hitTarget(f.t, this.def.dmg * power * this.mult);
  }

  /* Contrôle manuel : déplacement et attaques bonus (x1,5 mêlée, x1,4 tir) */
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
      this.cd = this.def.cd * 0.7; this.atkAnim = 1;
      G.fire(this, tx, 1.4, front ? f.t : null);
    } else if (front && f.d <= this.def.range + 6) this.attack(f, G, 1.5);
    else { this.cd = this.def.cd * 0.5; this.atkAnim = 1; }
  }
}
