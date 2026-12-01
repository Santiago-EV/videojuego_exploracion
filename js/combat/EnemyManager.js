/**
 * EnemyManager.js
 * Administra fauna salvaje, guardianes antiguos y el Jefe Final (Coloso del Núcleo).
 * Incluye patrulla, detección (reducida si el jugador está agachado),
 * telegrafía de ataques, retroceso, recompensas de XP y barra de jefe.
 */

import * as THREE from 'three';

const ENEMY_CONFIGS = {
  wolf: {
    name: 'Lobo Feral',
    hp: 45,
    speed: 4.9,
    damage: 11,
    range: 1.85,
    detectRange: 13,
    xp: 35,
    color: 0x5c5346,
    eyeColor: 0xfbbf24,
    scale: 1.0
  },
  stalker: {
    name: 'Acechador Selvático',
    hp: 75,
    speed: 5.6,
    damage: 16,
    range: 2.0,
    detectRange: 15,
    xp: 55,
    color: 0x292b30,
    eyeColor: 0xef4444,
    scale: 1.15
  },
  guardian: {
    name: 'Guardián de Piedra',
    hp: 110,
    speed: 3.3,
    damage: 20,
    range: 2.4,
    detectRange: 14,
    xp: 80,
    color: 0x64748b,
    eyeColor: 0x22d3ee,
    scale: 1.35
  },
  sentinel: {
    name: 'Centinela Antiguo',
    hp: 150,
    speed: 3.8,
    damage: 25,
    range: 2.6,
    detectRange: 16,
    xp: 115,
    color: 0x334155,
    eyeColor: 0x38bdf8,
    scale: 1.5
  },
  boss: {
    name: 'Coloso del Núcleo Magnético',
    hp: 460,
    speed: 3.1,
    damage: 28,
    range: 3.5,
    detectRange: 34,
    xp: 500,
    color: 0x1e293b,
    eyeColor: 0xf43f5e,
    scale: 2.6
  }
};

