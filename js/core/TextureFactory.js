/**
 * TextureFactory.js
 * Genera conjuntos completos de texturas PBR procedurales (Albedo, Normal Map,
 * Roughness Map y Ambient Occlusion Map) con piedra erosionada, musgo, humedad,
 * grietas y variaciones no repetitivas para materiales físicos realistas.
 */

import * as THREE from 'three';

class TextureFactoryClass {
  constructor() {
    this.cache = new Map();
    this.pbrCache = new Map();
  }

  /** Compatibilidad directa con llamadas simples */
  getTexture(kind, repeatX = 1, repeatY = 1) {
    return this.getPBRMaterialMaps(kind, repeatX, repeatY).map;
  }

  /** Devuelve { map, normalMap, roughnessMap, aoMap } listos para MeshStandardMaterial */
  getPBRMaterialMaps(kind, repeatX = 1, repeatY = 1) {
    const key = `pbr_${kind}_${repeatX}_${repeatY}`;
    if (this.pbrCache.has(key)) return this.pbrCache.get(key);

    const size = 256;
    const height = new Float32Array(size * size);

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const aCtx = albedoCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d');

    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = size;
    aoCanvas.height = size;
    const aoCtx = aoCanvas.getContext('2d');

    this._generateSurface(kind, size, height, aCtx, rCtx, aoCtx);

    // Calcular Normal Map a partir del campo de alturas con filtro Sobel
    const normalCanvas = this._heightToNormalCanvas(height, size, kind === 'sand' ? 1.8 : 3.2);

    const setupTex = (canvas, isSRGB = false) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const bundle = {
      map: setupTex(albedoCanvas, true),
      normalMap: setupTex(normalCanvas, false),
      roughnessMap: setupTex(roughCanvas, false),
      aoMap: setupTex(aoCanvas, false)
    };
    this.pbrCache.set(key, bundle);
    return bundle;
  }

