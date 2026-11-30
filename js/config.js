/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/config.js                                      |
 *  |  Description : Réglages globaux, couleurs, statistiques des      |
 *  |                unités, niveaux de campagne et mode Survie.       |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

/* ---------- Monde ---------- */
const CFG = {
  WORLD_W: 3200,              // largeur du champ de bataille
  BASE_X: [170, 3030],        // position des Noyaux : [joueur, ennemi]
  MINE_X: [[400, 500], [2800, 2700]], // gisements de cristaux de chaque camp
  CORE_R: 42,                 // demi-largeur touchable d'un Noyau
  POP_CAP: 40,                // population maximale
  QUEUE_MAX: 5,               // file d'attente max par type d'unité
  MINE_AMOUNT: 30,            // cristaux rapportés par voyage
  MINE_TIME: 2.2,             // durée d'extraction (s)
  GRAVITY: 900,               // gravité des projectiles
  VIEW_MIN_H: 320,            // hauteur de monde toujours visible
  VIEW_MIN_W: 700,            // largeur de monde visible minimum
  GROUND_PAD: 60,             // sol visible sous la ligne d'horizon
};

/* ---------- Palette ELYX (blanc + turquoise) ---------- */
const PAL = {
  sky1: '#03070d', sky2: '#0a2130', city: '#0a1c28', ground: '#050f17',
  tq: '#22e3d3', tqA: 'rgba(34,227,211,0.25)',
  red: '#ff3d6e', redA: 'rgba(255,61,110,0.25)',
  p: '#eafcff',               // corps des unités ELYX
  e: '#f2c9d3',               // corps des unités des Ombres
  steel: '#8fb3bf',
};

/* ---------- Unités ---------- */
const UNIT_ORDER = ['collecteur', 'lame', 'tireur', 'garde', 'arcaniste', 'titan'];

const UNITS = {
  collecteur: { name: 'Collecteur', role: 'Extrait les cristaux et les ramène au Noyau.', cost: 150, time: 2.5, hp: 90, dmg: 0, range: 0, speed: 72, cd: 1, pop: 1, kind: 'miner', size: 1 },
  lame:       { name: 'Lame', role: 'Combattant rapide à lame d’énergie.', cost: 125, time: 2.2, hp: 130, dmg: 13, range: 26, speed: 92, cd: 0.75, pop: 1, kind: 'melee', size: 1 },
  tireur:     { name: 'Tireur', role: 'Arc à plasma, tire de loin.', cost: 300, time: 3.2, hp: 85, dmg: 15, range: 330, speed: 76, cd: 1.5, pop: 1, kind: 'ranged', size: 1 },
  garde:      { name: 'Garde', role: 'Bouclier et lance, encaisse les coups (-35 % dégâts).', cost: 500, time: 4.5, hp: 460, dmg: 20, range: 40, speed: 56, cd: 1.25, pop: 2, kind: 'melee', size: 1.15, armor: 0.35 },
  arcaniste:  { name: 'Arcaniste', role: 'Lance des orbes qui explosent en zone.', cost: 900, time: 6, hp: 160, dmg: 38, range: 290, speed: 60, cd: 2.8, pop: 3, kind: 'mage', aoe: 75, size: 1.05 },
  titan:      { name: 'Titan', role: 'Géant qui écrase tout ce qui l’entoure.', cost: 1500, time: 9, hp: 1700, dmg: 75, range: 58, speed: 40, cd: 2.3, pop: 4, kind: 'melee', aoe: 55, size: 2.1 },
};

/* ---------- Campagne ---------- */
const BASE_UNITS = ['collecteur', 'lame'];
const LEVELS = [
  { name: 'Premier Signal', foe: 'Patrouille des Ombres', text: 'Les Ombres approchent. Envoie tes Collecteurs, recrute des Lames, puis détruis leur Monolithe.',
    units: [...BASE_UNITS], roster: ['lame'], miners: 2, attackAt: 4, income: 0, delay: 30, coreHp: [1500, 1000], start: [400, 300] },
  { name: 'Plaine de Verre', foe: 'Tireurs des Dunes', text: 'Nouvelle unité : le Tireur. Garde-le derrière tes Lames.',
    units: [...BASE_UNITS, 'tireur'], roster: ['lame', 'lame', 'tireur'], miners: 3, attackAt: 5, income: 0.5, delay: 25, coreHp: [1500, 1300], start: [450, 350] },
  { name: 'Les Remparts', foe: 'Légion de Fer', text: 'Nouvelle unité : le Garde. Il tient la ligne pendant que tes Tireurs travaillent.',
    units: [...BASE_UNITS, 'tireur', 'garde'], roster: ['lame', 'tireur', 'garde'], miners: 4, attackAt: 6, income: 1, delay: 22, coreHp: [1600, 1600], start: [500, 450] },
  { name: 'Le Concile Rouge', foe: 'Mages des Ombres', text: 'Nouvelle unité : l’Arcaniste. Ses orbes punissent les groupes serrés.',
    units: [...BASE_UNITS, 'tireur', 'garde', 'arcaniste'], roster: ['lame', 'tireur', 'garde', 'arcaniste'], miners: 5, attackAt: 7, income: 1.5, delay: 20, coreHp: [1700, 1900], start: [600, 600] },
  { name: 'Le Pas du Titan', foe: 'Colosses des Ombres', text: 'Nouvelle unité : le Titan. Lent, énorme, dévastateur.',
    units: [...UNIT_ORDER], roster: ['lame', 'tireur', 'garde', 'arcaniste', 'titan'], miners: 6, attackAt: 8, income: 2.5, delay: 18, coreHp: [1800, 2200], start: [700, 800] },
  { name: 'Cœur des Ombres', foe: 'Le Souverain des Ombres', text: 'Dernier combat. Les Ombres jettent toutes leurs forces contre toi.',
    units: [...UNIT_ORDER], roster: ['lame', 'tireur', 'tireur', 'garde', 'arcaniste', 'titan'], miners: 7, attackAt: 9, income: 4, delay: 12, coreHp: [2000, 3000], start: [800, 1200] },
];

/* ---------- Survie ---------- */
const SURVIE = {
  name: 'Survie', text: 'Les Corrompus arrivent par vagues. Tiens le plus longtemps possible.',
  units: [...UNIT_ORDER], coreHp: [2500, 0], start: [900, 0],
};
