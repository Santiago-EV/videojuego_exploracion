/**
 * EnvironmentManager.js
 * Administra la atmósfera global del mundo 3D:
 *  - Skybox procedural con gradiente atmosférico y estrellas nocturnas
 *  - Ciclo de día y noche dinámico con luz solar y lunar
 *  - Luna visible con halo luminoso (compatible con Bloom)
 *  - Nubes dinámicas en movimiento y niebla baja volumétrica
 *  - Horizonte lejano con cordilleras y ruinas monumentales gigantes
 */

import * as THREE from 'three';

export class EnvironmentManager {
  constructor(scene) {
    this.scene = scene;
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    this.timeOfDay = 0.78; // 0..1 (0.25 = mediodía, 0.75 = medianoche lunar)
    this.cycleSpeed = 0.008; // ciclo lento y natural
    this.isIndoor = false;
    this.baseFogDensity = 0.012;
    this.baseFogColor = new THREE.Color(0x162231);

    this.clouds = [];
    this.mistSheets = [];
    this._buildSkyDome();
    this._buildMoonAndStars();
    this._buildClouds();
    this._buildHorizonLandmarks();
    this._buildLights();
    this._buildGroundMist();
  }

  _buildSkyDome() {
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x091322) },
      uHorizonColor: { value: new THREE.Color(0x23384d) },
      uGlowColor: { value: new THREE.Color(0xf59e0b) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.6, -0.7) },
      uStarAlpha: { value: 0.8 }
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform vec3 uSunDir;
        uniform float uStarAlpha;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y * 0.85 + 0.12, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.68));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uGlowColor * pow(sunDot, 10.0) * 0.35;
          col += uHorizonColor * pow(1.0 - h, 4.0) * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 28, 18), skyMat);
    this.envGroup.add(this.skyDome);
  }

  _buildMoonAndStars() {
    // Campo estelar
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 215;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 1.15,
      transparent: true,
      opacity: 0.75,
      fog: false
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.envGroup.add(this.stars);

    // Luna visible con halo para Bloom
    this.moonGroup = new THREE.Group();
    const moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff8e7, fog: false })
    );
    const moonHalo = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.22,
        fog: false,
        depthWrite: false
      })
    );
    this.moonGroup.add(moonDisc, moonHalo);
    this.envGroup.add(this.moonGroup);

    // Disco solar cálido
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false })
    );
    this.envGroup.add(this.sunDisc);
  }

  _buildClouds() {
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });

    for (let i = 0; i < 18; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.BoxGeometry(14 + Math.random() * 14, 2.8, 10 + Math.random() * 8), cloudMat);
        puff.position.set((p - 1.5) * 8, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 5);
        cluster.add(puff);
      }
      cluster.position.set(
        (Math.random() - 0.5) * 260,
        42 + Math.random() * 24,
        (Math.random() - 0.5) * 260
      );
      cluster.userData.speed = 1.2 + Math.random() * 1.8;
      this.envGroup.add(cluster);
      this.clouds.push(cluster);
    }
  }

  _buildHorizonLandmarks() {
    const mountainMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.96,
      flatShading: true
    });
    const giantRuinMat = new THREE.MeshStandardMaterial({
      color: 0x2b333f,
      roughness: 0.92,
      flatShading: true
    });

    // Cordillera lejana en anillo
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const dist = 135 + (i % 3) * 18;
      const h = 28 + ((i * 13) % 36);
      const r = 18 + ((i * 7) % 16);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mountainMat);
      peak.position.set(Math.cos(angle) * dist, h * 0.35 - 8, Math.sin(angle) * dist);
      peak.rotation.y = angle;
      this.envGroup.add(peak);
    }

    // Ruinas gigantes en el horizonte (arcos ciclópeos y obeliscos lejanos)
    const landmarkConfigs = [
      { angle: -1.45, dist: 105, kind: 'arch' },
      { angle: -2.25, dist: 112, kind: 'obelisk' },
      { angle: 0.95, dist: 118, kind: 'colossus' },
      { angle: 2.35, dist: 108, kind: 'arch' }
    ];

    for (const lm of landmarkConfigs) {
      const g = new THREE.Group();
      const x = Math.cos(lm.angle) * lm.dist;
      const z = Math.sin(lm.angle) * lm.dist;
      g.position.set(x, -4, z);
      g.lookAt(0, 0, 0);

      if (lm.kind === 'arch') {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(5, 34, 5), giantRuinMat);
        p1.position.set(-10, 15, 0);
        const p2 = p1.clone();
        p2.position.set(10, 15, 0);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(28, 5, 6), giantRuinMat);
        lintel.position.set(0, 32, 0);
        const crystalBeacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(2.0, 0),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        crystalBeacon.position.set(0, 38, 0);
        g.add(p1, p2, lintel, crystalBeacon);
      } else if (lm.kind === 'obelisk') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.8, 44, 4), giantRuinMat);
        shaft.position.y = 20;
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(2.4, 5, 4),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b })
        );
        tip.position.y = 44;
        g.add(shaft, tip);
      } else {
        // Silueta de torre/acueducto roto
        for (let b = -1; b <= 1; b++) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(4, 28 - Math.abs(b) * 4, 4), giantRuinMat);
          col.position.set(b * 9, 12, 0);
          g.add(col);
        }
        const span = new THREE.Mesh(new THREE.BoxGeometry(24, 3.5, 4.5), giantRuinMat);
        span.position.set(0, 24, 0);
        span.rotation.z = 0.08;
        g.add(span);
      }

      this.envGroup.add(g);
    }
  }

  _buildLights() {
    // Iluminación global ambiental hemisférica
    this.hemiLight = new THREE.HemisphereLight(0x6488aa, 0x1a221c, 0.9);
    this.scene.add(this.hemiLight);

    // Luz principal direccional (Sol o Luna según ciclo) con sombras suaves
    this.mainLight = new THREE.DirectionalLight(0xcbe2ff, 1.4);
    this.mainLight.castShadow = true;
    this.mainLight.shadow.mapSize.set(2048, 2048);
    this.mainLight.shadow.camera.near = 2;
    this.mainLight.shadow.camera.far = 140;
    const d = 52;
    this.mainLight.shadow.camera.left = -d;
    this.mainLight.shadow.camera.right = d;
    this.mainLight.shadow.camera.top = d;
    this.mainLight.shadow.camera.bottom = -d;
    this.mainLight.shadow.bias = -0.0005;
    this.mainLight.shadow.normalBias = 0.03;
    this.scene.add(this.mainLight);
    this.scene.add(this.mainLight.target);

    // Luz de relleno lunar / contra-luz atmosférica
    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.35);
    this.rimLight.position.set(-25, 16, -30);
    this.scene.add(this.rimLight);
  }

  _buildGroundMist() {
    // Capas suaves de niebla volumétrica rasante alrededor de la zona de juego
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    for (let i = 0; i < 10; i++) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), mistMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(
        (Math.random() - 0.5) * 40,
        0.35 + (i % 3) * 0.9,
        -15 + (Math.random() - 0.5) * 55
      );
      sheet.userData.phase = Math.random() * Math.PI * 2;
      this.envGroup.add(sheet);
      this.mistSheets.push(sheet);
    }
  }

  configureForLevel(meta) {
    this.isIndoor = Boolean(meta.indoor);
    this.timeOfDay = meta.startTimeOfDay ?? 0.78;
    this.baseFogDensity = meta.fogDensity;
    this.baseFogColor.setHex(meta.fogColor);

    this.scene.fog = new THREE.FogExp2(meta.fogColor, meta.fogDensity);
    this.skyDome.visible = !this.isIndoor;
    this.moonGroup.visible = !this.isIndoor;
    this.sunDisc.visible = !this.isIndoor;
    this.stars.visible = !this.isIndoor;
    for (const c of this.clouds) c.visible = !this.isIndoor;

    if (this.isIndoor) {
      this.scene.background = new THREE.Color(meta.skyColor);
    } else {
      this.scene.background = null;
    }

    this._applyTimeOfDay(new THREE.Vector3(0, 0, 0));
  }

  update(dt, focusPos) {
    if (!this.isIndoor) {
      this.timeOfDay = (this.timeOfDay + this.cycleSpeed * dt) % 1.0;
    }

    // Mover nubes y capas de niebla suavemente
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 140) c.position.x = -140;
    }

    const t = performance.now() * 0.0004;
    for (const sheet of this.mistSheets) {
      sheet.position.x += Math.sin(t + sheet.userData.phase) * 0.35 * dt;
    }

    this._applyTimeOfDay(focusPos);
  }

  _applyTimeOfDay(focusPos) {
    // Ángulo solar: 0 = amanecer, 0.25 = mediodía, 0.5 = ocaso, 0.75 = medianoche lunar
    const angle = this.timeOfDay * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunDir = new THREE.Vector3(sunX, sunY, -0.45).normalize();
    const moonDir = sunDir.clone().negate();

    const dayFactor = THREE.MathUtils.smoothstep(sunY, -0.15, 0.35);
    const duskFactor = Math.max(0, 1 - Math.abs(sunY) * 4.2);

    // Posicionar astros alrededor del jugador
    this.skyDome.position.copy(focusPos);
    this.stars.position.copy(focusPos);
    this.sunDisc.position.copy(focusPos).addScaledVector(sunDir, 195);
    this.moonGroup.position.copy(focusPos).addScaledVector(moonDir, 190);
    this.starMat.opacity = Math.max(0.05, (1 - dayFactor) * 0.85);

    if (!this.isIndoor) {
      // Colores dinámicos cielo + niebla según día/ocaso/noche lunar
      const nightTop = new THREE.Color(0x060b16);
      const dayTop = new THREE.Color(0x1f4e78);
      const duskHorizon = new THREE.Color(0xb45309);
      const nightHorizon = this.baseFogColor.clone().lerp(new THREE.Color(0x17283d), 0.5);
      const dayHorizon = this.baseFogColor.clone().lerp(new THREE.Color(0x6b9ac4), 0.65);

      const topCol = nightTop.lerp(dayTop, dayFactor);
      const horCol = nightHorizon.lerp(dayHorizon, dayFactor).lerp(duskHorizon, duskFactor * 0.55);

      this.skyUniforms.uTopColor.value.copy(topCol);
      this.skyUniforms.uHorizonColor.value.copy(horCol);
      this.skyUniforms.uGlowColor.value.setHex(dayFactor > 0.3 ? 0xf59e0b : 0x60a5fa);
      this.skyUniforms.uSunDir.value.copy(dayFactor > 0.2 ? sunDir : moonDir);

      if (this.scene.fog) {
        this.scene.fog.color.copy(horCol);
        this.scene.fog.density = this.baseFogDensity * (1.08 - dayFactor * 0.22);
      }
    }

    // Luz direccional sigue al Sol de día y a la Luna de noche
    const activeDir = (this.isIndoor || sunY < 0.05) ? moonDir : sunDir;
    const clampedDir = activeDir.clone();
    clampedDir.y = Math.max(0.32, Math.abs(clampedDir.y));
    clampedDir.normalize();

    this.mainLight.position.copy(focusPos).addScaledVector(clampedDir, 42);
    this.mainLight.target.position.copy(focusPos);
    this.mainLight.target.updateMatrixWorld();

    if (this.isIndoor) {
      this.mainLight.color.setHex(0x60a5fa);
      this.mainLight.intensity = 0.72;
      this.hemiLight.color.setHex(0x3b5270);
      this.hemiLight.groundColor.setHex(0x0d111a);
      this.hemiLight.intensity = 0.75;
    } else {
      const moonLightCol = new THREE.Color(0x93c5fd);
      const sunLightCol = new THREE.Color(0xffe6bd).lerp(new THREE.Color(0xf97316), duskFactor * 0.5);
      this.mainLight.color.copy(moonLightCol).lerp(sunLightCol, dayFactor);
      this.mainLight.intensity = 0.95 + dayFactor * 1.15;

      this.hemiLight.color.setHex(0x385478).lerp(new THREE.Color(0x93c5fd), dayFactor);
      this.hemiLight.groundColor.setHex(0x131a18).lerp(new THREE.Color(0x28362a), dayFactor);
      this.hemiLight.intensity = 0.65 + dayFactor * 0.5;
    }
  }
}
