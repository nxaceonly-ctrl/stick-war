/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/progress.js                                    |
 *  |  Description : Sauvegarde locale, étoiles gagnées, Arsenal       |
 *  |                (améliorations) et réglages (difficulté, son).    |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Save = {
  data: { unlocked: 0, stars: {}, best: 0, up: {}, diff: 'normal', sfx: true, music: true },

  load() {
    try {
      const d = JSON.parse(localStorage.getItem('elyx-war'));
      if (!d) return;
      Object.assign(this.data, d);
      if (Array.isArray(d.done)) for (const i of d.done) if (!this.data.stars[i]) this.data.stars[i] = 1; // ancienne sauvegarde
      if (!DIFFS[this.data.diff]) this.data.diff = 'normal';
    } catch (e) { /* stockage indisponible */ }
  },

  write() { try { localStorage.setItem('elyx-war', JSON.stringify(this.data)); } catch (e) { /* stockage indisponible */ } },
};

const Progress = {
  /* 3 étoiles max par niveau + 1 étoile toutes les 5 vagues de Survie (6 max) */
  starsTotal() {
    let n = 0;
    for (const k in Save.data.stars) n += Save.data.stars[k];
    return n + Math.min(6, Math.floor(Save.data.best / 5));
  },

  spent() {
    let n = 0;
    for (const u of UPGRADES) for (let i = 0; i < this.level(u.id); i++) n += u.cost[i];
    return n;
  },

  free() { return this.starsTotal() - this.spent(); },
  level(id) { return Save.data.up[id] || 0; },

  buy(id) {
    const u = UPGRADES.find(x => x.id === id), l = this.level(id);
    if (!u || l >= u.max || this.free() < u.cost[l]) return false;
    Save.data.up[id] = l + 1; Save.write();
    return true;
  },

  refund() { Save.data.up = {}; Save.write(); },

  /* Étoiles d'une victoire selon l'état du Noyau */
  starsFor(ratio) { return 1 + (ratio >= 0.5 ? 1 : 0) + (ratio >= 0.8 ? 1 : 0); },

  mods(neutral = false) {
    const l = id => neutral ? 0 : this.level(id);
    return { hp: 1 + 0.1 * l('vita'), dmg: 1 + 0.1 * l('force'), mine: 1 + 0.2 * l('recolte'), core: 1 + 0.2 * l('noyau'), tower: l('tour'), bonus: 150 * l('tresor') };
  },
};
