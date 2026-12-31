// Belegung für Pelagos
const playing = () => Boolean(document.querySelector('.hud-panel')) && !document.querySelector('.menu:not([hidden])');
const CONFIG = {
  active: playing,
  autoLock: playing,
  buttons: [
    { label: 'Angriff', code: 'KeyF', big: true },
    { label: 'Block', code: 'KeyQ' },
    { label: 'Sprung', code: 'Space' },
    { label: 'E Aktion', code: 'KeyE' },
    { label: 'Schwer', code: 'KeyG' },
    { label: 'Ducken', code: 'KeyC' },
  ],
  top: [
    { label: 'Waffe', code: 'KeyR' },
    { label: '🗺', code: 'KeyM' },
    { label: '☰', code: 'Escape' },
  ],
  css: `.keyhelp, .menu-hint { display: none !important; }
  .menu-panel { max-height: 92vh; overflow: auto; }
  @media (orientation: portrait) {
    .hud-panel { bottom: auto !important; left: 8px !important; top: 44px; width: 170px !important; padding: 8px !important; }
    #tc .top { top: calc(48px + env(safe-area-inset-top)); max-width: 46vw; }
  }
  @media (orientation: landscape) and (max-height: 500px) {
    .hud-panel { bottom: auto !important; top: 8px; width: 180px !important; }
  }`,
};

