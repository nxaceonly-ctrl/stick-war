/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/ai.js                                          |
 *  |  Description : Cerveau des Ombres en campagne (économie,         |
 *  |                recrutement, attaque) et vagues du mode Survie.   |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

/* ---------- IA de campagne ---------- */
const AI = {
  t: 0,
  next: null,

  reset() { this.t = 2; this.next = null; },

  update(dt, G) {
    const L = G.L, S = G.sides[1];
    S.crystals += L.income * dt;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.7;

    let miners = 0, army = 0, foeArmy = 0;
    for (const u of G.units) {
      if (u.dead) continue;
      if (u.side === 1) { if (u.fighter) army += u.def.pop; else miners++; }
      else if (u.fighter) foeArmy += u.def.pop;
    }
    const q = S.queue;
    miners += q.collecteur ? q.collecteur.n : 0;

    if (miners < L.miners) G.buy(1, 'collecteur');
    else if (G.time >= L.delay) {
      if (!this.next) this.next = L.roster[Math.floor(Math.random() * L.roster.length)];
      if (G.buy(1, this.next) === true) this.next = null;
    }

    const strong = army >= L.attackAt && (army >= foeArmy * 0.8 || army >= CFG.POP_CAP - 12);
    if (S.stance !== 'attack' && strong) S.stance = 'attack';
    else if (S.stance === 'attack' && army < Math.ceil(L.attackAt / 2)) S.stance = 'defend';
  },
};

/* ---------- Vagues du mode Survie ---------- */
const Waves = {
  n: 0, timer: 8, pending: [], spawnT: 0, active: false,

  reset() { this.n = 0; this.timer = 8; this.pending = []; this.spawnT = 0; this.active = false; },

  update(dt, G) {
    if (this.pending.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        G.spawn(1, this.pending.shift(), CFG.WORLD_W - 40, 1 + this.n * 0.07);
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
      this.timer = 10;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.n++;
      this.pending = this.build(this.n);
      this.active = true; this.spawnT = 0;
      UI.toast(`Vague ${this.n} en approche`, 2);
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
