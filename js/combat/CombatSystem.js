/**
 * CombatSystem.js
 * Gestiona ataques cuerpo a cuerpo (cuchillo, lanza, antorcha, pico),
 * disparo con arco y flechas (tensión por pulsación + física balística)
 * e interacciones de herramientas sobre el entorno (quemar zarzas, picar muros, dianas).
 */

import * as THREE from 'three';

export class CombatSystem {
  constructor(scene, player, inventory, progression, enemyManager, audio, particles) {
    this.scene = scene;
    this.player = player;
    this.inventory = inventory;
    this.progression = progression;
    this.enemyManager = enemyManager;
    this.audio = audio;
    this.particles = particles;

    this.cooldownTimer = 0;
    this.bowCharge = 0;
    this.isChargingBow = false;
    this.projectiles = [];
    this.onToolActionFeedback = null;
  }

  clearProjectiles() {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
    this.isChargingBow = false;
    this.bowCharge = 0;
  }

  update(dt, input, interactables, onToast) {
    if (this.cooldownTimer > 0) this.cooldownTimer -= dt;

    const tool = this.inventory.getActiveToolData();
    if (!tool) {
      this.isChargingBow = false;
      this.player.isAimingBow = false;
      return;
    }

    // Gestión de arco (mantener clic izquierdo y soltar)
    if (tool.id === 'bow') {
      if (input.consumeLeftClick()) {
        if (this.inventory.arrows <= 0) {
          onToast('Sin flechas. Fabrica más en el Inventario [I] o busca carcajes.', 'warn');
        } else if (this.cooldownTimer <= 0) {
          this.isChargingBow = true;
          this.bowCharge = 0.25;
        }
      }
      if (this.isChargingBow && input.leftMouseDown) {
        this.bowCharge = Math.min(1.0, this.bowCharge + dt * 1.35);
      }
      if (this.isChargingBow && (input.consumeLeftRelease() || !input.leftMouseDown)) {
        this._fireArrow(tool, this.bowCharge);
        this.isChargingBow = false;
        this.bowCharge = 0;
        this.cooldownTimer = tool.cooldown;
      }
    } else {
      this.isChargingBow = false;
      this.bowCharge = 0;
      if (input.consumeLeftClick() && this.cooldownTimer <= 0) {
        this._performMeleeOrUtility(tool, interactables, onToast);
        this.cooldownTimer = tool.cooldown;
      }
    }

    // Actualizar flechas en vuelo y estado de apuntado de cámara
    this.player.isAimingBow = this.isChargingBow;
    this._updateProjectiles(dt, interactables, onToast);
  }

  _performMeleeOrUtility(tool, interactables, onToast) {
    this.player.triggerSwingAnimation();
    this.audio.playMelee(tool.id);

    const origin = this.player.getEyePosition();
    const aimDir = this.player.getAimDirection();
    const dmg = Math.round(tool.effectiveDamage * this.progression.getDamageMultiplier());

    // 1. Impacto contra enemigos en cono frontal
    let hitAny = false;
    for (const enemy of this.enemyManager.enemies) {
      if (enemy.dead) continue;
      const targetCenter = enemy.group.position.clone().add(new THREE.Vector3(0, enemy.height * 0.5, 0));
      const toEnemy = targetCenter.clone().sub(origin);
      const dist = toEnemy.length();
      if (dist <= tool.range + enemy.radius) {
        const dot = toEnemy.normalize().dot(aimDir);
        if (dot > 0.35 || dist < 1.8) {
          const kb = toEnemy.setY(0).normalize();
          this.enemyManager.damageEnemy(enemy, dmg, kb);
          hitAny = true;
        }
      }
    }

    // 2. Uso específico de herramientas sobre obstáculos/nodos cercanos
    if (interactables) {
      interactables.handleToolStrike(tool.id, origin, aimDir, tool.range + 0.6, dmg, onToast);
    }

    if (this.onToolActionFeedback) {
      this.onToolActionFeedback(tool.id, hitAny);
    }
  }

  _fireArrow(tool, charge) {
    if (this.inventory.arrows <= 0) return;
    this.inventory.arrows -= 1;
    this.player.triggerSwingAnimation();
    this.audio.playBowShoot();

    const origin = this.player.getEyePosition();
    const dir = this.player.getAimDirection();
    const speed = 24 + charge * 20;
    const damage = Math.round(tool.effectiveDamage * (0.65 + charge * 0.65) * this.progression.getDamageMultiplier());

    const arrowGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const mesh = new THREE.Mesh(arrowGeo, arrowMat);
    mesh.position.copy(origin).addScaledVector(dir, 0.7);
    mesh.lookAt(mesh.position.clone().add(dir));
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      velocity: dir.multiplyScalar(speed),
      damage,
      life: 2.6
    });
  }

  _updateProjectiles(dt, interactables, onToast) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.velocity.y -= 8.5 * dt; // gravedad leve de flecha
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.lookAt(p.mesh.position.clone().add(p.velocity));

      let remove = p.life <= 0;

      // Colisión contra enemigos
      if (!remove) {
        for (const enemy of this.enemyManager.enemies) {
          if (enemy.dead) continue;
          const center = enemy.group.position.clone().add(new THREE.Vector3(0, enemy.height * 0.55, 0));
          if (p.mesh.position.distanceTo(center) < enemy.radius + 0.45) {
            this.enemyManager.damageEnemy(enemy, p.damage, p.velocity.clone().setY(0).normalize());
            remove = true;
            break;
          }
        }
      }

      // Colisión contra dianas o cristales resonantes del nivel
      if (!remove && interactables) {
        if (interactables.handleArrowHit(p.mesh.position, p.damage, onToast)) {
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
