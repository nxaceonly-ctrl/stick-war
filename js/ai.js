/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/ai.js                                          |
 *  |  Description : Cerveau d'une armée IA (économie, recrutement,    |
 *  |                tourelle, ordres, capacités, boss) et vagues du   |
 *  |                mode Survie.                                      |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

/* ---------- IA d'une armée (campagne, et les deux camps de la démo) ---------- */
class Brain {
  constructor(side, cfg) {
    this.side = side; this.c = cfg;
    this.t = 1.5; this.next = null; this.bossDone = false;
  }

  update(dt, G) {
    const c = this.c, me = this.side, S = G.sides[me];
    S.crystals += c.income * dt;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.7;

    let miners = 0, army = 0, foeArmy = 0, foeNear = 0;
    for (const u of G.units) {
      if (u.dead) continue;
      if (u.side === me) { if (u.fighter) army += u.def.pop; else miners++; }
      else if (u.fighter) {
        foeArmy += u.def.pop;
        if (Math.abs(u.x - CFG.BASE_X[me]) < 700) foeNear++;
      }
    }
    if (S.queue.collecteur) miners += S.queue.collecteur.n;

    /* Économie et recrutement */
    if (miners < c.miners) G.buy(me, 'collecteur');
    else if (G.time >= c.delay) {
      if (S.def.turret < c.turret) {
        const cost = Defense.turretCost(G, me);
        if (cost !== null && S.crystals > cost + 250) Defense.build(G, me);
      }
      if (!this.next) this.next = c.roster[Math.floor(Math.random() * c.roster.length)];
      if (G.buy(me, this.next) === true) this.next = null;
    }

    /* Ordres */
    const strong = army >= c.attackAt && (army >= foeArmy * 0.8 || army >= CFG.POP_CAP - 12);
    if (S.stance !== 'retreat' && foeArmy > army * 1.8 && foeNear >= 3 && army < c.attackAt) S.stance = 'retreat';
    else if (S.stance === 'retreat' && (foeNear === 0 || army >= foeArmy)) S.stance = 'defend';
    else if (S.stance === 'defend' && strong) S.stance = 'attack';
    else if (S.stance === 'attack' && army < Math.ceil(c.attackAt / 2)) S.stance = 'defend';

    /* Capacités */
    if (c.abilities && S.stance !== 'retreat') {
      for (const type in ABILITIES) {
        if (Abilities.ready(G, me, type) && Abilities.useful(G, me, type) && Math.random() < 0.4) Abilities.cast(G, me, type);
      }
    }

    /* Boss final */
    if (c.boss && !this.bossDone && S.core && (S.core.hp / S.core.max < 0.65 || G.time > 170)) {
      this.bossDone = true;
      const b = G.spawn(me, 'souverain', CFG.BASE_X[me] - 60 * (me === 0 ? -1 : 1));
      G.boss = b; G.shake = 20;
      G.sparks(b.x, -80, PAL.red, 60, 360);
      Sound.play('boss');
      UI.toast('Le Souverain des Ombres entre dans la bataille !', 3);
    }
  }
}

/* ---------- Vagues du mode Survie ---------- */
const Waves = {
  n: 0, timer: 8, pending: [], spawnT: 0, active: false,

  reset() { this.n = 0; this.timer = 8; this.pending = []; this.spawnT = 0; this.active = false; },

  update(dt, G) {
    if (this.pending.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        G.spawn(1, this.pending.shift(), CFG.WORLD_W - 40, { hp: 1 + this.n * 0.07, dmg: 1 + this.n * 0.03 });
        this.spawnT = 0.8;
      }
      return;
    }
    if (G.units.some(u => u.side === 1 && !u.dead)) return;

    if (this.active) {
      this.active = false;
      const r = 150 + this.n * 40;
      G.sides[0].crystals += r;
      UI.toast(`Vague ${this.n} repoussée · +${r} cristaux`, 2.5);
      Sound.play('coin');
      this.timer = 10;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.n++;
      this.pending = this.build(this.n);
      this.active = true; this.spawnT = 0;
      UI.banner(`Vague ${this.n}`, this.n % 5 === 0 ? 'Des Titans corrompus arrivent' : 'Les Corrompus approchent');
      Sound.play('wave');
    }
  },

  build(n) {
    const list = [], add = (t, c) => { for (let i = 0; i < c; i++) list.push(t); };
    if (n % 5 === 0) add('titan', n / 5);
    add('lame', 2 + n);
    if (n >= 4) add('garde', Math.floor((n - 2) / 2));
    if (n >= 2) add('tireur', Math.floor(n / 2));
    if (n >= 6) add('arcaniste', Math.floor((n - 4) / 2));
    return list;
  },
};
