```
<|------------------------------------------------------------------|>
 |    _____ _  __   ____  __                                        |
 |   | ____| | \ \ / /\ \/ /                                        |
 |   |  _| | |  \ V /  \  /                                         |
 |   | |___| |___| |   /  \                                         |
 |   |_____|_____|_|  /_/\_\        W A R                           |
 |------------------------------------------------------------------|
 |  Fichier     : README.md                                         |
 |  Description : Présentation du jeu ELYX WAR.                     |
 |------------------------------------------------------------------|
 |  Propriété de ELYX et de Seven. Tous droits réservés.            |
<|------------------------------------------------------------------|>
```

# ELYX WAR

Jeu de stratégie en 2D dans le navigateur : récolte des cristaux, recrute ton armée et détruis le Monolithe des Ombres avant qu'elles ne détruisent ton Noyau ELYX.

## Jouer

Ouvre `index.html` via un petit serveur local (les scripts sont des fichiers séparés) :

```bash
python -m http.server 8000
# puis http://localhost:8000
```

Ça marche aussi avec GitHub Pages (Settings → Pages → branche `main`).

## Modes

- **Campagne** : 6 niveaux, avec une difficulté au choix (Normal, Difficile, Cauchemar) et un boss final, le Souverain des Ombres. Chaque victoire rapporte jusqu'à 3 étoiles selon l'état du Noyau.
- **Survie** : des vagues de Corrompus de plus en plus fortes, avec ton record (1 étoile toutes les 5 vagues).
- **Arsenal** : dépense tes étoiles en améliorations permanentes (PV, dégâts, récolte, Noyau, tourelle, cristaux de départ).

## Défenses

- **Tourelle** devant le Noyau, améliorable jusqu'au niveau 3.
- **Repli** : l'armée rentre dans le Noyau et se soigne, des archers montent sur les remparts (plus si tu as des Tireurs) et un dôme absorbe 60 % des dégâts.
- **Rayon du Noyau** : il frappe automatiquement les ennemis trop proches.

## Unités et capacités

| Unité | Coût | Rôle | Capacité |
|---|---|---|---|
| Collecteur | 150 | Extrait les cristaux | — |
| Lame | 125 | Combattant rapide | Ruée (F) |
| Tireur | 300 | Arc à plasma, longue portée | Salve (G) |
| Garde | 500 | Bouclier et lance, -35 % de dégâts subis | Mur (H) |
| Arcaniste | 900 | Orbes explosives de zone | Pluie d'orbes (J) |
| Titan | 1500 | Géant dévastateur | Séisme (K) |

## Commandes

- **Ordres** : Repli, Défendre, Attaquer.
- **Contrôle direct** : touche un combattant pour le diriger, ses coups font +50 % de dégâts.
- **Caméra** : glisse sur le champ de bataille ou touche la mini-carte.
- **Clavier** : `1`–`6` recruter · `T` tourelle · `F` `G` `H` `J` `K` capacités · `X` défendre · `C` attaquer · `V` repli · `E` contrôler · flèches ou `A`/`D` bouger · `Espace` frapper · `Échap` pause.

## Structure

```
index.html            page, HUD et écrans
css/style.css         style ELYX
js/config.js          réglages, unités, capacités, défenses, niveaux
js/progress.js        sauvegarde, étoiles, Arsenal
js/audio.js           bruitages et musique synthwave (Web Audio)
js/render-world.js    décor, Noyaux, défenses, effets
js/render-units.js    squelettes animés et armes
js/units.js           comportement des unités et du boss
js/defense.js         tourelle, archers, dôme, rayon
js/abilities.js       capacités spéciales
js/ai.js              IA des Ombres et vagues de Survie
js/game.js            moteur de partie
js/ui.js              menus, boutique, contrôles
js/main.js            démarrage et boucle
```
