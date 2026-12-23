// Storm Surge GP — keyboard and mouse input, kept apart from the game rules.
// Arrow keys / WASD drive, Shift or Space drifts, X or click uses the held item,
// Enter starts, R restarts after the finish.

export function createInput() {
  const keys = new Set();
  const input = {
    keys,
    // True for one frame when the item button was pressed.
    useItemPressed: false,
    // True for one frame when the start/confirm button was pressed.
    confirmPressed: false,
    attach() {
      window.addEventListener('keydown', (event) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
          event.preventDefault();
        }
        if (!event.repeat) {
          if (event.key === 'x' || event.key === 'X') input.useItemPressed = true;
          if (event.key === 'Enter') input.confirmPressed = true;
        }
        keys.add(event.key.toLowerCase());
      });
      window.addEventListener('keyup', (event) => {
        keys.delete(event.key.toLowerCase());
      });
      window.addEventListener('mousedown', () => {
        input.useItemPressed = true;
      });
      window.addEventListener('blur', () => keys.clear());
    },
    // The driving controls for the player kart this frame.
    drive() {
      return {
        up: keys.has('arrowup') || keys.has('w'),
        down: keys.has('arrowdown') || keys.has('s'),
        left: (keys.has('arrowleft') || keys.has('a')) ? 1 : 0,
        right: (keys.has('arrowright') || keys.has('d')) ? 1 : 0,
        drift: keys.has('shift') || keys.has(' '),
        useItem: input.useItemPressed,
      };
    },
    endFrame() {
      input.useItemPressed = false;
      input.confirmPressed = false;
    },
  };
  return input;
}
