const { mouse, keyboard, Button, Key, Point } = require('@nut-tree-fork/nut-js');

mouse.config.mouseSpeed = 99999;
mouse.config.autoDelayMs = 0;
keyboard.config.autoDelayMs = 0;

const KEY_MAP = {
  KeyA: Key.A, KeyB: Key.B, KeyC: Key.C, KeyD: Key.D, KeyE: Key.E,
  KeyF: Key.F, KeyG: Key.G, KeyH: Key.H, KeyI: Key.I, KeyJ: Key.J,
  KeyK: Key.K, KeyL: Key.L, KeyM: Key.M, KeyN: Key.N, KeyO: Key.O,
  KeyP: Key.P, KeyQ: Key.Q, KeyR: Key.R, KeyS: Key.S, KeyT: Key.T,
  KeyU: Key.U, KeyV: Key.V, KeyW: Key.W, KeyX: Key.X, KeyY: Key.Y,
  KeyZ: Key.Z,
  Digit0: Key.Num0, Digit1: Key.Num1, Digit2: Key.Num2,
  Digit3: Key.Num3, Digit4: Key.Num4, Digit5: Key.Num5,
  Digit6: Key.Num6, Digit7: Key.Num7, Digit8: Key.Num8, Digit9: Key.Num9,
  F1: Key.F1, F2: Key.F2, F3: Key.F3, F4: Key.F4, F5: Key.F5,
  F6: Key.F6, F7: Key.F7, F8: Key.F8, F9: Key.F9, F10: Key.F10,
  F11: Key.F11, F12: Key.F12,
  Space: Key.Space, Enter: Key.Return, Backspace: Key.Backspace,
  Tab: Key.Tab, Escape: Key.Escape, Delete: Key.Delete,
  ArrowUp: Key.Up, ArrowDown: Key.Down, ArrowLeft: Key.Left, ArrowRight: Key.Right,
  ShiftLeft: Key.LeftShift, ShiftRight: Key.RightShift,
  ControlLeft: Key.LeftControl, ControlRight: Key.RightControl,
  AltLeft: Key.LeftAlt, AltRight: Key.RightAlt,
  Home: Key.Home, End: Key.End, PageUp: Key.PageUp, PageDown: Key.PageDown,
  CapsLock: Key.CapsLock,
  Minus: Key.Minus, Equal: Key.Equal,
  BracketLeft: Key.LeftBracket, BracketRight: Key.RightBracket,
  Semicolon: Key.Semicolon, Quote: Key.Quote,
  Comma: Key.Comma, Period: Key.Period, Slash: Key.Slash,
  Backslash: Key.Backslash,
};

let pendingMove = null;
let moveScheduled = false;
let _sendPosition = null;

function scheduleMouse() {
  if (moveScheduled) return;
  moveScheduled = true;
  setImmediate(async () => {
    if (pendingMove) {
      const { x, y } = pendingMove;
      pendingMove = null;
      try {
        await mouse.setPosition(new Point(x, y));
        // Read back the real position and send to client
        const pos = await mouse.getPosition();
        if (_sendPosition) _sendPosition(pos.x, pos.y);
      } catch {}
    }
    moveScheduled = false;
    if (pendingMove) scheduleMouse();
  });
}

let curX = 960;
let curY = 540;

let keyQueue = Promise.resolve();
function queueKey(fn) {
  keyQueue = keyQueue.then(fn).catch(() => {});
}

function handle(event) {
  switch (event.type) {
    case 'mousemove': {
      curX = Math.max(0, curX + event.dx);
      curY = Math.max(0, curY + event.dy);
      pendingMove = { x: Math.round(curX), y: Math.round(curY) };
      scheduleMouse();
      break;
    }
    case 'mousedown': {
      const btn = event.button === 2 ? Button.RIGHT : event.button === 1 ? Button.MIDDLE : Button.LEFT;
      mouse.pressButton(btn).catch(() => {});
      break;
    }
    case 'mouseup': {
      const btn = event.button === 2 ? Button.RIGHT : event.button === 1 ? Button.MIDDLE : Button.LEFT;
      mouse.releaseButton(btn).catch(() => {});
      break;
    }
    case 'wheel': {
      if (event.dy > 0) mouse.scrollDown(3).catch(() => {});
      else mouse.scrollUp(3).catch(() => {});
      break;
    }
    case 'keydown': {
      const key = KEY_MAP[event.key];
      if (key !== undefined) queueKey(() => keyboard.pressKey(key));
      break;
    }
    case 'keyup': {
      const key = KEY_MAP[event.key];
      if (key !== undefined) queueKey(() => keyboard.releaseKey(key));
      break;
    }
  }
}

console.log('[input] nut-js loaded — keyboard + mouse ready');

module.exports = {
  handle,
  get sendPosition() { return _sendPosition; },
  set sendPosition(fn) { _sendPosition = fn; },
};