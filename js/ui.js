/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/ui.js                                          |
 *  |  Description : Interface : menus, HUD, boutique d'unités,        |
 *  |                mini-carte, contrôles tactiles, clavier.          |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const UI = {
  el: {}, shopBtns: {}, acc: 0, drag: null, miniDrag: false, toastTimer: 0,

  init() {
    const ids = ['top', 'bot', 'stage', 'world', 'mini', 'crys', 'pop', 'hpP', 'hpE', 'labelE', 'lvlName', 'shop',
      'stances', 'ctrl', 'ctrlName', 'ctrlHp', 'atkLabel', 'toast', 'levelGrid', 'howUnits', 'endTitle', 'endText',
      'endStats', 'btnNext', 'bestWave'];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.buildShop();
    this.buildHow();
    this.bind();
    this.toMenu();
  },

  /* ---------- Écrans ---------- */
  show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id)); },
  setHud(on) { this.el.top.classList.toggle('hidden', !on); this.el.bot.classList.toggle('hidden', !on); },

  toMenu() {
    Game.stop(); this.setHud(false); this.hideCtrl();
    this.el.lvlName.textContent = '';
    const b = Save.data.best;
    this.el.bestWave.textContent = b ? `Record : ${b} vague${b > 1 ? 's' : ''}` : '';
    this.show('menu');
  },

  play(mode, li = 0) {
    this.show(null); this.setHud(true); this.hideCtrl();
    Game.start(mode, li);
    this.setStance('defend');
    for (const t of UNIT_ORDER) this.shopBtns[t].b.classList.toggle('hidden', !Game.L.units.includes(t));
    this.el.lvlName.textContent = mode === 'campagne' ? `Niveau ${li + 1} · ${LEVELS[li].name}` : 'Survie';
    this.el.labelE.textContent = mode === 'campagne' ? 'Monolithe' : 'Préparation';
    this.toast(Game.L.text, 4.5);
    this.acc = 1;
  },

  pause(on) {
    if (!Game.running || Game.over) return;
    Game.paused = on;
    Game.input.left = Game.input.right = Game.input.attack = false;
    this.show(on ? 'pause' : null);
  },

  showEnd(win, wave) {
    if (!Game.running) return;
    const surv = Game.mode === 'survie', last = Game.li === LEVELS.length - 1;
    const t = this.el.endTitle;
    t.textContent = surv ? 'Noyau détruit' : win ? 'Victoire' : 'Défaite';
    t.className = win ? 'win' : 'lose';
    this.el.endText.textContent = surv
      ? `Tu as tenu ${wave} vague${wave > 1 ? 's' : ''}. Record : ${Save.data.best}.`
      : win ? (last ? 'Le Cœur des Ombres est tombé. Campagne terminée, bravo Seven.' : 'Le Monolithe est tombé. Le niveau suivant est débloqué.')
        : 'Ton Noyau a été détruit. Change de stratégie et retente.';
    const m = Math.floor(Game.time / 60), s = Math.floor(Game.time % 60);
    const rows = [['Durée', `${m}:${String(s).padStart(2, '0')}`], ['Unités créées', Game.stats.made], ['Pertes', Game.stats.lost], ['Ennemis éliminés', Game.stats.kills]];
    this.el.endStats.innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    this.el.btnNext.classList.toggle('hidden', surv || !win || last);
    this.show('end');
  },

  /* ---------- Contenu généré ---------- */
  buildShop() {
    this.el.shop.innerHTML = UNIT_ORDER.map((t, i) => `
      <button class="unit" data-t="${t}" aria-label="Recruter ${UNITS[t].name}">
        <kbd>${i + 1}</kbd><b class="qn"></b>
        <canvas width="96" height="96"></canvas>
        <span class="nm">${UNITS[t].name}</span>
        <span class="cost"><i class="gem"></i>${UNITS[t].cost}</span>
        <i class="prog"></i>
      </button>`).join('');
    this.el.shop.querySelectorAll('.unit').forEach(b => {
      const t = b.dataset.t;
      this.shopBtns[t] = { b, qn: b.querySelector('.qn'), prog: b.querySelector('.prog') };
      Render.icon(b.querySelector('canvas'), t);
    });
  },

  buildLevels() {
    const d = Save.data;
    this.el.levelGrid.innerHTML = LEVELS.map((L, i) => {
      const lock = i > d.unlocked, done = d.done.includes(i);
      const prev = i ? LEVELS[i - 1].units : [];
      const fresh = L.units.filter(u => !prev.includes(u)).map(u => UNITS[u].name).join(', ');
      const info = lock ? 'Verrouillé' : done ? 'Terminé' : fresh ? `Nouveau : ${fresh}` : 'Combat final';
      return `<button class="card${lock ? ' lock' : ''}${done ? ' done' : ''}" data-act="level" data-i="${i}"${lock ? ' disabled' : ''}>
        <span class="num">Niveau ${i + 1}</span><b>${L.name}</b><span class="foe">${L.foe}</span><small>${info}</small></button>`;
    }).join('');
  },

  buildHow() {
    this.el.howUnits.innerHTML = UNIT_ORDER.map(t => {
      const u = UNITS[t];
      return `<div class="hu"><canvas width="96" height="96"></canvas><div><b>${u.name}</b> <em>${u.cost} cristaux · pop ${u.pop}</em><p>${u.role}</p></div></div>`;
    }).join('');
    this.el.howUnits.querySelectorAll('canvas').forEach((c, i) => Render.icon(c, UNIT_ORDER[i]));
  },

  /* ---------- Actions ---------- */
  buy(t) {
    if (!Game.running || Game.over || Game.paused || !Game.L.units.includes(t)) return;
    const r = Game.buy(0, t);
    if (r === 'cristaux') this.toast('Pas assez de cristaux', 1.2);
    else if (r === 'pop') this.toast('Population maximale atteinte', 1.2);
    else if (r === 'file') this.toast('File pleine pour cette unité', 1.2);
    this.acc = 1;
  },

  setStance(st) {
    if (Game.sides) Game.sides[0].stance = st;
    this.el.stances.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === st));
  },

  takeLead() {
    let best = null;
    for (const u of Game.units) if (u.side === 0 && u.fighter && !u.dead && (!best || u.x > best.x)) best = u;
    if (best) Game.control(best); else this.toast('Aucun combattant à contrôler', 1.2);
  },

  showCtrl(u) {
    this.el.ctrl.classList.remove('hidden');
    this.el.ctrlName.textContent = u.def.name;
    this.el.atkLabel.textContent = u.def.kind === 'ranged' || u.def.kind === 'mage' ? 'Tirer' : 'Frapper';
    this.el.ctrlHp.style.width = (u.hp / u.maxHp * 100) + '%';
  },
  hideCtrl() { this.el.ctrl.classList.add('hidden'); },

  toast(msg, dur = 2) {
    const t = this.el.toast;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('on'), dur * 1000);
  },

  /* ---------- Entrées ---------- */
  bind() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'levels') { this.buildLevels(); this.show('levels'); }
      else if (a === 'level') this.play('campagne', +b.dataset.i);
      else if (a === 'survie') this.play('survie');
      else if (a === 'howto') this.show('howto');
      else if (a === 'menu') this.toMenu();
      else if (a === 'pause') this.pause(true);
      else if (a === 'resume') this.pause(false);
      else if (a === 'restart') this.play(Game.mode, Game.li);
      else if (a === 'next') this.play('campagne', Math.min(LEVELS.length - 1, Game.li + 1));
      else if (a === 'release') Game.release();
      else if (a === 'lead') this.takeLead();
    });
    this.el.stances.addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) this.setStance(b.dataset.st); });
    this.el.shop.addEventListener('click', e => { const b = e.target.closest('.unit'); if (b) this.buy(b.dataset.t); });

    const hold = (id, key) => {
      const b = document.getElementById(id);
      const off = () => { Game.input[key] = false; b.classList.remove('down'); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); Game.input[key] = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (_) { /* rien */ } });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off));
      b.addEventListener('contextmenu', e => e.preventDefault());
    };
    hold('mvL', 'left'); hold('mvR', 'right'); hold('atk', 'attack');

    const cv = this.el.world;
    cv.addEventListener('pointerdown', e => {
      this.drag = { x: e.clientX, cam: Game.cam.x, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
    });
    cv.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d || !Game.running) return;
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 8) d.moved = true;
      if (d.moved && !Game.controlled) { Game.cam.x = d.cam - dx / Game.view.scale; Game.clampCam(); }
    });
    cv.addEventListener('pointerup', e => { const d = this.drag; this.drag = null; if (d && !d.moved && Game.running && !Game.over) this.tapWorld(e); });
    cv.addEventListener('pointercancel', () => { this.drag = null; });

    const mini = this.el.mini;
    const jump = e => { const r = mini.getBoundingClientRect(); Game.cam.x = (e.clientX - r.left) / r.width * CFG.WORLD_W - Game.view.w / 2; Game.clampCam(); };
    mini.addEventListener('pointerdown', e => { Game.release(); jump(e); this.miniDrag = true; try { mini.setPointerCapture(e.pointerId); } catch (_) { /* rien */ } });
    mini.addEventListener('pointermove', e => { if (this.miniDrag) jump(e); });
    mini.addEventListener('pointerup', () => { this.miniDrag = false; });

    window.addEventListener('keydown', e => this.key(e, true));
    window.addEventListener('keyup', e => this.key(e, false));
  },

  key(e, down) {
    if (!Game.running || Game.over) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (!down) return; if (Game.controlled) Game.release(); else this.pause(!Game.paused); return; }
    if (Game.paused) return;
    if (['arrowleft', 'a', 'q'].includes(k)) Game.input.left = down;
    else if (['arrowright', 'd'].includes(k)) Game.input.right = down;
    else if (k === ' ') { Game.input.attack = down; e.preventDefault(); }
    else if (!down || e.repeat) return;
    else if (k >= '1' && k <= '6') this.buy(UNIT_ORDER[+k - 1]);
    else if (k === 'x') this.setStance('defend');
    else if (k === 'c') this.setStance('attack');
    else if (k === 'v') this.setStance('retreat');
    else if (k === 'e') { if (Game.controlled) Game.release(); else this.takeLead(); }
  },

  tapWorld(e) {
    const r = this.el.world.getBoundingClientRect(), V = Game.view;
    const wx = Game.cam.x + (e.clientX - r.left) / V.scale;
    const wy = ((e.clientY - r.top) * V.dpr - V.groundPx) / V.k;
    let best = null, bd = Infinity;
    for (const u of Game.units) {
      if (u.side !== 0 || u.dead || u.hidden || !u.fighter) continue;
      const s = u.def.size, d = Math.abs(u.x - wx);
      if (d < 22 * s + 6 && d < bd && wy > -70 * s - 14 && wy < 24) { bd = d; best = u; }
    }
    if (best && best !== Game.controlled) Game.control(best);
  },

  /* ---------- HUD (appelé à chaque image) ---------- */
  tick(dt) {
    this.drawMini();
    this.acc += dt;
    if (this.acc < 0.1) return;
    this.acc = 0;
    const S = Game.sides[0], E = Game.sides[1];
    this.el.crys.textContent = Math.floor(S.crystals);
    this.el.pop.textContent = `${Game.popOf(0)}/${CFG.POP_CAP}`;
    this.el.hpP.style.width = (S.core.hp / S.core.max * 100) + '%';
    if (E.core) this.el.hpE.style.width = (E.core.hp / E.core.max * 100) + '%';
    else {
      const left = Game.units.filter(u => u.side === 1 && !u.dead).length + Waves.pending.length;
      this.el.hpE.style.width = Waves.active ? Math.min(100, left * 6) + '%' : '0%';
      this.el.labelE.textContent = Waves.n ? `Vague ${Waves.n} · ${left} restants` : 'Préparation';
    }
    for (const t of UNIT_ORDER) {
      const o = this.shopBtns[t], q = S.queue[t];
      o.b.classList.toggle('off', S.crystals < UNITS[t].cost);
      o.qn.textContent = q && q.n ? q.n : '';
      o.prog.style.width = q && q.n ? (q.t / UNITS[t].time * 100) + '%' : '0';
    }
    const c = Game.controlled;
    if (c) this.el.ctrlHp.style.width = (c.hp / c.maxHp * 100) + '%';
  },

  drawMini() {
    const cv = this.el.mini, dpr = Game.view.dpr;
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d'), sx = w / CFG.WORLD_W;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(34,227,211,0.07)'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PAL.tq; ctx.fillRect(CFG.BASE_X[0] * sx - 3 * dpr, 2 * dpr, 6 * dpr, h - 4 * dpr);
    if (Game.sides[1].core) { ctx.fillStyle = PAL.red; ctx.fillRect(CFG.BASE_X[1] * sx - 3 * dpr, 2 * dpr, 6 * dpr, h - 4 * dpr); }
    for (const u of Game.units) {
      if (u.dead || u.hidden) continue;
      ctx.fillStyle = u.side === 0 ? PAL.tq : PAL.red;
      ctx.fillRect(u.x * sx - dpr, h * 0.3, 2 * dpr * u.def.size, h * 0.4);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = dpr;
    ctx.strokeRect(Math.max(0, Game.cam.x) * sx, dpr / 2, Math.min(CFG.WORLD_W, Game.view.w) * sx, h - dpr);
  },
};
