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

- **Campagne** : 6 niveaux, une nouvelle unité débloquée au fil des niveaux. La progression est sauvegardée dans le navigateur.
- **Survie** : des vagues de Corrompus de plus en plus fortes, avec ton record.

## Unités

| Unité | Coût | Rôle |
|---|---|---|
| Collecteur | 150 | Extrait les cristaux |
| Lame | 125 | Combattant rapide |
| Tireur | 300 | Arc à plasma, longue portée |
| Garde | 500 | Bouclier et lance, -35 % de dégâts subis |
| Arcaniste | 900 | Orbes explosives de zone |
| Titan | 1500 | Géant dévastateur |

## Commandes

- **Ordres** : Repli (l'armée rentre dans le Noyau et se soigne), Défendre, Attaquer.
- **Contrôle direct** : touche un combattant pour le diriger, ses coups font +50 % de dégâts.
- **Caméra** : glisse sur le champ de bataille ou touche la mini-carte.
- **Clavier** : `1`–`6` recruter · `X` défendre · `C` attaquer · `V` repli · `E` contrôler · flèches ou `A`/`D` bouger · `Espace` frapper · `Échap` pause.

## Structure

```
index.html        page, HUD et écrans
css/style.css     style ELYX
js/config.js      réglages, unités, niveaux
js/render.js      dessin du monde et des unités
js/units.js       comportement des unités
js/ai.js          IA des Ombres et vagues de Survie
js/game.js        moteur de partie et sauvegarde
js/ui.js          menus, boutique, contrôles
js/main.js        démarrage et boucle
```