  /** Crea un MeshStandardMaterial PBR completo con variación sutil anti-repetición */
  createPBRMaterial(kind, repeatX = 1, repeatY = 1, options = {}) {
    const maps = this.getPBRMaterialMaps(kind, repeatX, repeatY);
    return new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(options.normalStrength ?? 0.9, options.normalStrength ?? 0.9),
      roughnessMap: maps.roughnessMap,
      aoMap: maps.aoMap,
      aoMapIntensity: options.aoIntensity ?? 0.75,
      roughness: options.roughness ?? 0.9,
      metalness: options.metalness ?? 0.06,
      color: options.color ?? 0xffffff,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 0
    });
  }

  _hash(x, y, seed = 13) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  _valueNoise(x, y, scale, seed = 1) {
    const sx = x / scale;
    const sy = y / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = sx - ix;
    const fy = sy - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = this._hash(ix, iy, seed);
    const b = this._hash(ix + 1, iy, seed);
    const c = this._hash(ix, iy + 1, seed);
    const d = this._hash(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  _fbm(x, y, seed = 1) {
    let val = 0;
    let amp = 0.5;
    let freq = 64;
    for (let o = 0; o < 4; o++) {
      val += this._valueNoise(x, y, freq, seed + o * 17) * amp;
      freq *= 0.5;
      amp *= 0.5;
    }
    return val;
  }

  _generateSurface(kind, size, height, aCtx, rCtx, aoCtx) {
    const aImg = aCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const aoImg = aoCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const p = idx * 4;
        const n1 = this._fbm(x, y, 5);
        const n2 = this._fbm(x + 90, y + 40, 29);
        const micro = this._hash(x, y, 91);

        let r = 100, g = 100, b = 100;
        let hVal = n1;
        let rough = 215; // 0..255
        let ao = 230;

        if (kind === 'sand') {
          const ripple = Math.sin(x * 0.14 + n1 * 4.5) * 0.5 + 0.5;
          hVal = ripple * 0.45 + n1 * 0.45 + micro * 0.1;
          const damp = n2 < 0.42 ? 0.78 : 1.0; // arena húmeda cerca del agua
          r = (146 + hVal * 30) * damp;
          g = (128 + hVal * 26) * damp;
          b = (98 + hVal * 20) * damp;
          rough = damp < 1 ? 110 : 210;
          ao = 195 + hVal * 55;
        } else if (kind === 'grass') {
          hVal = n1 * 0.65 + micro * 0.35;
          const patch = n2;
          r = 34 + patch * 32 + micro * 12;
          g = 68 + n1 * 48 + patch * 16;
          b = 34 + patch * 18;
          rough = 220;
          ao = 175 + n1 * 75;
        } else if (kind === 'rock' || kind === 'mossyStone') {
          // Roca estratificada con grietas y musgo
          const strata = Math.sin(y * 0.08 + n1 * 5.0) * 0.5 + 0.5;
          const crack = Math.abs(n2 - 0.5) < 0.032 ? 0.25 : 1.0;
          const mossMask = kind === 'mossyStone' ? (n2 > 0.44 ? 1 : 0) : (n2 > 0.66 ? 1 : 0);
          hVal = (n1 * 0.6 + strata * 0.4) * (crack < 1 ? 0.3 : 1.0);
          r = 68 + hVal * 36;
          g = 72 + hVal * 36;
          b = 78 + hVal * 38;
          if (mossMask) {
            r = r * 0.45 + 32;
            g = g * 0.5 + 68;
            b = b * 0.4 + 24;
          }
          if (crack < 1) {
            r *= 0.45; g *= 0.45; b *= 0.45;
            ao = 95;
          } else {
            ao = 175 + hVal * 70;
          }
          // Zonas húmedas brillantes
          rough = n1 < 0.38 ? 115 : 225;
        } else if (kind === 'ruins') {
          // Bloques tallados irregulares con mortero profundo, musgo en juntas y humedad
          const rowH = 64;
          const row = Math.floor(y / rowH);
          const bx = (x + (row % 2) * 64 + Math.floor(n1 * 8)) % 128;
          const by = (y + Math.floor(n2 * 6)) % rowH;
          const mortar = bx < 5 || by < 5;
          const chip = Math.abs(n2 - 0.48) < 0.025;
          hVal = mortar ? 0.12 : chip ? 0.35 : 0.65 + n1 * 0.35;
          const tone = 78 + n1 * 38 + (row % 3) * 5;
          r = tone + 4;
          g = tone + 1;
          b = tone - 6;

          if (mortar) {
            // Musgo en ranuras entre piedras
            r = 36; g = 58; b = 34;
            ao = 85;
            rough = 235;
          } else if (n2 > 0.68) {
            // Parche de musgo superficial
            r = r * 0.5 + 26;
            g = g * 0.6 + 56;
            b = b * 0.45 + 20;
            ao = 190;
            rough = 225;
          } else {
            ao = chip ? 125 : 200 + n1 * 50;
            rough = n1 < 0.36 ? 120 : 210; // humedad en piedra antigua
          }
        } else if (kind === 'bark') {
          const ridge = Math.sin(x * 0.32 + n1 * 4) * 0.5 + 0.5;
          hVal = ridge * 0.7 + n2 * 0.3;
          r = 56 + hVal * 34;
          g = 38 + hVal * 22;
          b = 24 + hVal * 14;
          ao = 135 + ridge * 110;
          rough = 235;
        } else if (kind === 'wood') {
          const plank = Math.floor(y / 42);
          const seam = (y % 42) < 3;
          const grain = Math.sin(x * 0.08 + n1 * 7) * 0.5 + 0.5;
          hVal = seam ? 0.1 : 0.55 + grain * 0.35;
          r = (95 + grain * 32 - (plank % 2) * 10) * (seam ? 0.4 : 1);
          g = (65 + grain * 22 - (plank % 2) * 8) * (seam ? 0.4 : 1);
          b = (38 + grain * 14) * (seam ? 0.4 : 1);
          ao = seam ? 85 : 185 + grain * 60;
          rough = 205;
        } else if (kind === 'climb') {
          // Roca escarpada con presas marcadas y vetas minerales claras
          const ledge = (y % 32) < 7;
          hVal = ledge ? 0.92 : n1 * 0.6 + n2 * 0.2;
          r = ledge ? 132 : 76 + n1 * 28;
          g = ledge ? 112 : 72 + n1 * 24;
          b = ledge ? 90 : 68 + n1 * 20;
          ao = ledge ? 235 : 145 + n1 * 65;
          rough = 230;
        } else if (kind === 'crystal') {
          const facet = Math.abs(Math.sin((x + y) * 0.09) * Math.cos((x - y) * 0.09));
          hVal = facet * 0.75 + n1 * 0.25;
          r = 25 + facet * 90;
          g = 135 + facet * 95;
          b = 185 + facet * 65;
          ao = 210;
          rough = 55;
        } else if (kind === 'water') {
          const wave = Math.sin(x * 0.15 + n1 * 6) * Math.cos(y * 0.15 + n2 * 6) * 0.5 + 0.5;
          hVal = wave;
          r = 16 + wave * 28;
          g = 56 + wave * 42;
          b = 76 + wave * 46;
          ao = 220;
          rough = 38;
        }

        height[idx] = hVal;
        aImg.data[p] = Math.max(0, Math.min(255, r));
        aImg.data[p + 1] = Math.max(0, Math.min(255, g));
        aImg.data[p + 2] = Math.max(0, Math.min(255, b));
        aImg.data[p + 3] = 255;

        rImg.data[p] = rImg.data[p + 1] = rImg.data[p + 2] = Math.max(20, Math.min(255, rough));
        rImg.data[p + 3] = 255;

        aoImg.data[p] = aoImg.data[p + 1] = aoImg.data[p + 2] = Math.max(40, Math.min(255, ao));
        aoImg.data[p + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    aoCtx.putImageData(aoImg, 0, 0);
  }

  _heightToNormalCanvas(height, size, strength = 2.8) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);

    const sample = (x, y) => {
      const wx = (x + size) % size;
      const wy = (y + size) % size;
      return height[wy * size + wx];
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sample(x - 1, y - 1);
        const l = sample(x - 1, y);
        const bl = sample(x - 1, y + 1);
        const tr = sample(x + 1, y - 1);
        const r = sample(x + 1, y);
        const br = sample(x + 1, y + 1);
        const t = sample(x, y - 1);
        const b = sample(x, y + 1);

        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

        const nx = -dx * strength;
        const ny = -dy * strength;
        const nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);

        const p = (y * size + x) * 4;
        img.data[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        img.data[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        img.data[p + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        img.data[p + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas;
  }
}

export const TextureFactory = new TextureFactoryClass();
