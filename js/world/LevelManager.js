/**
 * LevelManager.js
 * Administra la carga de los 5 niveles, materiales PBR con normal/roughness/AO,
 * integración con EnvironmentManager (skybox, luna, ciclo día/noche) y
 * WorldBuilder (ruinas, arcos, escaleras, puentes, cuevas y vegetación dinámica).
 */

import * as THREE from 'three';
import { LEVELS_META } from '../core/Constants.js';
import { TextureFactory } from '../core/TextureFactory.js';
import { WorldBuilder } from './WorldBuilder.js';
import { buildLevel1 } from './levels/Level1Coast.js';
import { buildLevel2 } from './levels/Level2Jungle.js';
import { buildLevel3 } from './levels/Level3Ruins.js';
import { buildLevel4 } from './levels/Level4Mountain.js';
import { buildLevel5 } from './levels/Level5Core.js';

export class LevelManager {
  constructor(scene, interactables, enemies, particles, environment) {
    this.scene = scene;
    this.interactables = interactables;
    this.enemies = enemies;
    this.particles = particles;
    this.environment = environment;

    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    this.colliders = [];
    this.climbables = [];
    this.tutorialTriggers = [];
    this.cinematicTriggers = [];
    this.builder = new WorldBuilder(this.levelGroup, this.colliders, this.climbables);
    this.currentLevelIndex = 0;
    this.killY = -14;
    this.objectiveTargetPos = new THREE.Vector3(0, 0, -20);
  }

  clearLevel() {
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.colliders = [];
    this.climbables = [];
    this.tutorialTriggers = [];
    this.cinematicTriggers = [];
    this.builder = new WorldBuilder(this.levelGroup, this.colliders, this.climbables);
    this.interactables.clear();
    this.enemies.clear();
  }

  loadLevel(index, player, inventory) {
    this.clearLevel();
    this.currentLevelIndex = Math.max(0, Math.min(4, index));
    const meta = LEVELS_META[this.currentLevelIndex];

    if (this.environment) {
      this.environment.configureForLevel(meta);
    }

    const builders = [buildLevel1, buildLevel2, buildLevel3, buildLevel4, buildLevel5];
    builders[this.currentLevelIndex](this, player, inventory);

    return meta;
  }

  /** Crea un bloque sólido con materiales PBR completos (Albedo, Normal, Roughness, AO) */
  addBox(x, y, z, w, h, d, texKind = 'rock', colorTint = 0xffffff, castShadow = true) {
    const rx = Math.max(1, Math.round(w / 5));
    const rz = Math.max(1, Math.round(d / 5));
    const mat = TextureFactory.createPBRMaterial(texKind, rx, rz, {
      color: colorTint,
      normalStrength: texKind === 'sand' ? 0.55 : 1.0
    });

    const geo = new THREE.BoxGeometry(w, h, d);
    if (geo.attributes.uv) geo.setAttribute('uv2', geo.attributes.uv);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.levelGroup.add(mesh);

    const box = new THREE.Box3().setFromObject(mesh);
    this.colliders.push(box);
    return mesh;
  }

  /** Crea una pared escalable con relieve rocoso marcado */
  addClimbWall(x, y, z, w, h, d) {
    const mat = TextureFactory.createPBRMaterial(
      'climb',
      Math.max(1, Math.round(w / 2)),
      Math.max(1, Math.round(h / 2)),
      { normalStrength: 1.25 }
    );
    const geo = new THREE.BoxGeometry(w, h, d);
    if (geo.attributes.uv) geo.setAttribute('uv2', geo.attributes.uv);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.levelGroup.add(mesh);

    const box = new THREE.Box3().setFromObject(mesh);
    this.colliders.push(box);
    this.climbables.push(box.clone().expandByScalar(0.38));
    return mesh;
  }

  /** Plano de agua reflectante con mapa normal */
  addWaterPlane(x, y, z, w, d) {
    const maps = TextureFactory.getPBRMaterialMaps('water', Math.round(w / 7), Math.round(d / 7));
    const mat = new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0x0c4a6e,
      transparent: true,
      opacity: 0.86,
      roughness: 0.14,
      metalness: 0.35
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.levelGroup.add(mesh);
  }

  /** Delega árboles al constructor tropical detallado */
  addTree(x, y, z, height = 6.5) {
    return this.builder.addTropicalTree(x, y, z, height / 6.2);
  }

  /** Columna antigua de piedra con basa, fuste y capitel */
  addRuinPillar(x, y, z, height = 5.5) {
    const stoneMat = TextureFactory.createPBRMaterial('ruins', 1, 2);
    const mossMat = TextureFactory.createPBRMaterial('mossyStone', 1, 1);

    const g = new THREE.Group();
    g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.6), mossMat);
    base.position.y = 0.3;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, height - 1.0, 8), stoneMat);
    shaft.position.y = (height - 1.0) * 0.5 + 0.6;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.45, 1.55), mossMat);
    cap.position.y = height - 0.22;
    g.add(base, shaft, cap);
    this.levelGroup.add(g);
    this.colliders.push(new THREE.Box3().setFromObject(g));
  }

  addTutorialTrigger(x, y, z, radius, id, title, text, hint) {
    this.tutorialTriggers.push({
      id,
      pos: new THREE.Vector3(x, y, z),
      radius,
      title,
      text,
      hint,
      triggered: false
    });
  }

  addCinematicTrigger(x, y, z, radius, targetVec, title, duration = 3.0) {
    this.cinematicTriggers.push({
      pos: new THREE.Vector3(x, y, z),
      radius,
      target: targetVec.clone(),
      title,
      duration,
      triggered: false
    });
  }

  update(timeSec) {
    if (this.builder) {
      this.builder.update(timeSec);
    }
  }

  getContext() {
    return {
      colliders: this.colliders,
      climbables: this.climbables,
      killY: this.killY,
      objectiveTargetPos: this.objectiveTargetPos
    };
  }
}
