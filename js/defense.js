/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/defense.js                                     |
 *  |  Description : Défenses du Noyau : tourelle améliorable,         |
 *  |                archers sentinelles et dôme pendant le repli,     |
 *  |                rayon de dernier recours.                         |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Defense = {
  make(side, coreMul) {
    const sh = DEFENSE.shield.max * coreMul;
    return { turret: 0, tcd: 0, aim: side === 0 ? 0 : Math.PI, rec: 0, scd: 0, shot: -1, shotT: 0,
      shield: sh, shieldMax: sh, sflash: 0, deploy: 0, sentries: 0, beam: null, bcd: 1 };
  },

  turretX(side) { return CFG.BASE_X[side] + (side === 0 ? 1 : -1) * CFG.TURRET_OFF; },
  sentryPos(side, i) { return { x: CFG.BASE_X[side] + (i % 2 ? 1 : -1) * (24 + Math.floor(i / 2) * 15), y: side === 0 ? -116 : -128 }; },

  turretCost(G, side) {
    const S = G.sides[side], lv = S.def.turret;
    if (lv >= DEFENSE.turret.length) return null;
    return Math.round(DEFENSE.turret[lv].cost * (S.mods.tower ? 0.75 : 1));
  },

  build(G, side) {
    const S = G.sides[side], c = this.turretCost(G, side);
    if (c === null) return 'max';
    if (S.crystals < c) return 'cristaux';
    S.crystals -= c; S.def.turret++;
    const x = this.turretX(side);
    G.sparks(x, -40, side ? PAL.red : PAL.tq, 30, 220);
    G.ring(x, 0, 60, side);
    Sound.play('build', x);
    return true;
  },

  foeNear(G, side, x, range) {
    let best = null, bd = range;
    for (const o of G.units) {
      if (o.side === side || o.dead || o.hidden) continue;
      const d = Math.abs(o.x - x);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  },

  update(dt, G) {
    for (let s = 0; s < 2; s++) {
      const S = G.sides[s], D = S.def;
      if (!S.core || S.core.hp <= 0) continue;
      const retreat = S.stance === 'retreat', col = s ? PAL.red : PAL.tq;
      D.deploy = Math.max(0, Math.min(1, D.deploy + (retreat ? 2.5 : -2.5) * dt));
      D.sflash -= dt; D.shotT -= dt; D.rec = Math.max(0, D.rec - dt * 4);
      if (!retreat) D.shield = Math.min(D.shieldMax, D.shield + D.shieldMax * DEFENSE.shield.regen * dt);

      /* Tourelle */
      if (D.turret > 0) {
        const T = DEFENSE.turret[D.turret - 1], tx = this.turretX(s);
        const tgt = this.foeNear(G, s, tx, T.range);
        if (tgt) {
          const want = Math.atan2(tgt.lane - 26 * tgt.def.size + 58, tgt.x - tx);
          D.aim += (want - D.aim) * Math.min(1, dt * 8);
        }
        D.tcd -= dt;
        if (tgt && D.tcd <= 0) {
          D.tcd = T.cd * (S.mods.tower ? 0.85 : 1); D.rec = 1;
          G.fireFrom({ x: tx + Math.cos(D.aim) * 22, y: -58 + Math.sin(D.aim) * 22, tx: tgt.x, side: s, dmg: T.dmg * S.mods.dmg, kind: 'bolt', tgt, speed: 1100 });
          G.sparks(tx + Math.cos(D.aim) * 24, -58 + Math.sin(D.aim) * 24, col, 4, 90);
          Sound.play('turret', tx);
        }
      }

      /* Archers sentinelles pendant le repli */
      let inside = 0;
      if (retreat) for (const u of G.units) if (u.side === s && u.hidden && u.type === 'tireur' && !u.dead) inside++;
      D.sentries = retreat ? Math.min(DEFENSE.sentry.max, DEFENSE.sentry.base + inside) : 0;
      if (D.deploy > 0.9 && D.sentries > 0) {
        D.scd -= dt;
        const tgt = this.foeNear(G, s, CFG.BASE_X[s], DEFENSE.sentry.range);
        if (tgt && D.scd <= 0) {
          D.scd = DEFENSE.sentry.cd / D.sentries;
          const i = Math.floor(Math.random() * D.sentries), p = this.sentryPos(s, i, D.sentries);
          G.fireFrom({ x: p.x, y: p.y - 36, tx: tgt.x, side: s, dmg: DEFENSE.sentry.dmg * S.mods.dmg, kind: 'arrow', tgt });
          D.shot = i; D.shotT = 0.35;
          Sound.play('arrow', p.x);
        }
      }

      /* Rayon du Noyau */
      if (D.beam) { D.beam.t -= dt; if (D.beam.t <= 0) D.beam = null; }
      D.bcd -= dt;
      if (D.bcd <= 0) {
        const tgt = this.foeNear(G, s, CFG.BASE_X[s], DEFENSE.beam.range);
        if (tgt) {
          D.bcd = DEFENSE.beam.cd;
          D.beam = { x: tgt.x, y: tgt.lane - 30 * tgt.def.size, t: 0.25 };
          G.hitUnit(tgt, DEFENSE.beam.dmg, tgt.x > CFG.BASE_X[s] ? 70 : -70);
          Sound.play('beam', CFG.BASE_X[s]);
        } else D.bcd = 0.3;
      }
    }
  },

  /* Le dôme absorbe une partie des dégâts pendant le repli */
  absorb(G, side, amt) {
    const S = G.sides[side], D = S.def;
    if (S.stance !== 'retreat' || D.shield <= 0 || D.deploy < 0.5) return amt;
    const a = Math.min(D.shield, amt * DEFENSE.shield.absorb);
    D.shield -= a; D.sflash = 0.25;
    Sound.play('shield', CFG.BASE_X[side]);
    return amt - a;
  },
};
