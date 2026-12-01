/**
 * InputManager.js
 * Gestiona teclado, ratón, bloqueo de puntero (Pointer Lock) y eventos de disparo único.
 * Cumple con los controles especificados:
 *  - Flechas direccionales (y WASD como apoyo): movimiento
 *  - Espacio: salto
 *  - Shift: correr
 *  - Ctrl / Z: agacharse
 *  - C: cambiar 1ª / 3ª persona
 *  - E: interactuar
 *  - 1-5: armas/herramientas (6 o Q: botiquín)
 *  - Clic izquierdo: atacar / usar herramienta
 */

export class InputManager {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.leftMouseDown = false;
    this.leftClickQueued = false;
    this.leftReleasedQueued = false;
    this.pointerLocked = false;
    this.gameplayEnabled = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      // Evitar scroll accidental con flechas o barra espaciadora
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.leftMouseDown = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.gameplayEnabled) return;
      if (this.pointerLocked || e.buttons === 2) {
        this.mouseDeltaX += e.movementX || 0;
        this.mouseDeltaY += e.movementY || 0;
      }
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.gameplayEnabled) return;
      if (!this.pointerLocked && this.domElement.requestPointerLock) {
        try {
          this.domElement.requestPointerLock();
        } catch (_) {
          // Algunos contextos restringidos no permiten pointer lock
        }
      }
      if (e.button === 0) {
        this.leftMouseDown = true;
        this.leftClickQueued = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.leftMouseDown) {
        this.leftMouseDown = false;
        this.leftReleasedQueued = true;
      }
    });
  }

  requestPointerLock() {
    if (this.domElement.requestPointerLock) {
      try {
        this.domElement.requestPointerLock();
      } catch (_) {}
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumeJustPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  /** Movimiento longitudinal y lateral (Flechas prioritarias + WASD compatible) */
  getMoveAxes() {
    let forward = 0;
    let right = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) forward += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) forward -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) right += 1;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) right -= 1;
    return { forward, right };
  }

  consumeMouseDelta() {
    const dx = this.mouseDeltaX;
    const dy = this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  consumeLeftClick() {
    const val = this.leftClickQueued;
    this.leftClickQueued = false;
    return val;
  }

  consumeLeftRelease() {
    const val = this.leftReleasedQueued;
    this.leftReleasedQueued = false;
    return val;
  }

  endFrame() {
    this.justPressed.clear();
    this.leftClickQueued = false;
    this.leftReleasedQueued = false;
  }
}