export class EnemyManager {
  constructor(scene, audio, particles) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.enemies = [];
    this.shockwaves = [];
    this.onEnemyKilled = null;
    this.onPlayerHit = null;
  }

  clear() {
    for (const e of this.enemies) {
      this.scene.remove(e.group);
    }
    for (const s of this.shockwaves) {
      this.scene.remove(s.mesh);
    }
    this.enemies = [];
    this.shockwaves = [];
  }

  spawnEnemy(type, x, y, z, options = {}) {
    const cfg = ENEMY_CONFIGS[type] || ENEMY_CONFIGS.wolf;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const isBeast = type === 'wolf' || type === 'stalker';
    const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.78 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eyeColor });

    let coreRing = null;
    if (isBeast) {
      // Silueta cuadrúpeda salvaje
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 1.25), bodyMat);
      torso.position.y = 0.65;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.5), bodyMat);
      head.position.set(0, 0.85, 0.72);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), eyeMat);
      eyeL.position.set(-0.12, 0.9, 0.96);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.12;
      group.add(torso, head, eyeL, eyeR);

      // Patas
      const legGeo = new THREE.BoxGeometry(0.16, 0.45, 0.16);
      for (const [lx, lz] of [[-0.22, 0.42], [0.22, 0.42], [-0.22, -0.42], [0.22, -0.42]]) {
        const leg = new THREE.Mesh(legGeo, bodyMat);
        leg.position.set(lx, 0.22, lz);
        leg.castShadow = true;
        group.add(leg);
      }
    } else {
      // Guardián o Coloso monolítico flotante/articulado
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.75), bodyMat);
      torso.position.y = 1.25;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), eyeMat);
      head.position.y = 2.25;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 0.3), bodyMat);
      armL.position.set(-0.75, 1.25, 0);
      armL.castShadow = true;
      const armR = armL.clone();
      armR.position.x = 0.75;
      group.add(torso, head, armL, armR);

      if (type === 'boss') {
        const ringGeo = new THREE.TorusGeometry(1.35, 0.09, 8, 28);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
        coreRing = new THREE.Mesh(ringGeo, ringMat);
        coreRing.position.y = 1.4;
        group.add(coreRing);
      }
    }

    group.scale.setScalar(cfg.scale);
    this.scene.add(group);

    const enemy = {
      id: options.id || `enemy_${this.enemies.length}_${type}`,
      type,
      name: cfg.name,
      isBoss: type === 'boss',
      group,
      bodyMat,
      coreRing,
      origin: new THREE.Vector3(x, y, z),
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed,
      damage: cfg.damage,
      attackRange: cfg.range,
      detectRange: cfg.detectRange,
      xp: cfg.xp,
      height: isBeast ? 1.1 * cfg.scale : 2.3 * cfg.scale,
      radius: 0.7 * cfg.scale,
      state: 'patrol',
      patrolAngle: Math.random() * Math.PI * 2,
      attackTimer: 0,
      windupTimer: 0,
      hitFlash: 0,
      shockwaveTimer: 4.5,
      shielded: Boolean(options.shielded),
      dead: false
    };

    this.enemies.push(enemy);
    return enemy;
  }

  getBoss() {
    return this.enemies.find((e) => e.isBoss && !e.dead) || null;
  }

  damageEnemy(enemy, amount, knockbackDir = null) {
    if (!enemy || enemy.dead) return false;

    const effective = enemy.shielded ? Math.max(4, Math.round(amount * 0.25)) : amount;
    enemy.hp = Math.max(0, enemy.hp - effective);
    enemy.hitFlash = 0.16;
    enemy.state = 'chase';

    if (knockbackDir && !enemy.isBoss) {
      enemy.group.position.x += knockbackDir.x * 0.55;
      enemy.group.position.z += knockbackDir.z * 0.55;
    }

    this.particles.spawnBurst(
      enemy.group.position.clone().add(new THREE.Vector3(0, enemy.height * 0.5, 0)),
      enemy.isBoss ? 0x22d3ee : 0xf97316,
      10
    );
    this.audio.playHit();

    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.particles.spawnBurst(
        enemy.group.position.clone().add(new THREE.Vector3(0, 1, 0)),
        0xfacc15,
        18
      );
      this.scene.remove(enemy.group);
      if (this.onEnemyKilled) {
        this.onEnemyKilled(enemy);
      }
      return true;
    }
    return false;
  }

  update(dt, player, colliders) {
    const pPos = player.position;
    const stealthMult = player.isCrouching ? 0.58 : 1.0;

    for (const e of this.enemies) {
      if (e.dead) continue;

      // Parpadeo de impacto
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.bodyMat.emissive.setHex(0xffffff);
        e.bodyMat.emissiveIntensity = 0.5;
      } else {
        e.bodyMat.emissive.setHex(e.state === 'windup' ? 0xef4444 : 0x000000);
        e.bodyMat.emissiveIntensity = e.state === 'windup' ? 0.45 : 0;
      }

      if (e.coreRing) {
        e.coreRing.rotation.y += dt * 1.8;
        e.coreRing.rotation.x += dt * 0.9;
      }

      const pos = e.group.position;
      const dx = pPos.x - pos.x;
      const dz = pPos.z - pos.z;
      const distXZ = Math.hypot(dx, dz);
      const dy = Math.abs(pPos.y - pos.y);

      if (e.attackTimer > 0) e.attackTimer -= dt;

      // Transición de estados
      if (e.state === 'patrol') {
        e.patrolAngle += dt * 0.7;
        const targetX = e.origin.x + Math.cos(e.patrolAngle) * 2.8;
        const targetZ = e.origin.z + Math.sin(e.patrolAngle) * 2.8;
        this._moveToward(e, targetX, targetZ, e.speed * 0.45, dt, colliders);

        if (distXZ < e.detectRange * stealthMult && dy < 6.0) {
          e.state = 'chase';
        }
      } else if (e.state === 'chase') {
        if (distXZ > e.detectRange * 1.8 && !e.isBoss) {
          e.state = 'patrol';
          continue;
        }

        // Jefe lanza onda expansiva periódica
        if (e.isBoss) {
          e.shockwaveTimer -= dt;
          if (e.shockwaveTimer <= 0) {
            e.shockwaveTimer = e.hp < e.maxHp * 0.5 ? 3.2 : 4.8;
            this._spawnShockwave(pos.x, pos.y + 0.25, pos.z);
          }
        }

        if (distXZ <= e.attackRange && dy < 2.5 && e.attackTimer <= 0) {
          e.state = 'windup';
          e.windupTimer = e.isBoss ? 0.55 : 0.35;
        } else if (distXZ > e.attackRange * 0.8) {
          this._moveToward(e, pPos.x, pPos.z, e.speed, dt, colliders);
        }
      } else if (e.state === 'windup') {
        // Mirar hacia jugador antes del golpe
        e.group.rotation.y = Math.atan2(dx, dz);
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          if (distXZ <= e.attackRange + 0.65 && Math.abs(pPos.y - pos.y) < 2.6) {
            if (this.onPlayerHit) {
              this.onPlayerHit(e.damage, e);
            }
          }
          e.attackTimer = e.isBoss ? 1.15 : 1.05;
          e.state = 'chase';
        }
      }
    }

    // Actualizar ondas expansivas del jefe
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += dt * 11.5;
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      sw.mesh.material.opacity = Math.max(0, 1 - sw.radius / sw.maxRadius);

      const pDist = Math.hypot(pPos.x - sw.origin.x, pPos.z - sw.origin.z);
      if (!sw.hitPlayer && Math.abs(pDist - sw.radius) < 0.8 && pPos.y < sw.origin.y + 1.05) {
        sw.hitPlayer = true;
        if (this.onPlayerHit) this.onPlayerHit(18, { name: 'Onda Magnética' });
      }

      if (sw.radius >= sw.maxRadius) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }
  }

  _spawnShockwave(x, y, z) {
    const geo = new THREE.RingGeometry(0.85, 1.1, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.shockwaves.push({
      mesh,
      origin: new THREE.Vector3(x, y, z),
      radius: 1.0,
      maxRadius: 15,
      hitPlayer: false
    });
  }

  _moveToward(enemy, tx, tz, speed, dt, colliders) {
    const pos = enemy.group.position;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;

    const vx = (dx / len) * speed * dt;
    const vz = (dz / len) * speed * dt;
    enemy.group.rotation.y = Math.atan2(dx, dz);

    const nextX = pos.x + vx;
    const nextZ = pos.z + vz;

    // Comprobación simple contra obstáculos altos
    let blockedX = false;
    let blockedZ = false;
    const checkY = pos.y + 0.7;
    for (const box of colliders) {
      if (checkY > box.min.y && checkY < box.max.y) {
        if (nextX + 0.5 > box.min.x && nextX - 0.5 < box.max.x && pos.z + 0.5 > box.min.z && pos.z - 0.5 < box.max.z) {
          blockedX = true;
        }
        if (pos.x + 0.5 > box.min.x && pos.x - 0.5 < box.max.x && nextZ + 0.5 > box.min.z && nextZ - 0.5 < box.max.z) {
          blockedZ = true;
        }
      }
    }
    if (!blockedX) pos.x = nextX;
    if (!blockedZ) pos.z = nextZ;
  }
}
