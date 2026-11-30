/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/ui.js                                          |
 *  |  Description : Interface : menus, Campagne, Arsenal, HUD,        |
 *  |                boutique, tourelle, capacités, bannières,         |
 *  |                mini-carte, contrôles tactiles et clavier.        |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const UI = {
  el: {}, shopBtns: {}, abBtns: {}, acc: 0, drag: null, miniDrag: false, toastTimer: 0, back: 'menu',
  ABKEYS: { f: 'lame', g: 'tireur', h: 'garde', j: 'arcaniste', k: 'titan' },

  init() {
    const ids = ['top', 'bot', 'stage', 'world', 'mini', 'crys', 'pop', 'hpP', 'shP', 'hpE', 'labelE', 'shop', 'stances',
      'towerCost', 'abilities', 'ctrl', 'ctrlName', 'ctrlHp', 'atkLabel', 'toast', 'banner', 'bannerTitle', 'bannerSub',
      'levelGrid', 'diff', 'upGrid', 'freeStars', 'starHint', 'howUnits', 'howAbilities', 'endTitle', 'endStars', 'endText',
      'endStats', 'btnNext', 'btnArsenal', 'bestWave', 'menuStars', 'pauseInfo'];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.buildShop(); this.buildAbilities(); this.buildHow();
    this.bind();
    this.refreshToggles();
    this.toMenu();
  },

  /* ---------- Écrans ---------- */
  show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id)); },
  setHud(on) { this.el.top.classList.toggle('hidden', !on); this.el.bot.classList.toggle('hidden', !on); this.el.abilities.classList.toggle('hidden', !on); },

  toMenu() {
    Game.start('demo');
    this.setHud(false); this.hideCtrl();
    const b = Save.data.best;
    this.el.bestWave.textContent = b ? `Record : ${b} vague${b > 1 ? 's' : ''}` : '';
    const f = Progress.free();
    this.el.menuStars.textContent = f > 0 ? `${f} étoile${f > 1 ? 's' : ''} à dépenser` : '';
    this.show('menu');
    Sound.music('menu');
  },

  openLevels() { this.buildLevels(); this.show('levels'); },
  openArsenal(from) { this.back = from; this.buildArsenal(); this.show('arsenal'); },

  play(mode, li = 0) {
    this.show(null); this.setHud(true); this.hideCtrl();
    Game.start(mode, li);
    this.setStance('defend');
    for (const t of UNIT_ORDER) this.shopBtns[t].b.classList.toggle('hidden', !Game.L.units.includes(t));
    this.el.labelE.textContent = mode === 'campagne' ? 'Monolithe' : 'Préparation';
    if (mode === 'campagne') this.banner(`Niveau ${li + 1} · ${LEVELS[li].name}`, LEVELS[li].text);
    else this.banner('Survie', SURVIE.text);
    this.acc = 1;
    Sound.music('battle');
  },

  pause(on) {
    if (!Game.running || Game.over || Game.mode === 'demo') return;
    Game.paused = on;
    Game.input.left = Game.input.right = Game.input.attack = false;
    this.el.pauseInfo.textContent = Game.mode === 'campagne' ? `Niveau ${Game.li + 1} · ${Game.L.name} · ${Game.diff.name}` : `Survie · ${Game.diff.name}`;
    this.show(on ? 'pause' : null);
  },

  showEnd() {
    const r = Game.result;
    if (!Game.running || !r || Game.mode === 'demo') return;
    const surv = Game.mode === 'survie', last = Game.li === LEVELS.length - 1;
    const t = this.el.endTitle;
    t.textContent = surv ? 'Noyau détruit' : r.win ? 'Victoire' : 'Défaite';
    t.className = r.win ? 'win' : 'lose';
    const stars = this.el.endStars.querySelectorAll('svg');
    this.el.endStars.classList.toggle('hidden', surv || !r.win);
    stars.forEach((s, i) => { s.classList.remove('on'); if (i < r.stars) setTimeout(() => { s.classList.add('on'); Sound.play('coin'); }, 400 + i * 350); });
    const gain = r.gained ? ` +${r.gained} étoile${r.gained > 1 ? 's' : ''} pour l’Arsenal.` : '';
    this.el.endText.textContent = surv
      ? `Tu as tenu ${r.wave} vague${r.wave > 1 ? 's' : ''}. Record : ${Save.data.best}.${gain}`
      : r.win ? (last ? 'Le Cœur des Ombres est tombé. Campagne terminée, bravo Seven.' : 'Le Monolithe est tombé. Le niveau suivant est débloqué.') + gain
        : 'Ton Noyau a été détruit. Passe par l’Arsenal, change de stratégie et retente.';
    const m = Math.floor(Game.time / 60), s = Math.floor(Game.time % 60);
    const rows = [['Durée', `${m}:${String(s).padStart(2, '0')}`], ['Unités créées', Game.stats.made], ['Pertes', Game.stats.lost], ['Ennemis éliminés', Game.stats.kills]];
    this.el.endStats.innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    this.el.btnNext.classList.toggle('hidden', surv || !r.win || last);
    this.show('end');
    Sound.music('menu');
  },

  /* ---------- Contenu généré ---------- */
  buildShop() {
    this.el.shop.insertAdjacentHTML('afterbegin', UNIT_ORDER.map((t, i) => `
      <button class="unit" data-t="${t}" aria-label="Recruter ${UNITS[t].name}">
        <kbd>${i + 1}</kbd><b class="qn"></b>
        <canvas width="96" height="96"></canvas>
        <span class="nm">${UNITS[t].name}</span>
        <span class="cost"><i class="gem"></i>${UNITS[t].cost}</span>
        <i class="prog"></i>
      </button>`).join(''));
    this.el.shop.querySelectorAll('.unit[data-t]').forEach(b => {
      const t = b.dataset.t;
      this.shopBtns[t] = { b, qn: b.querySelector('.qn'), prog: b.querySelector('.prog') };
      Render.icon(b.querySelector('canvas'), t);
    });
  },

  buildAbilities() {
    this.el.abilities.innerHTML = Object.entries(ABILITIES).map(([t, a]) => `
      <button class="ab hidden" data-ab="${t}" aria-label="${a.name} (${UNITS[t].name})">
        <canvas width="64" height="64"></canvas><b>${a.name}</b><kbd>${a.key}</kbd><i class="cdw"></i>
      </button>`).join('');
    this.el.abilities.querySelectorAll('.ab').forEach(b => {
      const t = b.dataset.ab;
      this.abBtns[t] = b;
      const cv = b.querySelector('canvas'), ctx = cv.getContext('2d'), s = UNITS[t].size, k = 50 / (62 * s);
      ctx.setTransform(k, 0, 0, k, 28, 58);
      Render.unit(ctx, { def: UNITS[t], type: t, side: 0, face: 1, x: 0, lane: 0, moving: false, anim: 0, atkAnim: 0.5, flash: 0, cd: 0, dead: false, spawnT: 0, salvo: 0 }, 0);
    });
  },

  buildLevels() {
    const d = Save.data;
    this.el.diff.innerHTML = '<span>Difficulté</span>' + Object.entries(DIFFS).map(([k, v]) =>
      `<button data-act="diff" data-d="${k}" class="${d.diff === k ? 'on' : ''}">${v.name}</button>`).join('');
    this.el.levelGrid.innerHTML = LEVELS.map((L, i) => {
      const lock = i > d.unlocked, st = d.stars[i] || 0;
      const prev = i ? LEVELS[i - 1].units : [];
      const fresh = L.units.filter(u => !prev.includes(u)).map(u => UNITS[u].name).join(', ');
      const info = lock ? 'Verrouillé' : fresh ? `Nouveau : ${fresh}` : L.boss ? 'Boss final' : 'Toutes les unités';
      const starsHtml = [0, 1, 2].map(j => `<svg class="${j < st ? 'on' : ''}"><use href="#star"/></svg>`).join('');
      return `<button class="card${lock ? ' lock' : ''}" data-act="level" data-i="${i}"${lock ? ' disabled' : ''}>
        <span class="num">Niveau ${i + 1}</span><b>${L.name}</b><span class="foe">${L.foe}</span>
        <span class="cstars">${starsHtml}</span><small>${info}</small></button>`;
    }).join('');
  },

  buildArsenal() {
    this.el.freeStars.textContent = Progress.free();
    this.el.starHint.textContent = `(${Progress.starsTotal()} gagnées : 3 max par niveau, 1 toutes les 5 vagues de Survie)`;
    this.el.upGrid.innerHTML = UPGRADES.map(u => {
      const l = Progress.level(u.id), max = l >= u.max, cost = max ? 0 : u.cost[l];
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
      return `<div class="upg${max ? ' max' : ''}"><b>${u.name}</b><p>${u.desc}</p><div class="pips">${pips}</div>
        <button data-act="upgrade" data-u="${u.id}"${max || Progress.free() < cost ? ' disabled' : ''}>${max ? 'Niveau max' : `Améliorer · ${cost} <svg class="st"><use href="#star"/></svg>`}</button></div>`;
    }).join('');
  },

  buildHow() {
    this.el.howUnits.innerHTML = UNIT_ORDER.map(t => {
      const u = UNITS[t];
      return `<div class="hu"><canvas width="96" height="96"></canvas><div><b>${u.name}</b> <em>${u.cost} cristaux · pop ${u.pop}</em><p>${u.role}</p></div></div>`;
    }).join('');
    this.el.howUnits.querySelectorAll('canvas').forEach((c, i) => Render.icon(c, UNIT_ORDER[i]));
    this.el.howAbilities.innerHTML = Object.entries(ABILITIES).map(([t, a]) =>
      `<div class="hu"><div><b>${a.name}</b> <em>${UNITS[t].name} · touche ${a.key} · recharge ${a.cd} s</em><p>${a.desc}</p></div></div>`).join('');
  },

  refreshToggles() {
    document.querySelectorAll('[data-act=sfx]').forEach(b => { b.textContent = `Son : ${Save.data.sfx ? 'oui' : 'non'}`; b.classList.toggle('on', Save.data.sfx); });
    document.querySelectorAll('[data-act=music]').forEach(b => { b.textContent = `Musique : ${Save.data.music ? 'oui' : 'non'}`; b.classList.toggle('on', Save.data.music); });
  },

  /* ---------- Messages ---------- */
  toast(msg, dur = 2) {
    const t = this.el.toast;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('on'), dur * 1000);
  },

  banner(title, sub) {
    const b = this.el.banner;
    this.el.bannerTitle.textContent = title; this.el.bannerSub.textContent = sub || '';
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  },

  abilityFired(type) {
    const b = this.abBtns[type];
    if (!b) return;
    b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire');
  },

  /* ---------- Actions ---------- */
  buy(t) {
    if (!this.live() || !Game.L.units.includes(t)) return;
    const r = Game.buy(0, t);
    if (r === true) Sound.play('buy');
    else if (r === 'cristaux') this.toast('Pas assez de cristaux', 1.2);
    else if (r === 'pop') this.toast('Population maximale atteinte', 1.2);
    else if (r === 'file') this.toast('File pleine pour cette unité', 1.2);
    this.acc = 1;
  },

  tower() {
    if (!this.live()) return;
    const r = Defense.build(Game, 0);
    if (r === 'cristaux') this.toast('Pas assez de cristaux pour la tourelle', 1.4);
    else if (r === 'max') this.toast('Tourelle déjà au niveau maximum', 1.4);
    else this.toast(`Tourelle niveau ${Game.sides[0].def.turret}`, 1.4);
    this.acc = 1;
  },

  cast(type) {
    if (!this.live()) return;
    if (!Abilities.cast(Game, 0, type)) {
      const left = Math.ceil(Game.sides[0].ab[type] || 0);
      this.toast(left ? `${ABILITIES[type].name} : encore ${left} s` : `Aucun ${UNITS[type].name} sur le terrain`, 1.2);
    }
  },

  live() { return Game.running && !Game.over && !Game.paused && Game.mode !== 'demo'; },

  setStance(st) {
    if (Game.sides && Game.mode !== 'demo') Game.sides[0].stance = st;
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

  /* ---------- Entrées ---------- */
  bind() {
    const unlock = () => Sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (b.closest('.screen')) Sound.play('click');
      if (a === 'levels') this.openLevels();
      else if (a === 'level') this.play('campagne', +b.dataset.i);
      else if (a === 'survie') this.play('survie');
      else if (a === 'howto') this.show('howto');
      else if (a === 'arsenal') this.openArsenal(b.closest('#levels') ? 'levels' : b.closest('#end') ? 'end' : 'menu');
      else if (a === 'back') { if (this.back === 'levels') this.openLevels(); else if (this.back === 'end') this.show('end'); else this.toMenu(); }
      else if (a === 'upgrade') { if (Progress.buy(b.dataset.u)) Sound.play('build'); this.buildArsenal(); }
      else if (a === 'refund') { Progress.refund(); this.buildArsenal(); }
      else if (a === 'diff') { Save.data.diff = b.dataset.d; Save.write(); this.buildLevels(); }
      else if (a === 'menu') this.toMenu();
      else if (a === 'pause') this.pause(true);
      else if (a === 'resume') this.pause(false);
      else if (a === 'restart') this.play(Game.mode === 'survie' ? 'survie' : 'campagne', Game.li);
      else if (a === 'next') this.play('campagne', Math.min(LEVELS.length - 1, Game.li + 1));
      else if (a === 'release') Game.release();
      else if (a === 'lead') this.takeLead();
      else if (a === 'tower') this.tower();
      else if (a === 'sfx') { Sound.setSfx(!Save.data.sfx); this.refreshToggles(); }
      else if (a === 'music') { Sound.setMusic(!Save.data.music); this.refreshToggles(); }
    });
    this.el.stances.addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) this.setStance(b.dataset.st); });
    this.el.shop.addEventListener('click', e => { const b = e.target.closest('.unit[data-t]'); if (b) this.buy(b.dataset.t); });
    this.el.abilities.addEventListener('click', e => { const b = e.target.closest('.ab'); if (b) this.cast(b.dataset.ab); });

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
      if (!d || !this.live()) return;
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 8) d.moved = true;
      if (d.moved && !Game.controlled) { Game.cam.x = d.cam - dx / Game.view.scale; Game.clampCam(); }
    });
    cv.addEventListener('pointerup', e => { const d = this.drag; this.drag = null; if (d && !d.moved && this.live()) this.tapWorld(e); });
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
    if (!Game.running || Game.over || Game.mode === 'demo') return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (!down) return; if (Game.controlled) Game.release(); else this.pause(!Game.paused); return; }
    if (Game.paused) return;
    if (['arrowleft', 'a', 'q'].includes(k)) Game.input.left = down;
    else if (['arrowright', 'd'].includes(k)) Game.input.right = down;
    else if (k === ' ') { Game.input.attack = down; e.preventDefault(); }
    else if (!down || e.repeat) return;
    else if (k >= '1' && k <= '6') this.buy(UNIT_ORDER[+k - 1]);
    else if (this.ABKEYS[k]) this.cast(this.ABKEYS[k]);
    else if (k === 't') this.tower();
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

  /* ---------- HUD ---------- */
  tick(dt) {
    if (Game.mode === 'demo') return;
    this.drawMini();
    this.acc += dt;
    if (this.acc < 0.1) return;
    this.acc = 0;
    const S = Game.sides[0], E = Game.sides[1];
    this.el.crys.textContent = Math.floor(S.crystals);
    this.el.pop.textContent = `${Game.popOf(0)}/${CFG.POP_CAP}`;
    this.el.hpP.style.width = (S.core.hp / S.core.max * 100) + '%';
    this.el.shP.style.width = S.stance === 'retreat' ? (S.def.shield / S.def.shieldMax * 100) + '%' : '0';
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
    const tc = Defense.turretCost(Game, 0);
    this.el.towerCost.innerHTML = tc === null ? 'Niveau max' : `<i class="gem"></i>${tc} · Nv ${S.def.turret + 1}`;
    document.getElementById('towerBtn').classList.toggle('off', tc === null || S.crystals < tc);
    for (const t in this.abBtns) {
      const b = this.abBtns[t], has = Game.L.units.includes(t) && Abilities.units(Game, 0, t).length > 0;
      b.classList.toggle('hidden', !Game.L.units.includes(t));
      const cd = S.ab[t] || 0;
      b.classList.toggle('ready', has && cd <= 0);
      b.classList.toggle('none', !has);
      b.style.setProperty('--p', (cd / ABILITIES[t].cd * 100).toFixed(1) + '%');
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
      ctx.fillRect(u.x * sx - dpr, h * (u.def.boss ? 0.1 : 0.3), 2 * dpr * Math.min(3, u.def.size), h * (u.def.boss ? 0.8 : 0.4));
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = dpr;
    ctx.strokeRect(Math.max(0, Game.cam.x) * sx, dpr / 2, Math.min(CFG.WORLD_W, Game.view.w) * sx, h - dpr);
  },
};