// Handy-Steuerung: Stick links, Umsehen rechts, Knöpfe. Sie erzeugt dieselben Tasten- und
// Mausereignisse wie Tastatur und Maus, das Spiel selbst bleibt unverändert. Aktiv nur auf
// Touch-Geräten (zum Testen: ?touch=1).
(function (cfg) {
  'use strict';
  const forced = /[?&]touch=1\b/.test(location.search);
  const isTouch = forced || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
  if (!isTouch) return;

  // Handys kennen keine Maus-Sperre; das Spiel bekommt eine nachgebildete.
  let locked = null;
  const notify = () => queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange')));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => locked });
  // Wie im Browser greift die Sperre erst nach dem laufenden Ereignis.
  Element.prototype.requestPointerLock = function () {
    return Promise.resolve(this).then((element) => {
      if (locked === element) return;
      locked = element;
      notify();
    });
  };
  Document.prototype.exitPointerLock = function () {
    if (!locked) return;
    locked = null;
    releaseAll();
    notify();
  };

  const target = () => locked || document.querySelector('canvas') || document.body;
  const held = new Map();

  function key(code, down) {
    if (down === held.has(code)) return;
    if (down) held.set(code, true);
    else held.delete(code);
    const k = code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code === 'Space' ? ' ' : code;
    (document.activeElement || document.body).dispatchEvent(
      new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: k, bubbles: true, cancelable: true }),
    );
  }

  const tap = (code) => {
    key(code, true);
    setTimeout(() => key(code, false), 90);
  };

  let buttons = 0;
  function mouse(button, down) {
    const bit = button === 2 ? 2 : 1;
    if (down === Boolean(buttons & bit)) return;
    buttons = down ? buttons | bit : buttons & ~bit;
    const init = { button, buttons, bubbles: true, cancelable: true, clientX: innerWidth / 2, clientY: innerHeight / 2 };
    const el = target();
    el.dispatchEvent(new PointerEvent(down ? 'pointerdown' : 'pointerup', init));
    el.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', init));
  }

  function look(dx, dy) {
    const init = { movementX: dx, movementY: dy, buttons, button: -1, bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2 };
    const el = target();
    el.dispatchEvent(new PointerEvent('pointermove', init));
    el.dispatchEvent(new MouseEvent('mousemove', init));
  }

  const style = document.createElement('style');
  style.textContent = `
    html, body { overscroll-behavior: none; -webkit-text-size-adjust: 100%; }
    canvas { touch-action: none; }
    body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    input, textarea { -webkit-user-select: text; user-select: text; }
    #tc { position: fixed; inset: 0; z-index: 4; pointer-events: none; display: none; font: 600 13px system-ui, sans-serif; color: #fff; }
    #tc.on { display: block; }
    #tc .b { position: absolute; pointer-events: auto; touch-action: none; display: flex; align-items: center; justify-content: center;
      text-align: center; line-height: 1.1; border-radius: 50%; background: rgba(10, 16, 28, .5); border: 1.5px solid rgba(255,255,255,.45);
      color: inherit; font: inherit; padding: 0; text-shadow: 0 1px 2px #000; }
    #tc .b.down { background: rgba(255,255,255,.4); }
    #tc .a { width: 62px; height: 62px; }
    #tc .a.big { width: 78px; height: 78px; font-size: 15px; }
    #tc .acts { position: absolute; right: calc(10px + env(safe-area-inset-right)); bottom: calc(14px + env(safe-area-inset-bottom));
      display: flex; flex-flow: row-reverse wrap-reverse; align-items: flex-end; gap: 10px; width: min(236px, 58vw); }
    #tc .acts .b { position: static; }
    #tc .top { position: absolute; right: calc(8px + env(safe-area-inset-right)); top: calc(8px + env(safe-area-inset-top));
      display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; max-width: 70vw; }
    #tc .top .b { position: static; min-width: 40px; height: 40px; padding: 0 10px; border-radius: 20px; font-size: 12px; }
    #tc .stick { position: absolute; width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,.35); background: rgba(10,16,28,.3); left: calc(84px + env(safe-area-inset-left)); top: calc(100% - 100px - env(safe-area-inset-bottom)); }
    #tc .knob { position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px; border-radius: 50%; background: rgba(255,255,255,.55); }
    @media (orientation: landscape) and (max-height: 500px) {
      #tc .a { width: 54px; height: 54px; font-size: 12px; } #tc .a.big { width: 68px; height: 68px; } #tc .acts { width: 210px; gap: 8px; }
    }
  ` + (cfg.css || '');

  let ui, stick, knob;
  const releasers = [];
  function releaseAll() {
    for (const r of releasers) r();
    for (const code of [...held.keys()]) key(code, false);
    mouse(0, false);
    mouse(2, false);
  }

  function makeButton(def, parent) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'b ' + (parent.className === 'acts' ? 'a' : '') + (def.big ? ' big' : '');
    el.textContent = def.label;
    let id = null;
    let latched = false;
    const set = (down) => {
      el.classList.toggle('down', down);
      if (def.code) key(def.code, down);
      if (def.mouse !== undefined) mouse(def.mouse, down);
    };
    const release = () => {
      id = null;
      latched = false;
      set(false);
    };
    releasers.push(release);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (def.unlock) return document.exitPointerLock();
      if (def.run) return def.run(tap);
      if (def.toggle) {
        latched = !latched;
        return set(latched);
      }
      id = e.pointerId;
      try { el.setPointerCapture(id); } catch { /* egal */ }
      set(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, (e) => {
        e.stopPropagation();
        if (def.toggle || e.pointerId !== id) return;
        release();
      });
    }
    // Keine nachgebildeten Mausereignisse an das Spiel weitergeben.
    for (const type of ['touchstart', 'mousedown', 'mouseup', 'click']) {
      el.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    }
    parent.append(el);
    return { el, def };
  }

  const made = [];
  function build() {
    document.head.append(style);
    ui = document.createElement('div');
    ui.id = 'tc';
    const acts = document.createElement('div');
    acts.className = 'acts';
    const top = document.createElement('div');
    top.className = 'top';
    stick = document.createElement('div');
    stick.className = 'stick';
    knob = document.createElement('div');
    knob.className = 'knob';
    stick.append(knob);
    ui.append(stick, acts, top);
    for (const def of cfg.buttons || []) made.push(makeButton(def, acts));
    for (const def of cfg.top || []) made.push(makeButton(def, top));
    document.body.append(ui);
    setInterval(refresh, 150);
    refresh();
    const meta = document.querySelector('meta[name=viewport]');
    if (meta) meta.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
  }

  const active = () => (cfg.active ? cfg.active() : Boolean(locked));
  let wasActive = false;
  function refresh() {
    const on = active();
    if (on !== wasActive) {
      wasActive = on;
      ui.classList.toggle('on', on);
      if (!on) releaseAll();
    }
    if (!on) return;
    if (cfg.autoLock && cfg.autoLock()) target().requestPointerLock();
    for (const { el, def } of made) if (def.when) el.style.display = def.when() ? '' : 'none';
  }

  // Berührungen auf der Spielfläche: links der Stick, rechts Umsehen.
  const move = cfg.move || { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft' };
  let stickId = null, lookId = null, origin = null, last = null;

  function steer(x, y) {
    const len = Math.hypot(x, y);
    const max = 52;
    const f = len > max ? max / len : 1;
    knob.style.transform = `translate(${x * f}px, ${y * f}px)`;
    const nx = x / max, ny = y / max;
    key(move.up, ny < -0.35);
    key(move.down, ny > 0.35);
    key(move.left, nx < -0.35);
    key(move.right, nx > 0.35);
    if (move.run) key(move.run, len > max * 1.35);
  }
  function stickEnd() {
    if (stickId === null) return;
    stickId = null;
    steer(0, 0);
    stick.style.left = '';
    stick.style.top = '';
  }
  releasers.push(stickEnd, () => { lookId = null; });

  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' && !(forced && e.isTrusted)) return;
    if (!ui || !active() || !(e.target instanceof HTMLCanvasElement || e.target === document.body)) return;
    e.preventDefault();
    e.stopPropagation();
    if (stickId === null && e.clientX < innerWidth * 0.45) {
      stickId = e.pointerId;
      origin = { x: e.clientX, y: e.clientY };
      stick.style.left = origin.x + 'px';
      stick.style.top = origin.y + 'px';
    } else if (lookId === null) {
      lookId = e.pointerId;
      last = { x: e.clientX, y: e.clientY };
    }
  }, true);
  addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId && e.isTrusted) {
      e.stopPropagation();
      steer(e.clientX - origin.x, e.clientY - origin.y);
    } else if (e.pointerId === lookId && e.isTrusted) {
      e.stopPropagation();
      const k = cfg.lookSpeed || 1.8;
      look((e.clientX - last.x) * k, (e.clientY - last.y) * k);
      last = { x: e.clientX, y: e.clientY };
    }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted) return;
      if (e.pointerId === stickId) { e.stopPropagation(); stickEnd(); }
      else if (e.pointerId === lookId) { e.stopPropagation(); lookId = null; }
    }, true);
  }
  addEventListener('blur', () => { if (ui) releaseAll(); });
  // Beim App-Wechsel die Sperre lösen wie im Desktop-Browser, damit das Pausenmenü bedienbar ist.
  document.addEventListener('visibilitychange', () => { if (document.hidden) document.exitPointerLock(); });
  addEventListener('contextmenu', (e) => e.preventDefault(), true);

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', build);
  else build();
})(CONFIG);
