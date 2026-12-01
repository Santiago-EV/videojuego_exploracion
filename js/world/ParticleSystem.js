/**
 * ParticleSystem.js
 * Efectos atmosféricos ambientales (lluvia costera, esporas selváticas,
 * polvo de ruinas, ceniza magnética) y estallidos puntuales de combate/recolección.
 */

import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.ambientPoints = null;
    this.ambientMode = 'rain';
    this.bursts = [];
  }

  setupAmbient(mode = 'rain') {
    if (this.ambientPoints) {
      this.scene.remove(this.ambientPoints);
      this.ambientPoints.geometry.dispose();
      this.ambientPoints.material.dispose();
      this.ambientPoints = null;
    }

    this.ambientMode = mode;
    const count = mode === 'rain' ? 420 : 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const colorMap = {
      rain: 0x93c5fd,
      spores: 0xbef264,
      dust: 0xfde68a,
      snow: 0xe2e8f0,
      magnetic: 0x22d3ee
    };

    const mat = new THREE.PointsMaterial({
      color: colorMap[mode] || 0xffffff,
      size: mode === 'rain' ? 0.12 : 0.16,
      transparent: true,
      opacity: mode === 'rain' ? 0.55 : 0.65
    });

    this.ambientPoints = new THREE.Points(geo, mat);
    this.scene.add(this.ambientPoints);
  }

  spawnBurst(pos, colorHex = 0xf59e0b, count = 12) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const items = [];

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        1.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 6
      );
      group.add(m);
      items.push({ mesh: m, vel });
    }
    this.scene.add(group);
    this.bursts.push({ group, items, life: 0.55 });
  }

  update(dt, playerPos) {
    if (this.ambientPoints) {
      this.ambientPoints.position.set(playerPos.x, 0, playerPos.z);
      const attr = this.ambientPoints.geometry.getAttribute('position');
      const arr = attr.array;
      const fallSpeed = this.ambientMode === 'rain' ? 18 : this.ambientMode === 'magnetic' ? -1.4 : 1.5;

      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= fallSpeed * dt;
        if (this.ambientMode !== 'rain') {
          arr[i] += Math.sin(performance.now() * 0.001 + i) * 0.4 * dt;
        }
        if (arr[i + 1] < 0) arr[i + 1] = 20;
        if (arr[i + 1] > 20) arr[i + 1] = 0;
      }
      attr.needsUpdate = true;
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      for (const item of b.items) {
        item.vel.y -= 11 * dt;
        item.mesh.position.addScaledVector(item.vel, dt);
        item.mesh.scale.setScalar(Math.max(0.05, b.life * 1.8));
      }
      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.bursts.splice(i, 1);
      }
    }
  }
}
