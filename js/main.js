/**
 * main.js
 * Punto de entrada del prototipo 3D "Ecos del Horizonte Magnético".
 * Orquesta Three.js, el bucle de juego, colisiones, combate, progresión,
 * niveles conectados narrativamente, interfaz y guardado en localStorage.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LEVELS_META } from './core/Constants.js';
import { AudioManager } from './core/AudioManager.js';
import { InputManager } from './core/InputManager.js';
import { SaveSystem } from './core/SaveSystem.js';
import { InventorySystem } from './player/InventorySystem.js';
import { ProgressionSystem } from './player/ProgressionSystem.js';
import { PlayerController } from './player/PlayerController.js';
import { ParticleSystem } from './world/ParticleSystem.js';
import { InteractablesManager } from './world/Interactables.js';
import { EnemyManager } from './combat/EnemyManager.js';
import { CombatSystem } from './combat/CombatSystem.js';
import { EnvironmentManager } from './world/EnvironmentManager.js';
import { LevelManager } from './world/LevelManager.js';
import { HUDManager } from './ui/HUDManager.js';
import { MenuManager } from './ui/MenuManager.js';

class GameApp {
  constructor() {
    this.container = document.getElementById('game-container');

    // Escena, cámara y renderizador con Tone Mapping cinematográfico
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 280);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    // Post-procesado con UnrealBloomPass para antorchas, fuego, luna y cristales
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.52, // intensidad
      0.42, // radio
      0.82  // umbral para iluminar solo luces y emisivos
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Sistemas principales
    this.audio = new AudioManager();
    this.input = new InputManager(this.renderer.domElement);
    this.inventory = new InventorySystem();
    this.progression = new ProgressionSystem();
    this.player = new PlayerController(this.scene, this.camera, this.input, this.progression, this.inventory, this.audio);
    this.particles = new ParticleSystem(this.scene);
    this.interactables = new InteractablesManager(this.scene, this.audio, this.particles);
    this.interactables.inventory = this.inventory;
    this.interactables.progression = this.progression;
    this.enemies = new EnemyManager(this.scene, this.audio, this.particles);
    this.combat = new CombatSystem(this.scene, this.player, this.inventory, this.progression, this.enemies, this.audio, this.particles);
    this.environment = new EnvironmentManager(this.scene);
    this.levels = new LevelManager(this.scene, this.interactables, this.enemies, this.particles, this.environment);
    this.hud = new HUDManager();

    this.player.onCinematicStateChange = (active, title) => {
      this.hud.setCinematicCaption(active, title);
    };

    // Estado de campaña
    this.isPlaying = false;
    this.isPaused = false;
    this.isGameOver = false;
    this.currentLevel = 0;
    this.unlockedMaxLevel = 0;
    this.enemiesDefeated = 0;

    this.menus = new MenuManager({
      onNewGame: () => this.startNewGame(),
      onContinueGame: () => this.continueFromSave(),
      onCloseModals: () => this.resumeGame(),
      onSaveGame: () => this.saveCurrentGame(),
      onLoadGame: () => this.continueFromSave(),
      onRestartLevel: () => this.loadCampaignLevel(this.currentLevel),
      onReturnTitle: () => this.returnToTitle(),
      onJumpToLevel: (idx) => this.loadCampaignLevel(idx),
      onUseMedkit: () => this.useMedkit(),
      onCraftRecipe: (id) => this.craftRecipe(id),
      onEndPrimary: () => this.handleEndPrimary(),
      getGameState: () => ({
        inventory: this.inventory,
        progression: this.progression,
        currentLevel: this.currentLevel
      })
    });

    this._wireCallbacks();
    this._bindHotbarClicks();
    window.addEventListener('resize', () => this._onResize());

    // Cargar nivel 1 de fondo en la pantalla de título para ambiente 3D inmediato
    this.levels.loadLevel(0, this.player, this.inventory);
    this.menus.showTitle();
    this.hud.setVisible(false);

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _wireCallbacks() {
    this.interactables.onObjectiveChange = (objs, pct) => {
      this.hud.updateObjectives(objs, pct);
    };

    this.interactables.onCampfireSave = (pos) => {
      this.player.checkpoint.set(pos.x, pos.y + 0.3, pos.z);
      this.saveCurrentGame(true);
    };

    this.interactables.onLevelExit = () => {
      if (this.currentLevel < LEVELS_META.length - 1) {
        const next = this.currentLevel + 1;
        this.unlockedMaxLevel = Math.max(this.unlockedMaxLevel, next);
        this.loadCampaignLevel(next);
        this.saveCurrentGame(true);
        this.hud.showToast(`Avanzaste a ${LEVELS_META[next].name}. Progreso guardado.`, 'good');
      } else {
        // Victoria final tras escapar en el Nivel 5
        this.interactables.completeObjective('l5_escape');
        this.isPaused = true;
        this.input.gameplayEnabled = false;
        this.input.exitPointerLock();
        const stats = `
          Explorador Nivel: <b>${this.progression.level}</b><br/>
          Enemigos derrotados: <b>${this.enemiesDefeated}</b><br/>
          Reliquias encontradas: <b>${this.inventory.relicsCollectedIds.length}/5</b>
        `;
        this.menus.showEndScreen(true, stats);
      }
    };

    this.enemies.onEnemyKilled = (enemy) => {
      this.enemiesDefeated += 1;
      const xpRes = this.progression.addXp(enemy.xp);
      this.hud.showToast(`${enemy.name} derrotado (+${xpRes.gained} XP)`, 'xp');
      if (xpRes.leveledUp) {
        this.audio.playLevelUp();
        this.hud.showToast(`¡SUBIDA DE NIVEL! Explorador Nivel ${xpRes.newLevel} (+1 Punto de Habilidad)`, 'xp');
      }
      if (enemy._onDeathHook) enemy._onDeathHook();
    };

    this.enemies.onPlayerHit = (damage) => {
      if (this.isGameOver || this.isPaused) return;
      const dead = this.progression.takeDamage(damage);
      this.audio.playPlayerHurt();
      this.hud.flashDamage();
      if (dead) {
        this.triggerGameOver();
      }
    };
  }

  _bindHotbarClicks() {
    document.querySelectorAll('.hotbar-slot[data-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        if (!this.isPlaying || this.isPaused) return;
        const slot = Number(el.dataset.slot);
        if (slot === 6) this.useMedkit();
        else this.equipWeaponSlot(slot);
      });
    });
  }

  startNewGame() {
    this.audio.unlock();
    this.inventory.reset();
    this.progression.reset();
    this.enemiesDefeated = 0;
    this.unlockedMaxLevel = 0;
    this.loadCampaignLevel(0);
  }

  continueFromSave() {
    const data = SaveSystem.load();
    if (!data) {
      this.hud.showToast('No existe ninguna partida guardada.', 'warn');
      return;
    }
    this.audio.unlock();
    this.inventory.deserialize(data.inventory);
    this.progression.deserialize(data.progression);
    this.enemiesDefeated = data.enemiesDefeated ?? 0;
    this.unlockedMaxLevel = data.unlockedMaxLevel ?? (data.currentLevel || 0);
    const targetLevel = data.currentLevel ?? 0;

    this.loadCampaignLevel(targetLevel);
    if (data.playerPos) {
      this.player.setPosition(data.playerPos.x, data.playerPos.y, data.playerPos.z, data.playerPos.yaw || 0);
    }
    this.hud.showToast('Partida cargada desde almacenamiento local.', 'good');
  }

  loadCampaignLevel(index) {
    this.currentLevel = index;
    this.unlockedMaxLevel = Math.max(this.unlockedMaxLevel, index);
    this.isGameOver = false;
    this.isPlaying = true;
    this.isPaused = false;

    this.combat.clearProjectiles();
    const meta = this.levels.loadLevel(index, this.player, this.inventory);
    this.progression.hp = Math.max(this.progression.hp, Math.round(this.progression.maxHp * 0.5));
    if (this.progression.hp <= 0) this.progression.hp = this.progression.maxHp;

    this.hud.setZoneInfo(meta);
    this.hud.setVisible(true);
    this.hud.hideTutorial();
    this.menus.hideAll();
    this.input.gameplayEnabled = true;

    this.hud.showToast(`${meta.tag}: ${meta.name}`, 'info');
  }

  saveCurrentGame(silent = false) {
    const ok = SaveSystem.save({
      currentLevel: this.currentLevel,
      unlockedMaxLevel: this.unlockedMaxLevel,
      enemiesDefeated: this.enemiesDefeated,
      playerPos: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: this.player.yaw
      },
      inventory: this.inventory.serialize(),
      progression: this.progression.serialize()
    });
    if (ok) {
      this.menus.refreshTitleSaveState();
      if (!silent) this.hud.showToast('Progreso guardado en almacenamiento local.', 'good');
    }
  }

  resumeGame() {
    if (!this.isPlaying || this.isGameOver) return;
    this.isPaused = false;
    this.menus.hideAll();
    this.input.gameplayEnabled = true;
    this.input.requestPointerLock();
  }

  returnToTitle() {
    this.isPlaying = false;
    this.isPaused = false;
    this.input.gameplayEnabled = false;
    this.input.exitPointerLock();
    this.hud.setVisible(false);
    this.menus.showTitle();
  }

  triggerGameOver() {
    this.isGameOver = true;
    this.isPaused = true;
    this.input.gameplayEnabled = false;
    this.input.exitPointerLock();
    const stats = `
      Sector alcanzado: <b>${LEVELS_META[this.currentLevel].name}</b><br/>
      Explorador Nivel: <b>${this.progression.level}</b> · Enemigos derrotados: <b>${this.enemiesDefeated}</b>
    `;
    this.menus.showEndScreen(false, stats);
  }

  handleEndPrimary() {
    if (this.isGameOver) {
      this.progression.hp = this.progression.maxHp;
      this.loadCampaignLevel(this.currentLevel);
    } else {
      this.startNewGame();
    }
  }

  equipWeaponSlot(slot) {
    const ok = this.inventory.equipSlot(slot);
    if (!ok) {
      this.hud.showToast('Herramienta aún no desbloqueada. Explora o fabrícala en [I].', 'warn');
    }
  }

  useMedkit() {
    if (this.inventory.medkits <= 0) {
      this.hud.showToast('No tienes botiquines. Fabrica uno en [I] con Hierbas y Fibras.', 'warn');
      return;
    }
    if (this.progression.hp >= this.progression.maxHp) {
      this.hud.showToast('Tu salud ya está al máximo.', 'info');
      return;
    }
    this.inventory.medkits -= 1;
    const healed = this.progression.heal(45);
    this.audio.playHeal();
    this.hud.flashHeal();
    this.hud.showToast(`Botiquín usado (+${healed} PS).`, 'good');
  }

  craftRecipe(recipeId) {
    const res = this.inventory.craft(recipeId);
    if (res.ok) {
      this.audio.playPickup();
      this.hud.showToast(res.message, 'good');
    } else {
      this.hud.showToast(res.message, 'warn');
    }
  }

  _handleShortcuts() {
    // Pausa (ESC o P)
    if (this.input.consumeJustPressed('Escape') || this.input.consumeJustPressed('KeyP')) {
      if (this.menus.isAnyModalOpen() && !this.isGameOver) {
        this.resumeGame();
      } else if (this.isPlaying && !this.isGameOver) {
        this.isPaused = true;
        this.input.gameplayEnabled = false;
        this.input.exitPointerLock();
        this.menus.openPause(this.unlockedMaxLevel, this.currentLevel);
      }
      return;
    }

    // Inventario / Habilidades (I o Tab)
    if (this.input.consumeJustPressed('KeyI') || this.input.consumeJustPressed('Tab')) {
      if (!this.isPlaying || this.isGameOver) return;
      if (!this.menus.inventoryModal.classList.contains('hidden')) {
        this.resumeGame();
      } else {
        this.isPaused = true;
        this.input.gameplayEnabled = false;
        this.input.exitPointerLock();
        this.menus.openInventory();
      }
      return;
    }

    if (!this.isPlaying || this.isPaused) return;

    // Cambio entre 1ª y 3ª persona (C)
    if (this.input.consumeJustPressed('KeyC')) {
      const fp = this.player.toggleCameraView();
      this.hud.showToast(fp ? 'Vista en Primera Persona' : 'Vista en Tercera Persona', 'info');
    }

    // Interactuar (E)
    if (this.input.consumeJustPressed('KeyE')) {
      this.interactables.interact(
        this.player.position,
        this.inventory,
        this.progression,
        (msg, kind) => this.hud.showToast(msg, kind)
      );
    }

    // Cambio rápido de herramientas (1-5) y Botiquín (6 / Q)
    for (let s = 1; s <= 5; s++) {
      if (this.input.consumeJustPressed(`Digit${s}`)) {
        this.equipWeaponSlot(s);
      }
    }
    if (this.input.consumeJustPressed('Digit6') || this.input.consumeJustPressed('KeyQ')) {
      this.useMedkit();
    }
  }

  _checkTutorialTriggers() {
    for (const trig of this.levels.tutorialTriggers) {
      if (trig.triggered) continue;
      if (this.player.position.distanceTo(trig.pos) <= trig.radius) {
        trig.triggered = true;
        this.hud.showTutorial(trig.title, trig.text, trig.hint, 13);
      }
    }
    for (const cTrig of this.levels.cinematicTriggers) {
      if (cTrig.triggered) continue;
      if (this.player.position.distanceTo(cTrig.pos) <= cTrig.radius) {
        cTrig.triggered = true;
        this.player.triggerCinematicLook(cTrig.target, cTrig.title, cTrig.duration);
      }
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    const timeSec = now * 0.001;
    this.lastTime = now;

    this._handleShortcuts();

    if (this.isPlaying && !this.isPaused) {
      const ctx = this.levels.getContext();
      this.player.update(dt, ctx);
      this.combat.update(dt, this.input, this.interactables, (msg, kind) => this.hud.showToast(msg, kind));
      this.enemies.update(dt, this.player, ctx.colliders);
      this.interactables.update(dt);
      this.particles.update(dt, this.player.position);
      this.environment.update(dt, this.player.position);
      this.levels.update(timeSec);
      this._checkTutorialTriggers();

      const nearest = this.interactables.findNearestInteractable(this.player.position);
      const boss = this.enemies.getBoss();
      this.hud.update(dt, this.player, this.inventory, this.progression, this.combat, nearest, boss, ctx.objectiveTargetPos);

      if (this.progression.hp <= 0 && !this.isGameOver) {
        this.triggerGameOver();
      }
    } else if (!this.isPlaying) {
      // Rotación cinematográfica de cámara en pantalla de título
      const angle = now * 0.00018;
      this.camera.position.set(Math.sin(angle) * 20, 8.5, Math.cos(angle) * 20);
      this.camera.lookAt(0, 2, -16);
      this.environment.update(dt, new THREE.Vector3(0, 0, -10));
      this.levels.update(timeSec);
    }

    this.input.endFrame();
    this.composer.render();
    requestAnimationFrame((t) => this._loop(t));
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.composer.setSize(window.innerWidth, window.innerHeight);
    if (this.bloomPass) {
      this.bloomPass.setSize(window.innerWidth, window.innerHeight);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
