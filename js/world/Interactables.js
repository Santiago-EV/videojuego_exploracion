/**
 * Interactables.js
 * Administra objetos interactivos del mundo: nodos de recursos, herramientas,
 * reliquias secundarias, hogueras de guardado/curación, braseros, barreras
 * quemables/rompibles, dianas para arco, cristales resonantes y portales de nivel.
 */

import * as THREE from 'three';
import { RESOURCES, TOOLS } from '../core/Constants.js';

export class InteractablesManager {
  constructor(scene, audio, particles) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.items = [];
    this.objectives = [];
    this.onObjectiveChange = null;
    this.onCampfireSave = null;
    this.onLevelExit = null;
    this.onBossCrystalBroken = null;
    this.onRelicCollected = null;
  }

  clear() {
    for (const item of this.items) {
      if (item.mesh) this.scene.remove(item.mesh);
    }
    this.items = [];
    this.objectives = [];
  }

  setObjectives(objs) {
    this.objectives = objs.map((o) => ({ ...o, done: Boolean(o.done) }));
    this._emitObjectives();
  }

  completeObjective(id) {
    const obj = this.objectives.find((o) => o.id === id);
    if (obj && !obj.done) {
      obj.done = true;
      this._emitObjectives();
      return true;
    }
    return false;
  }

  areMainObjectivesDone() {
    return this.objectives.filter((o) => !o.secondary && !o.isExitStep).every((o) => o.done);
  }

  getLevelProgressPercent() {
    const mains = this.objectives.filter((o) => !o.secondary && !o.isExitStep);
    if (!mains.length) return 100;
    const doneCount = mains.filter((o) => o.done).length;
    return Math.round((doneCount / mains.length) * 100);
  }

  _emitObjectives() {
    if (this.onObjectiveChange) {
      this.onObjectiveChange(this.objectives, this.getLevelProgressPercent());
    }
  }

  /** Nodo recolectable: madera, piedra, hierbas, fibras, chatarra, cristal */
  addResourceNode(resId, x, y, z, amount = 2, customLabel = null) {
    const res = RESOURCES[resId] || RESOURCES.wood;
    const colorMap = {
      wood: 0x7c4a25,
      stone: 0x64748b,
      herbs: 0x22c55e,
      fiber: 0xa3e635,
      salvage: 0xd97706,
      crystal: 0x22d3ee
    };

    const geo =
      resId === 'crystal'
        ? new THREE.OctahedronGeometry(0.42, 0)
        : resId === 'herbs'
          ? new THREE.DodecahedronGeometry(0.36, 0)
          : new THREE.BoxGeometry(0.62, 0.45, 0.55);

    const mat = new THREE.MeshStandardMaterial({
      color: colorMap[resId] || 0x94a3b8,
      emissive: resId === 'crystal' ? 0x0891b2 : 0x000000,
      emissiveIntensity: resId === 'crystal' ? 0.65 : 0,
      roughness: 0.65
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.35, z);
    mesh.castShadow = true;
    this.scene.add(mesh);

    this.items.push({
      kind: 'resource',
      resId,
      amount,
      mesh,
      pos: new THREE.Vector3(x, y + 0.35, z),
      radius: 2.3,
      label: customLabel || `Recolectar ${res.name} (+${amount})`,
      consumed: false
    });
  }

  /** Caja o alijo de herramienta/arma/flechas/botiquín */
  addToolPickup(toolId, x, y, z, objectiveId = null, bonusArrows = 0) {
    const tool = TOOLS[toolId];
    const group = new THREE.Group();
    group.position.set(x, y + 0.45, z);

    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.5, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    crate.castShadow = true;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    beacon.position.y = 0.65;
    const light = new THREE.PointLight(0xf59e0b, 1.2, 6);
    light.position.y = 0.7;
    group.add(crate, beacon, light);
    this.scene.add(group);

    this.items.push({
      kind: 'tool',
      toolId,
      bonusArrows,
      objectiveId,
      mesh: group,
      spinTarget: beacon,
      pos: new THREE.Vector3(x, y + 0.45, z),
      radius: 2.4,
      label: `Recoger ${tool.name}`,
      consumed: false
    });
  }

  addSupplyPickup(kind, amount, x, y, z) {
    const color = kind === 'medkits' ? 0x22c55e : 0xfacc15;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.36, 0.45),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25 })
    );
    mesh.position.set(x, y + 0.35, z);
    this.scene.add(mesh);

    this.items.push({
      kind: 'supply',
      supplyType: kind,
      amount,
      mesh,
      pos: new THREE.Vector3(x, y + 0.35, z),
      radius: 2.2,
      label: kind === 'medkits' ? `Botiquín (+${amount})` : `Carcaj de Flechas (+${amount})`,
      consumed: false
    });
  }

  /** Reliquia secundaria coleccionable con brillo Bloom */
  addRelic(relicId, name, x, y, z, objectiveId = null) {
    const group = new THREE.Group();
    group.position.set(x, y + 0.85, z);

    const mesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.28, 0.085, 48, 8),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.0,
        metalness: 0.6,
        roughness: 0.15
      })
    );
    const light = new THREE.PointLight(0x38bdf8, 1.8, 9);
    group.add(mesh, light);
    this.scene.add(group);

    this.items.push({
      kind: 'relic',
      relicId,
      objectiveId,
      mesh: group,
      spinTarget: mesh,
      pos: new THREE.Vector3(x, y + 0.85, z),
      radius: 2.3,
      label: `Examinar reliquia: ${name}`,
      consumed: false
    });
  }

  /** Cofre de tesoro o alijo de expedición con tapa abatible */
  addChest(x, y, z, rewards = { salvage: 3, herbs: 2, medkits: 1 }, label = 'Abrir cofre antiguo [E]') {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.75, roughness: 0.35 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.55, 0.7), woodMat);
    base.position.y = 0.275;
    base.castShadow = true;

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.55, -0.35);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.25, 0.72), brassMat);
    lid.position.set(0, 0.125, 0.35);
    lid.castShadow = true;
    lidPivot.add(lid);

    const glow = new THREE.PointLight(0xf59e0b, 1.3, 7);
    glow.position.y = 0.7;
    group.add(base, lidPivot, glow);
    this.scene.add(group);

    this.items.push({
      kind: 'chest',
      rewards,
      lidPivot,
      glow,
      mesh: group,
      pos: new THREE.Vector3(x, y + 0.5, z),
      radius: 2.4,
      label,
      consumed: false,
      opening: false
    });
  }

  /** Mecanismo secreto antiguo (pedestal rúnico interactuable) */
  addSecretMechanism(x, y, z, label = 'Activar mecanismo rúnico [E]', onActivated = null) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.6, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    ped.position.y = 0.55;
    ped.castShadow = true;

    const rune = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.8
      })
    );
    rune.position.y = 1.45;
    const light = new THREE.PointLight(0x22d3ee, 1.6, 9);
    light.position.y = 1.5;

    group.add(ped, rune, light);
    this.scene.add(group);

    this.items.push({
      kind: 'mechanism',
      rune,
      light,
      onActivated,
      mesh: group,
      spinTarget: rune,
      pos: new THREE.Vector3(x, y + 1.0, z),
      radius: 2.5,
      label,
      consumed: false
    });
  }

  /** Puerta de piedra antigua que se abre al completar mecanismos o puzles */
  addAncientDoor(x, y, z, w, h, d, colliders) {
    const group = new THREE.Group();
    group.position.set(x, y + h / 2, z);

    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.85 })
    );
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;

    const runeBar = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.7, 0.22, d + 0.12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.8 })
    );
    group.add(doorMesh, runeBar);
    this.scene.add(group);

    const box = new THREE.Box3().setFromObject(group);
    colliders.push(box);

    const doorObj = {
      kind: 'ancientDoor',
      mesh: group,
      runeMat: runeBar.material,
      colliderBox: box,
      collidersRef: colliders,
      isOpen: false,
      targetY: y - h,
      pos: new THREE.Vector3(x, y + h / 2, z),
      radius: 0, // No se activa con [E] directo
      consumed: true,
      open: () => {
        if (doorObj.isOpen) return;
        doorObj.isOpen = true;
        const idx = colliders.indexOf(box);
        if (idx >= 0) colliders.splice(idx, 1);
        runeBar.material.color.setHex(0xf59e0b);
        runeBar.material.emissive.setHex(0xf59e0b);
        this.audio.playPuzzleSolved();
        this.particles.spawnBurst(doorObj.pos, 0x38bdf8, 22);
      }
    };
    this.items.push(doorObj);
    return doorObj;
  }

  /** Objeto destructible (caja de suministros o vasija antigua) */
  addDestructible(kind, x, y, z, colliders, drop = { resId: 'salvage', amount: 2 }) {
    const isUrn = kind === 'urn';
    const mesh = new THREE.Mesh(
      isUrn ? new THREE.CylinderGeometry(0.28, 0.36, 0.85, 8) : new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({
        color: isUrn ? 0x9a4c32 : 0x7c4f2b,
        roughness: 0.82
      })
    );
    mesh.position.set(x, y + (isUrn ? 0.425 : 0.45), z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const box = new THREE.Box3().setFromObject(mesh);
    colliders.push(box);

    this.items.push({
      kind: 'destructible',
      destructibleType: kind,
      drop,
      mesh,
      colliderBox: box,
      collidersRef: colliders,
      pos: new THREE.Vector3(x, y + 0.45, z),
      radius: 0, // Se rompe golpeando
      consumed: false
    });
  }

  /** Hoguera de campamento: cura salud, fija punto de control y guarda progreso */
  addCampfire(x, y, z, objectiveId = null, startLit = false) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const logGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6);
    const logMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(logGeo, logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 3;
      log.position.y = 0.08;
      group.add(log);
    }

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.72, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    flame.position.y = 0.42;
    flame.visible = startLit;

    const light = new THREE.PointLight(0xff7b29, startLit ? 3.2 : 0, 14);
    light.position.y = 0.8;
    group.add(flame, light);
    this.scene.add(group);

    this.items.push({
      kind: 'campfire',
      lit: startLit,
      flame,
      light,
      objectiveId,
      mesh: group,
      pos: new THREE.Vector3(x, y + 0.5, z),
      radius: 2.8,
      label: startLit ? 'Hoguera: Descansar y Guardar [E]' : 'Encender hoguera y Guardar [E]',
      consumed: false
    });
  }

  /** Brasero antiguo para puzles (se enciende con Antorcha) */
  addBrazier(x, y, z, onLitCallback) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.35, 1.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
    );
    bowl.position.y = 0.5;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.75, 8),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    flame.position.y = 1.25;
    flame.visible = false;
    const light = new THREE.PointLight(0xff9f1c, 0, 12);
    light.position.y = 1.4;
    group.add(bowl, flame, light);
    this.scene.add(group);

    this.items.push({
      kind: 'brazier',
      lit: false,
      flame,
      light,
      onLitCallback,
      mesh: group,
      pos: new THREE.Vector3(x, y + 0.9, z),
      radius: 2.8,
      label: 'Encender brasero (requiere Antorcha [4])',
      consumed: false
    });
  }

  /** Barrera destructible (zarzas -> Antorcha, muro agrietado -> Pico) */
  addObstacle(type, x, y, z, w, h, d, colliders, onCleared = null) {
    const isThorns = type === 'thorns';
    const group = new THREE.Group();
    group.position.set(x, y + h / 2, z);

    if (isThorns) {
      const thornMat = new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.94 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4b26, roughness: 0.9 });
      const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), thornMat);
      core.castShadow = true;
      group.add(core);
      for (let i = 0; i < 8; i++) {
        const br = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), i % 2 === 0 ? thornMat : leafMat);
        br.position.set((Math.random() - 0.5) * w * 0.9, (Math.random() - 0.5) * h * 0.7, (Math.random() - 0.5) * d * 0.9);
        group.add(br);
      }
    } else {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.9 });
      const crackGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rockMat);
      core.castShadow = true;
      group.add(core);
      const fissure = new THREE.Mesh(new THREE.BoxGeometry(w * 0.75, 0.14, d + 0.08), crackGlow);
      fissure.rotation.z = 0.25;
      group.add(fissure);
    }

    this.scene.add(group);
    const box = new THREE.Box3().setFromObject(group);
    colliders.push(box);

    this.items.push({
      kind: 'obstacle',
      obstacleType: type, // 'thorns' | 'crackedWall'
      requiredTool: isThorns ? 'torch' : 'pickaxe',
      mesh: group,
      colliderBox: box,
      collidersRef: colliders,
      onCleared,
      pos: new THREE.Vector3(x, y + h / 2, z),
      radius: Math.max(w, d) * 0.7 + 1.8,
      label: isThorns ? 'Maleza densa — Quema con Antorcha [4] (Clic Izq)' : 'Muro agrietado — Rompe con Pico [5] (Clic Izq)',
      consumed: false
    });
  }

  /** Diana antigua o cristal resonante (disparo de Arco [3] o golpe de Pico [5]) */
  addTargetCrystal(x, y, z, isBossPylon = false, onDestroyed = null) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 1.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    );
    pillar.position.y = 0.9;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: isBossPylon ? 0x22d3ee : 0xfbbf24,
        emissive: isBossPylon ? 0x06b6d4 : 0xf59e0b,
        emissiveIntensity: 2.1
      })
    );
    crystal.position.y = 2.35;

    const light = new THREE.PointLight(isBossPylon ? 0x22d3ee : 0xf59e0b, 1.8, 9);
    light.position.y = 2.4;

    group.add(pillar, crystal, light);
    this.scene.add(group);

    this.items.push({
      kind: 'targetCrystal',
      isBossPylon,
      crystal,
      light,
      onDestroyed,
      mesh: group,
      pos: new THREE.Vector3(x, y + 2.35, z),
      radius: 3.0,
      label: isBossPylon ? 'Cristal del Coloso — Dispara con Arco [3] o golpea con Pico [5]' : 'Sello antiguo — Activa con Arco [3]',
      consumed: false
    });
  }

  /** Portal o salida al siguiente nivel */
  addLevelPortal(x, y, z, labelText = 'Avanzar al siguiente sector [E]') {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.14, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.0
      })
    );
    ring.position.y = 1.6;
    const light = new THREE.PointLight(0x38bdf8, 2.2, 12);
    light.position.y = 1.6;
    group.add(ring, light);
    this.scene.add(group);

    this.items.push({
      kind: 'portal',
      ring,
      mesh: group,
      pos: new THREE.Vector3(x, y + 1.4, z),
      radius: 3.0,
      label: labelText,
      consumed: false
    });
  }

  findNearestInteractable(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.items) {
      if (item.consumed) continue;
      const d = playerPos.distanceTo(item.pos);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  interact(playerPos, inventory, progression, onToast) {
    const item = this.findNearestInteractable(playerPos);
    if (!item) return false;

    if (item.kind === 'resource') {
      item.consumed = true;
      this.scene.remove(item.mesh);
      const bonus = Math.random() < progression.getDoubleHarvestChance() ? 1 : 0;
      const total = item.amount + bonus;
      inventory.addResource(item.resId, total);
      const resName = RESOURCES[item.resId]?.name || item.resId;
      this.audio.playPickup();
      this.particles.spawnBurst(item.pos, 0x22c55e, 10);
      const xpRes = progression.addXp(12);
      this.completeObjective('l1_gather');
      onToast(`+${total} ${resName} (+${xpRes.gained} XP)`, 'good');
      if (xpRes.leveledUp) this._announceLevelUp(xpRes.newLevel, onToast);
      return true;
    }

    if (item.kind === 'tool') {
      item.consumed = true;
      this.scene.remove(item.mesh);
      inventory.unlockTool(item.toolId, item.bonusArrows || 0);
      this.audio.playPuzzleSolved();
      this.particles.spawnBurst(item.pos, 0xfbbf24, 16);
      if (item.objectiveId) this.completeObjective(item.objectiveId);
      const xpRes = progression.addXp(25);
      onToast(`¡Herramienta obtenida: ${TOOLS[item.toolId].name}!`, 'good');
      if (xpRes.leveledUp) this._announceLevelUp(xpRes.newLevel, onToast);
      return true;
    }

    if (item.kind === 'supply') {
      item.consumed = true;
      this.scene.remove(item.mesh);
      if (item.supplyType === 'medkits') inventory.medkits += item.amount;
      if (item.supplyType === 'arrows') inventory.arrows += item.amount;
      this.audio.playPickup();
      onToast(`${item.label}`, 'good');
      return true;
    }

    if (item.kind === 'relic') {
      item.consumed = true;
      this.scene.remove(item.mesh);
      if (!inventory.relicsCollectedIds.includes(item.relicId)) {
        inventory.relicsCollectedIds.push(item.relicId);
      }
      if (item.objectiveId) this.completeObjective(item.objectiveId);
      const xpRes = progression.addXp(45);
      this.audio.playPuzzleSolved();
      this.particles.spawnBurst(item.pos, 0x38bdf8, 16);
      onToast(`Reliquia descubierta (+${xpRes.gained} XP)`, 'xp');
      if (xpRes.leveledUp) this._announceLevelUp(xpRes.newLevel, onToast);
      if (this.onRelicCollected) this.onRelicCollected(item.relicId);
      return true;
    }

    if (item.kind === 'campfire') {
      item.lit = true;
      item.flame.visible = true;
      item.light.intensity = 3.2;
      item.label = 'Hoguera: Descansar y Guardar [E]';
      if (item.objectiveId) this.completeObjective(item.objectiveId);
      progression.hp = progression.maxHp;
      progression.stamina = progression.maxStamina;
      this.audio.playHeal();
      if (this.onCampfireSave) this.onCampfireSave(item.pos);
      onToast('Hoguera encendida: Salud restaurada y progreso guardado.', 'good');
      return true;
    }

    if (item.kind === 'brazier') {
      if (inventory.getActiveToolId() !== 'torch') {
        onToast('Equipa la Antorcha [Tecla 4] para encender este brasero.', 'warn');
        return false;
      }
      this._lightBrazier(item, onToast);
      return true;
    }

    if (item.kind === 'portal') {
      if (!this.areMainObjectivesDone()) {
        onToast('Completa todos los objetivos principales antes de avanzar.', 'warn');
        return false;
      }
      this.audio.playPuzzleSolved();
      if (this.onLevelExit) this.onLevelExit();
      return true;
    }

    if (item.kind === 'chest') {
      item.consumed = true;
      item.opening = true;
      if (item.glow) item.glow.intensity = 2.4;
      const gainedParts = [];
      for (const [key, qty] of Object.entries(item.rewards || {})) {
        if (key === 'medkits') {
          inventory.medkits += qty;
          gainedParts.push(`+${qty} Botiquín`);
        } else if (key === 'arrows') {
          inventory.arrows += qty;
          gainedParts.push(`+${qty} Flechas`);
        } else {
          inventory.addResource(key, qty);
          gainedParts.push(`+${qty} ${RESOURCES[key]?.name || key}`);
        }
      }
      const xpRes = progression.addXp(35);
      this.audio.playPuzzleSolved();
      this.particles.spawnBurst(item.pos, 0xfbbf24, 18);
      onToast(`Cofre abierto: ${gainedParts.join(', ')} (+${xpRes.gained} XP)`, 'good');
      if (xpRes.leveledUp) this._announceLevelUp(xpRes.newLevel, onToast);
      return true;
    }

    if (item.kind === 'mechanism') {
      item.consumed = true;
      if (item.rune) {
        item.rune.material.color.setHex(0xf59e0b);
        item.rune.material.emissive.setHex(0xf59e0b);
      }
      if (item.light) item.light.color.setHex(0xf59e0b);
      this.audio.playPuzzleSolved();
      this.particles.spawnBurst(item.pos, 0x22d3ee, 18);
      const xpRes = progression.addXp(30);
      if (item.onActivated) item.onActivated();
      onToast(`Mecanismo secreto activado (+${xpRes.gained} XP)`, 'xp');
      if (xpRes.leveledUp) this._announceLevelUp(xpRes.newLevel, onToast);
      return true;
    }

    return false;
  }

  handleToolStrike(toolId, origin, aimDir, reach, damage, onToast) {
    for (const item of this.items) {
      if (item.consumed) continue;
      const dist = origin.distanceTo(item.pos);
      if (dist > reach + 1.1) continue;

      if (item.kind === 'obstacle') {
        if (toolId === item.requiredTool) {
          item.consumed = true;
          this.scene.remove(item.mesh);
          const idx = item.collidersRef.indexOf(item.colliderBox);
          if (idx >= 0) item.collidersRef.splice(idx, 1);
          this.particles.spawnBurst(item.pos, toolId === 'torch' ? 0xf97316 : 0x94a3b8, 18);
          this.audio.playPuzzleSolved();
          if (item.onCleared) item.onCleared();
          onToast(
            toolId === 'torch' ? '¡Maleza incendiada! Camino despejado.' : '¡Muro fracturado con el pico!',
            'good'
          );
        } else {
          onToast(
            item.obstacleType === 'thorns'
              ? 'Usa la Antorcha [4] para quemar esta maleza.'
              : 'Usa el Pico de exploración [5] para romper este muro.',
            'warn'
          );
        }
      } else if (item.kind === 'brazier' && !item.lit && toolId === 'torch') {
        this._lightBrazier(item, onToast);
      } else if (item.kind === 'targetCrystal' && toolId === 'pickaxe') {
        this._breakTargetCrystal(item, onToast);
      } else if (item.kind === 'destructible') {
        this._breakDestructible(item, onToast);
      }
    }
  }

  handleArrowHit(arrowPos, damage, onToast) {
    for (const item of this.items) {
      if (item.consumed) continue;
      if (item.kind === 'targetCrystal' && arrowPos.distanceTo(item.pos) < 1.25) {
        this._breakTargetCrystal(item, onToast);
        return true;
      }
      if (item.kind === 'destructible' && arrowPos.distanceTo(item.pos) < 1.1) {
        this._breakDestructible(item, onToast);
        return true;
      }
    }
    return false;
  }

  _breakDestructible(item, onToast) {
    item.consumed = true;
    this.scene.remove(item.mesh);
    const idx = item.collidersRef.indexOf(item.colliderBox);
    if (idx >= 0) item.collidersRef.splice(idx, 1);
    this.audio.playHit();
    this.particles.spawnBurst(item.pos, item.destructibleType === 'urn' ? 0xd97706 : 0x92400e, 14);
    if (this.inventory && item.drop) {
      if (item.drop.medkits) this.inventory.medkits += item.drop.medkits;
      if (item.drop.arrows) this.inventory.arrows += item.drop.arrows;
      if (item.drop.resId) this.inventory.addResource(item.drop.resId, item.drop.amount || 2);
      const resLabel = item.drop.arrows
        ? `+${item.drop.arrows} Flechas`
        : item.drop.medkits
          ? `+${item.drop.medkits} Botiquín`
          : `+${item.drop.amount || 2} ${RESOURCES[item.drop.resId]?.name || item.drop.resId}`;
      onToast(`Objeto destruido: ${resLabel}`, 'good');
    }
    if (this.progression) {
      this.progression.addXp(8);
    }
  }

  _lightBrazier(item, onToast) {
    if (item.lit) return;
    item.lit = true;
    item.flame.visible = true;
    item.light.intensity = 2.8;
    item.label = 'Brasero encendido';
    this.audio.playPuzzleSolved();
    this.particles.spawnBurst(item.pos, 0xf59e0b, 14);
    if (item.onLitCallback) item.onLitCallback();
    onToast('Brasero antiguo encendido.', 'good');
  }

  _breakTargetCrystal(item, onToast) {
    item.consumed = true;
    this.scene.remove(item.mesh);
    this.audio.playPuzzleSolved();
    this.particles.spawnBurst(item.pos, 0x22d3ee, 20);
    if (item.onDestroyed) item.onDestroyed();
    if (item.isBossPylon && this.onBossCrystalBroken) this.onBossCrystalBroken();
    onToast(item.isBossPylon ? '¡Cristal de escudo del Coloso destruido!' : '¡Sello antiguo activado!', 'good');
  }

  _announceLevelUp(lvl, onToast) {
    this.audio.playLevelUp();
    onToast(`¡SUBIDA DE NIVEL! Explorador Nivel ${lvl} (+1 Punto de Habilidad en [I])`, 'xp');
  }

  update(dt) {
    const t = performance.now() * 0.0025;
    for (const item of this.items) {
      if (item.kind === 'ancientDoor' && item.isOpen) {
        item.mesh.position.y += (item.targetY - item.mesh.position.y) * Math.min(1, dt * 3.5);
        continue;
      }
      if (item.kind === 'chest' && item.opening && item.lidPivot) {
        item.lidPivot.rotation.x += (-1.35 - item.lidPivot.rotation.x) * Math.min(1, dt * 6);
        continue;
      }
      if (item.consumed) continue;
      if (item.spinTarget) {
        item.spinTarget.rotation.y = t;
      }
      if (item.kind === 'targetCrystal' && item.crystal) {
        item.crystal.rotation.y = t * 1.3;
        item.crystal.position.y = 2.35 + Math.sin(t * 2) * 0.1;
      }
      if (item.kind === 'portal' && item.ring) {
        item.ring.rotation.z = t * 0.9;
      }
    }
  }
}
