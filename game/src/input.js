// input.js — keyboard and mouse, nothing else.
// One job: remember which keys are held, which were just pressed, and
// where the mouse is, so the game loop reads plain answers.

/** Create an input tracker bound to the window and a canvas. */
export function createInput(canvas) {
  const held = new Set();
  const pressedQueue = [];
  const mouse = { x: 0, y: 0, clicked: null, inside: false };

  function onKeyDown(e) {
    if (e.repeat) return;
    held.add(e.code);
    pressedQueue.push(e.code);
    // Keep the page from scrolling on game keys.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    mouse.inside = true;
  }

  function onClick(e) {
    onMouseMove(e);
    mouse.clicked = { x: mouse.x, y: mouse.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  return {
    /** True while the key is held down. */
    isDown(code) {
      return held.has(code);
    },
    /** True once for the frame after the key went down. */
    wasPressed(code) {
      const i = pressedQueue.indexOf(code);
      if (i < 0) return false;
      pressedQueue.splice(i, 1);
      return true;
    },
    /** Any key pressed this frame (clears the queue). */
    anyPressed() {
      return pressedQueue.length > 0;
    },
    /** Thrust direction from WASD / arrows: {x, y} each in -1..1. */
    thrustVector() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    isBoosting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    isBraking() {
      return held.has('Space');
    },
    mouse,
    /** The click from this frame, or null. Consumed on read. */
    takeClick() {
      const c = mouse.clicked;
      mouse.clicked = null;
      return c;
    },
    /** Drop stale presses at the end of a frame. */
    endFrame() {
      pressedQueue.length = 0;
    },
  };
}
