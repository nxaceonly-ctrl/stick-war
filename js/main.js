/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/main.js                                        |
 *  |  Description : Démarrage : taille de l'écran, échelle du monde   |
 *  |                et boucle d'animation principale.                 |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

{
  const stage = document.getElementById('stage');
  const cv = document.getElementById('world');
  const ctx = cv.getContext('2d');

  const resize = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    const minW = r.width < r.height ? 420 : CFG.VIEW_MIN_W;
    const scale = Math.min(r.height / CFG.VIEW_MIN_H, r.width / minW, 2);
    Object.assign(Game.view, { scale, dpr, k: scale * dpr, w: r.width / scale, groundPx: (r.height - CFG.GROUND_PAD * scale) * dpr });
    Game.clampCam();
  };

  Save.load();
  Render.init();
  resize();
  UI.init();
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  let last = performance.now(), T = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; T += dt;
    Game.update(dt);
    Render.frame(ctx, Game.view, Game, T);
    UI.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
