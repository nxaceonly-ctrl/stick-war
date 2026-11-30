/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/abilities.js                                   |
 *  |  Description : Capacités spéciales par type d'unité (Ruée,       |
 *  |                Salve, Mur, Pluie d'orbes, Séisme) et recharges.  |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Abilities = {
  units(G, side, type) { return G.units.filter(u => u.side === side && u.type === type && !u.dead); },

  ready(G, side, type) {
    return !!ABILITIES[type] && G.L.units.includes(type) && (G.sides[side].ab[type] || 0) <= 0 && this.units(G, side, type).length > 0;
  },

  cast(G, side, type) {
    if (!this.ready(G, side, type)) return false;
    const S = G.sides[side], A = ABILITIES[type], col = side ? PAL.red : PAL.tq;
    const list = this.units(G, side, type).filter(u => !u.hidden);
    S.ab[type] = A.cd;

    if (type === 'lame' || type === 'garde') {
      S.buff[type] = A.dur;
      for (const u of list) { G.ring(u.x, u.lane - 28 * u.def.size, 28, side); G.sparks(u.x, u.lane - 30, col, 6, 120); }
    } else if (type === 'tireur') {
      for (const u of list) { u.salvo = 3; u.cd = Math.min(u.cd, 0.05); }
    } else if (type === 'arcaniste') {
      G.rains.push({ side, x: this.rainTarget(G, side), n: 10, t: 0, dmg: UNITS.arcaniste.dmg * 0.9 * S.mods.dmg });
    } else if (type === 'titan') {
      for (const u of list) {
        u.atkAnim = 1;
        const x = u.x + u.face * 30;
        G.areaHit(x, 120, side, 60 * u.dmgMul, 320);
        G.ring(x, 0, 120, side); G.ring(x, 0, 70, side);
        G.sparks(x, 0, col, 24, 280);
      }
      G.shake = Math.max(G.shake, 14);
    }
    Sound.play(type === 'titan' ? 'slam' : 'ability');
    if (side === 0 && G.mode !== 'demo') UI.abilityFired(type);
    return true;
  },

  /* Cible de la pluie : l'ennemi le plus proche de notre Noyau */
  rainTarget(G, side) {
    const bx = CFG.BASE_X[side];
    let best = null, bd = Infinity;
    for (const o of G.units) {
      if (o.side === side || o.dead || o.hidden) continue;
      const d = Math.abs(o.x - bx);
      if (d < bd) { bd = d; best = o; }
    }
    return best ? best.x : CFG.BASE_X[1 - side];
  },

  /* Pour l'IA : la capacité sert-elle maintenant ? */
  useful(G, side, type) {
    const reach = { lame: 200, tireur: 340, garde: 120, arcaniste: 600, titan: 110 }[type];
    return this.units(G, side, type).some(u => {
      if (u.hidden) return false;
      const f = G.nearestFoe(u);
      return f && !f.t.core && f.d < reach;
    });
  },

  update(dt, G) {
    for (const S of G.sides) {
      for (const k in S.ab) S.ab[k] = Math.max(0, S.ab[k] - dt);
      for (const k in S.buff) S.buff[k] = Math.max(0, S.buff[k] - dt);
    }
    for (const r of G.rains) {
      r.t -= dt;
      if (r.t > 0 || r.n <= 0) continue;
      r.n--; r.t = 0.12;
      const x = r.x + (Math.random() - 0.5) * 240;
      G.fireFrom({ x: x - (r.side === 0 ? 90 : -90), y: -460, tx: x, side: r.side, dmg: r.dmg, aoe: 60, kind: 'orb', T: 0.6 });
    }
    G.rains = G.rains.filter(r => r.n > 0);
  },
};
