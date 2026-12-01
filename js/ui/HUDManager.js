/**
 * HUDManager.js
 * Sincroniza la interfaz en partida: salud, resistencia, XP, barra rápida 1-6,
 * brújula direccional, objetivos, tutorial interactivo, barra de jefe y toasts.
 */

import { SLOT_TO_TOOL } from '../core/Constants.js';

export class HUDManager {
  constructor() {
    this.hudEl = document.getElementById('hud');
    this.zoneTagEl = document.getElementById('zone-level-tag');
    this.zoneNameEl = document.getElementById('zone-name');
    this.camModeEl = document.getElementById('camera-mode-label');
    this.compassPinEl = document.getElementById('compass-objective-pin');

    this.progressPctEl = document.getElementById('level-progress-pct');
    this.progressFillEl = document.getElementById('level-progress-fill');
    this.objectivesListEl = document.getElementById('objectives-list');
    this.relicCountEl = document.getElementById('relic-count');

    this.tutorialBoxEl = document.getElementById('tutorial-box');
    this.tutorialTitleEl = document.getElementById('tutorial-title');
    this.tutorialTextEl = document.getElementById('tutorial-text');
    this.tutorialHintEl = document.getElementById('tutorial-hint');
    this.tutorialHideTimer = 0;

    this.bossBarEl = document.getElementById('boss-bar-container');
    this.bossHpFillEl = document.getElementById('boss-hp-fill');
    this.bossPhaseEl = document.getElementById('boss-phase-text');

    this.bowRingEl = document.getElementById('bow-charge-ring');
    this.interactPromptEl = document.getElementById('interact-prompt');
    this.interactLabelEl = document.getElementById('interact-label');

    this.badgeCrouch = document.getElementById('badge-crouch');
    this.badgeClimb = document.getElementById('badge-climb');
    this.badgeSprint = document.getElementById('badge-sprint');

    this.hudLevelEl = document.getElementById('hud-level');
    this.hpFillEl = document.getElementById('hud-hp-fill');
    this.hpTextEl = document.getElementById('hud-hp-text');
    this.stamFillEl = document.getElementById('hud-stam-fill');
    this.stamTextEl = document.getElementById('hud-stam-text');
    this.xpFillEl = document.getElementById('hud-xp-fill');
    this.xpTextEl = document.getElementById('hud-xp-text');

    this.arrowsCountEl = document.getElementById('slot-arrows-count');
    this.medkitCountEl = document.getElementById('slot-medkit-count');
    this.slotEls = Array.from(document.querySelectorAll('.hotbar-slot[data-slot]'));

    this.toastContainer = document.getElementById('toast-container');
    this.damageFlashEl = document.getElementById('damage-flash');
    this.healFlashEl = document.getElementById('heal-flash');
    this.cinematicCaptionEl = document.getElementById('cinematic-caption');
    this.cinematicTitleEl = document.getElementById('cinematic-title');
  }

  setCinematicCaption(visible, title = '') {
    if (!this.cinematicCaptionEl) return;
    this.cinematicCaptionEl.classList.toggle('hidden', !visible);
    if (title) this.cinematicTitleEl.textContent = title;
  }

  setVisible(visible) {
    this.hudEl.classList.toggle('hidden', !visible);
  }

  setZoneInfo(meta) {
    this.zoneTagEl.textContent = meta.tag;
    this.zoneNameEl.textContent = meta.name;
  }

  updateObjectives(objectives, pct) {
    this.progressPctEl.textContent = `${pct}%`;
    this.progressFillEl.style.width = `${pct}%`;
    this.objectivesListEl.innerHTML = '';

    for (const obj of objectives) {
      const li = document.createElement('li');
      if (obj.done) li.classList.add('done');
      if (obj.secondary) li.classList.add('secondary');
      const prefix = obj.done ? '✓' : obj.secondary ? '◇' : '◆';
      li.textContent = `${prefix} ${obj.text}`;
      this.objectivesListEl.appendChild(li);
    }
  }

  showTutorial(title, text, hint, duration = 12) {
    this.tutorialTitleEl.textContent = title;
    this.tutorialTextEl.textContent = text;
    this.tutorialHintEl.textContent = hint;
    this.tutorialBoxEl.classList.remove('hidden');
    this.tutorialHideTimer = duration;
  }

  hideTutorial() {
    this.tutorialBoxEl.classList.add('hidden');
    this.tutorialHideTimer = 0;
  }

