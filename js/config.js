/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/config.js                                      |
 *  |  Description : Réglages globaux, couleurs, unités, capacités,    |
 *  |                défenses, améliorations, difficultés, niveaux.    |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

/* ---------- Monde ---------- */
const CFG = {
  WORLD_W: 3200,
  BASE_X: [170, 3030],                 // Noyaux : [joueur, ennemi]
  MINE_X: [[400, 500], [2800, 2700]],  // gisements de cristaux
  TURRET_OFF: 120,                     // distance tourelle / Noyau
  CORE_R: 42,
  POP_CAP: 40,
  QUEUE_MAX: 5,
  MINE_AMOUNT: 30,
  MINE_TIME: 2.2,
  GRAVITY: 900,
  VIEW_MIN_H: 320,
  VIEW_MIN_W: 700,
  GROUND_PAD: 60,
};

/* ---------- Palette ELYX ---------- */
const PAL = {
  sky0: '#02050b', sky1: '#071627', sky2: '#0d2a3a',
  mount: '#06141d', city: '#0a1c28', near: '#040c13', ground: '#040d14',
  tq: '#22e3d3', tqA: 'rgba(34,227,211,0.25)', tqB: 'rgba(34,227,211,0.08)',
  red: '#ff3d6e', redA: 'rgba(255,61,110,0.25)', redB: 'rgba(255,61,110,0.08)',
  violet: '#8a7dff',
  p: '#eafcff', e: '#f2c9d3', steel: '#8fb3bf',
};

/* ---------- Unités ---------- */
const UNIT_ORDER = ['collecteur', 'lame', 'tireur', 'garde', 'arcaniste', 'titan'];

const UNITS = {
  collecteur: { name: 'Collecteur', role: 'Extrait les cristaux et les ramène au Noyau.', cost: 150, time: 2.5, hp: 90, dmg: 0, range: 0, speed: 72, cd: 1, pop: 1, kind: 'miner', size: 1 },
  lame:       { name: 'Lame', role: 'Combattant rapide à lame d’énergie.', cost: 125, time: 2.2, hp: 130, dmg: 13, range: 26, speed: 92, cd: 0.75, pop: 1, kind: 'melee', size: 1 },
  tireur:     { name: 'Tireur', role: 'Arc à plasma, tire de loin. Monte sur le Noyau pendant le repli.', cost: 300, time: 3.2, hp: 85, dmg: 15, range: 330, speed: 76, cd: 1.5, pop: 1, kind: 'ranged', size: 1 },
  garde:      { name: 'Garde', role: 'Bouclier et lance, encaisse les coups (-35 % dégâts).', cost: 500, time: 4.5, hp: 460, dmg: 20, range: 40, speed: 56, cd: 1.25, pop: 2, kind: 'melee', size: 1.15, armor: 0.35 },
  arcaniste:  { name: 'Arcaniste', role: 'Lance des orbes qui explosent en zone.', cost: 900, time: 6, hp: 160, dmg: 38, range: 290, speed: 60, cd: 2.8, pop: 3, kind: 'mage', aoe: 75, size: 1.05 },
  titan:      { name: 'Titan', role: 'Géant qui écrase tout ce qui l’entoure.', cost: 1500, time: 9, hp: 1700, dmg: 75, range: 58, speed: 40, cd: 2.3, pop: 4, kind: 'melee', aoe: 55, size: 2.1 },
  souverain:  { name: 'Souverain des Ombres', role: 'Boss final.', cost: 0, time: 0, hp: 7000, dmg: 110, range: 78, speed: 34, cd: 2.4, pop: 0, kind: 'melee', aoe: 90, size: 2.6, armor: 0.2, boss: true },
};

/* ---------- Capacités spéciales (une par type, recharge globale) ---------- */
const ABILITIES = {
  lame:      { name: 'Ruée', key: 'F', cd: 24, dur: 6, desc: '+60 % vitesse et +40 % dégâts pour toutes les Lames.' },
  tireur:    { name: 'Salve', key: 'G', cd: 22, desc: 'Chaque Tireur décoche 3 flèches d’affilée.' },
  garde:     { name: 'Mur', key: 'H', cd: 28, dur: 7, desc: 'Les Gardes bloquent 75 % des dégâts.' },
  arcaniste: { name: 'Pluie', key: 'J', cd: 34, desc: 'Une pluie d’orbes s’abat sur l’ennemi le plus proche.' },
  titan:     { name: 'Séisme', key: 'K', cd: 30, desc: 'Chaque Titan frappe le sol : dégâts et recul en zone.' },
};

/* ---------- Défenses du Noyau ---------- */
const DEFENSE = {
  turret: [
    { cost: 400, dmg: 18, cd: 1.1, range: 430 },
    { cost: 650, dmg: 28, cd: 0.9, range: 470 },
    { cost: 950, dmg: 40, cd: 0.7, range: 510 },
  ],
  sentry: { base: 2, max: 6, dmg: 12, cd: 1.5, range: 460 },   // archers sur le Noyau pendant le repli
  shield: { max: 500, absorb: 0.6, regen: 0.05 },                 // dôme pendant le repli
  beam:   { dmg: 22, cd: 1.8, range: 240 },                       // rayon du Noyau, dernier recours
};

