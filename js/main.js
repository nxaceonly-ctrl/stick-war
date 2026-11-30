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
    const scale = Math.min(r.height / CFG.VIEW_MIN_H, r.width / (r.width < r.height ? 420 : CFG.VIEW_MIN_W), 2);
    Object.assign(Game.view, { scale, dpr, k: scale * dpr, w: r.width / scale, groundPx: (r.height - CFG.GROUND_PAD * scale) * dpr });
    Game.clampCam();
  };

  Save.load();
  Render.init();
  UI.init();
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  let last = performance.now(), T = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; T += dt;
    if (Game.running) Game.update(dt);
    else Game.cam.x = (Math.sin(T * 0.07) * 0.5 + 0.5) * Math.max(0, CFG.WORLD_W - Game.view.w);
    Render.frame(ctx, Game.view, Game, T);
    if (Game.running) UI.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