  showToast(message, kind = 'info') {
    const div = document.createElement('div');
    div.className = `toast ${kind}`;
    div.textContent = message;
    this.toastContainer.appendChild(div);
    setTimeout(() => {
      div.remove();
    }, 3400);
  }

  flashDamage() {
    this.damageFlashEl.style.opacity = '1';
    setTimeout(() => {
      this.damageFlashEl.style.opacity = '0';
    }, 180);
  }

  flashHeal() {
    this.healFlashEl.style.opacity = '1';
    setTimeout(() => {
      this.healFlashEl.style.opacity = '0';
    }, 220);
  }

  update(dt, player, inventory, progression, combat, nearestInteractable, boss, targetPos) {
    if (this.tutorialHideTimer > 0) {
      this.tutorialHideTimer -= dt;
      if (this.tutorialHideTimer <= 0) {
        this.hideTutorial();
      }
    }

    // Vista 1ª vs 3ª persona
    this.camModeEl.textContent = player.firstPerson ? '1ª PERSONA [C]' : '3ª PERSONA [C]';

    // Brújula hacia objetivo principal
    if (targetPos) {
      const dx = targetPos.x - player.position.x;
      const dz = targetPos.z - player.position.z;
      const targetAngle = Math.atan2(-dx, -dz);
      let diff = targetAngle - player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const clamped = Math.max(-1.2, Math.min(1.2, diff));
      const pct = 50 - (clamped / 1.2) * 44;
      this.compassPinEl.style.left = `${pct}%`;
    }

    // Vitales
    this.hudLevelEl.textContent = progression.level;
    const hpPct = (progression.hp / progression.maxHp) * 100;
    this.hpFillEl.style.width = `${hpPct}%`;
    this.hpTextEl.textContent = `${Math.ceil(progression.hp)}/${progression.maxHp}`;

    const stamPct = (progression.stamina / progression.maxStamina) * 100;
    this.stamFillEl.style.width = `${stamPct}%`;
    this.stamTextEl.textContent = `${Math.round(stamPct)}%`;

    const xpPct = (progression.xp / progression.xpToNext) * 100;
    this.xpFillEl.style.width = `${xpPct}%`;
    this.xpTextEl.textContent = `${progression.xp}/${progression.xpToNext}`;

    // Reliquias
    this.relicCountEl.textContent = `${inventory.relicsCollectedIds.length}/5`;

    // Hotbar
    this.arrowsCountEl.textContent = inventory.arrows;
    this.medkitCountEl.textContent = inventory.medkits;
    for (const slotEl of this.slotEls) {
      const s = Number(slotEl.dataset.slot);
      if (s === 6) continue;
      const toolId = SLOT_TO_TOOL[s];
      const unlocked = inventory.isToolUnlocked(toolId);
      slotEl.classList.toggle('locked', !unlocked);
      slotEl.classList.toggle('active', unlocked && inventory.activeSlot === s);
    }

    // Estados de movimiento
    this.badgeCrouch.classList.toggle('hidden', !player.isCrouching);
    this.badgeClimb.classList.toggle('hidden', !player.isClimbing);
    this.badgeSprint.classList.toggle('hidden', !player.isSprinting);

    // Anillo de carga del arco
    if (combat.isChargingBow) {
      this.bowRingEl.style.borderColor = 'rgba(245, 158, 11, 0.95)';
      this.bowRingEl.style.transform = `scale(${1.5 - combat.bowCharge * 0.7})`;
    } else {
      this.bowRingEl.style.borderColor = 'rgba(245, 158, 11, 0)';
      this.bowRingEl.style.transform = 'scale(1.4)';
    }

    // Prompt de interacción
    if (nearestInteractable) {
      this.interactPromptEl.classList.remove('hidden');
      this.interactLabelEl.textContent = nearestInteractable.label;
    } else {
      this.interactPromptEl.classList.add('hidden');
    }

    // Barra del Jefe Final
    if (boss) {
      this.bossBarEl.classList.remove('hidden');
      this.bossHpFillEl.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
      this.bossPhaseEl.textContent = boss.shielded
        ? 'Fase 1 — Escudo activo: destruye los 3 cristales resonantes con Arco [3] o Pico [5]'
        : 'Fase 2 — ¡Escudo destruido! Ataca al Coloso y salta sus ondas magnéticas';
    } else {
      this.bossBarEl.classList.add('hidden');
    }
  }
}