/* ---------- Arsenal (améliorations achetées avec les étoiles) ---------- */
const UPGRADES = [
  { id: 'vita',    name: 'Vitalité',        desc: '+10 % de PV pour toutes tes unités.', max: 3, cost: [1, 2, 2] },
  { id: 'force',   name: 'Puissance',       desc: '+10 % de dégâts pour toutes tes unités.', max: 3, cost: [1, 2, 2] },
  { id: 'recolte', name: 'Récolte',         desc: '+20 % de cristaux par voyage.', max: 3, cost: [1, 1, 2] },
  { id: 'noyau',   name: 'Noyau renforcé',  desc: '+20 % de PV pour le Noyau et son bouclier.', max: 3, cost: [1, 2, 2] },
  { id: 'tour',    name: 'Ingénierie',      desc: 'Tourelle 25 % moins chère et +15 % de cadence.', max: 1, cost: [2] },
  { id: 'tresor',  name: 'Trésor de guerre', desc: '+150 cristaux au début de chaque partie.', max: 3, cost: [1, 1, 2] },
];

/* ---------- Difficultés ---------- */
const DIFFS = {
  normal:    { name: 'Normal',    hp: 1,    dmg: 1,    income: 1 },
  difficile: { name: 'Difficile', hp: 1.25, dmg: 1.2,  income: 1.5 },
  cauchemar: { name: 'Cauchemar', hp: 1.6,  dmg: 1.4,  income: 2.2 },
};

/* ---------- Campagne ---------- */
const BASE_UNITS = ['collecteur', 'lame'];
const LEVELS = [
  { name: 'Premier Signal', foe: 'Patrouille des Ombres', text: 'Envoie tes Collecteurs, recrute des Lames, puis détruis le Monolithe.',
    units: [...BASE_UNITS], roster: ['lame'], miners: 2, attackAt: 4, income: 0, delay: 30, turret: 0, abilities: false, coreHp: [1500, 1000], start: [400, 300] },
  { name: 'Plaine de Verre', foe: 'Tireurs des Dunes', text: 'Nouvelle unité : le Tireur. Garde-le derrière tes Lames.',
    units: [...BASE_UNITS, 'tireur'], roster: ['lame', 'lame', 'tireur'], miners: 3, attackAt: 5, income: 0.5, delay: 25, turret: 0, abilities: false, coreHp: [1500, 1300], start: [450, 350] },
  { name: 'Les Remparts', foe: 'Légion de Fer', text: 'Nouvelle unité : le Garde. Les Ombres ont aussi une tourelle.',
    units: [...BASE_UNITS, 'tireur', 'garde'], roster: ['lame', 'tireur', 'garde'], miners: 4, attackAt: 6, income: 1, delay: 22, turret: 1, abilities: true, coreHp: [1600, 1600], start: [500, 450] },
  { name: 'Le Concile Rouge', foe: 'Mages des Ombres', text: 'Nouvelle unité : l’Arcaniste. Ses orbes punissent les groupes serrés.',
    units: [...BASE_UNITS, 'tireur', 'garde', 'arcaniste'], roster: ['lame', 'tireur', 'garde', 'arcaniste'], miners: 5, attackAt: 7, income: 1.5, delay: 20, turret: 1, abilities: true, coreHp: [1700, 1900], start: [600, 600] },
  { name: 'Le Pas du Titan', foe: 'Colosses des Ombres', text: 'Nouvelle unité : le Titan. Lent, énorme, dévastateur.',
    units: [...UNIT_ORDER], roster: ['lame', 'tireur', 'garde', 'arcaniste', 'titan'], miners: 6, attackAt: 8, income: 2.5, delay: 18, turret: 2, abilities: true, coreHp: [1800, 2200], start: [700, 800] },
  { name: 'Cœur des Ombres', foe: 'Le Souverain des Ombres', text: 'Dernier combat. Le Souverain des Ombres finira par sortir en personne.',
    units: [...UNIT_ORDER], roster: ['lame', 'tireur', 'tireur', 'garde', 'arcaniste', 'titan'], miners: 7, attackAt: 9, income: 4, delay: 12, turret: 3, abilities: true, boss: true, coreHp: [2000, 3000], start: [800, 1200] },
];

/* ---------- Survie ---------- */
const SURVIE = {
  name: 'Survie', text: 'Les Corrompus arrivent par vagues. Tiens le plus longtemps possible.',
  units: [...UNIT_ORDER], coreHp: [2500, 0], start: [900, 0],
};

/* ---------- Bataille de démonstration (fond du menu) ---------- */
const DEMO = {
  name: 'Démo', units: [...UNIT_ORDER], roster: ['lame', 'lame', 'tireur', 'tireur', 'garde', 'arcaniste', 'titan'],
  miners: 5, attackAt: 10, income: 6, delay: 0, turret: 2, abilities: true, coreHp: [999999, 999999], start: [1500, 1500],
};
