/**
 * WorldBuilder.js
 * Constructor arquitectónico y vegetal procedural para reemplazar plataformas
 * planas por ruinas detalladas, escalinatas, arcos, puentes derrumbados,
 * cuevas explorables, árboles tropicales, helechos, enredaderas y hierba dinámica.
 */

import * as THREE from 'three';
import { TextureFactory } from '../core/TextureFactory.js';

export class WorldBuilder {
  constructor(levelGroup, colliders, climbables) {
    this.group = levelGroup;
    this.colliders = colliders;
    this.climbables = climbables;
    this.dynamicFoliage = [];
    this.grassBatches = [];
  }

  _registerCollider(mesh) {
    this.colliders.push(new THREE.Box3().setFromObject(mesh));
  }

  _addUv2(geo) {
    const uv = geo.attributes.uv;
    if (uv) geo.setAttribute('uv2', uv);
    return geo;
  }

  /** Arco arquitectónico antiguo con basas, fustes estriados, capitel, dintel y enredaderas */
  addTempleArch(x, y, z, width = 8, height = 6.5, depth = 2.0, rotY = 0) {
    const archGroup = new THREE.Group();
    archGroup.position.set(x, y, z);
    archGroup.rotation.y = rotY;

    const stoneMat = TextureFactory.createPBRMaterial('ruins', 1, 2, { normalStrength: 1.1 });
    const mossMat = TextureFactory.createPBRMaterial('mossyStone', 1, 1);

    const colW = 1.35;
    const halfSpan = width * 0.5 - colW * 0.5;

    for (const side of [-1, 1]) {
      // Pedestal
      const base = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(colW * 1.35, 0.7, depth * 1.2)), mossMat);
      base.position.set(side * halfSpan, 0.35, 0);
      base.castShadow = true;
      base.receiveShadow = true;

      // Fuste octogonal
      const shaft = new THREE.Mesh(this._addUv2(new THREE.CylinderGeometry(colW * 0.45, colW * 0.52, height - 1.4, 8)), stoneMat);
      shaft.position.set(side * halfSpan, (height - 1.4) / 2 + 0.7, 0);
      shaft.castShadow = true;
      shaft.receiveShadow = true;

      // Capitel escalonado
      const cap = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(colW * 1.4, 0.7, depth * 1.25)), mossMat);
      cap.position.set(side * halfSpan, height - 0.35, 0);
      cap.castShadow = true;

      archGroup.add(base, shaft, cap);
    }

    // Dintel partido / tallado superior
    const lintel = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width + 1.2, 1.15, depth * 1.15)), stoneMat);
    lintel.position.set(0, height + 0.55, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;

    const crown = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width * 0.65, 0.55, depth * 0.85)), mossMat);
    crown.position.set(-width * 0.1, height + 1.35, 0);
    crown.rotation.z = 0.04;
    crown.castShadow = true;

    archGroup.add(lintel, crown);
    this.group.add(archGroup);

    // Registrar colisionadores en espacio mundo solo para los pilares laterales (para cruzar por debajo)
    archGroup.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(colW * 1.2, height, depth * 1.1));
      boxMesh.position.set(side * halfSpan, height * 0.5, 0);
      archGroup.add(boxMesh);
      archGroup.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(boxMesh));
      archGroup.remove(boxMesh);
    }

    // Enredaderas colgando del dintel
    this.addHangingVines(x, y + height - 0.1, z, 2.4, width * 0.45, rotY);
    return archGroup;
  }

  /** Escalinata de piedra antigua walkable (un collider por peldaño para subida fluida) */
  addRuinedStaircase(x, yBottom, zStart, width = 5, totalHeight = 2.0, length = 5.0, dirZ = -1) {
    const steps = Math.max(4, Math.round(totalHeight * 3));
    const stepH = totalHeight / steps;
    const stepD = length / steps;
    const mat = TextureFactory.createPBRMaterial('ruins', 1, 1);
    const mossMat = TextureFactory.createPBRMaterial('mossyStone', 1, 1);

    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepH;
      const cz = zStart + dirZ * (i + 0.5) * stepD;
      const step = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width, h, stepD + 0.08)), i % 3 === 0 ? mossMat : mat);
      step.position.set(x, yBottom + h / 2, cz);
      step.castShadow = true;
      step.receiveShadow = true;
      this.group.add(step);
      this._registerCollider(step);
    }

    // Pretiles laterales en ruinas
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(0.65, totalHeight + 0.8, length)), mossMat);
      wall.position.set(x + side * (width / 2 + 0.32), yBottom + (totalHeight + 0.8) / 2, zStart + dirZ * length * 0.5);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);
      this._registerCollider(wall);
    }
  }

  /** Puente antiguo parcialmente derrumbado con tramos rotos y pretiles */
  addCollapsedBridge(x, y, z, width = 5.2, length = 10, gapCenterOffset = 0, gapSize = 0) {
    const stoneMat = TextureFactory.createPBRMaterial('ruins', 2, 2);
    const woodMat = TextureFactory.createPBRMaterial('wood', 1, 2);

    const buildSpan = (sz, len) => {
      if (len <= 0.4) return;
      const deck = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width, 0.9, len)), stoneMat);
      deck.position.set(x, y - 0.45, sz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.group.add(deck);
      this._registerCollider(deck);

      // Pretiles rotos y tablones de reparación
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(0.5, 0.85, len * 0.72)), stoneMat);
        rail.position.set(x + side * (width * 0.5 - 0.25), y + 0.42, sz);
        rail.castShadow = true;
        this.group.add(rail);
        this._registerCollider(rail);
      }

      // Pilares de soporte bajo el puente
      const support = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width * 0.7, 7, 1.3)), stoneMat);
      support.position.set(x, y - 4.2, sz);
      this.group.add(support);
    };

    if (gapSize > 0.2) {
      const half1 = length * 0.5 + gapCenterOffset - gapSize * 0.5;
      const half2 = length * 0.5 - gapCenterOffset - gapSize * 0.5;
      buildSpan(z + length * 0.5 - half1 * 0.5, half1);
      buildSpan(z - length * 0.5 + half2 * 0.5, half2);

      // Viga de madera inclinada decorativa en el hueco
      const plank = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(1.1, 0.22, gapSize + 1.2)), woodMat);
      plank.position.set(x - 0.8, y - 0.1, z + gapCenterOffset);
      plank.rotation.x = 0.09;
      plank.castShadow = true;
      this.group.add(plank);
    } else {
      buildSpan(z, length);
    }
  }

  /** Cueva explorable con techo rocoso, estalactitas, musgo luminoso y luz interior */
  addCaveTunnel(x, y, z, width = 8, height = 5.2, length = 14, rotY = 0, crystalGlow = false) {
    const cave = new THREE.Group();
    cave.position.set(x, y, z);
    cave.rotation.y = rotY;

    const rockMat = TextureFactory.createPBRMaterial('rock', 2, 2);
    const mossMat = TextureFactory.createPBRMaterial('mossyStone', 2, 2);

    // Paredes rocosas gruesas y techo irregular
    const wallL = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(2.2, height, length)), rockMat);
    wallL.position.set(-width * 0.5 - 0.8, height * 0.5, 0);
    wallL.castShadow = true;
    wallL.receiveShadow = true;

    const wallR = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(2.2, height, length)), rockMat);
    wallR.position.set(width * 0.5 + 0.8, height * 0.5, 0);
    wallR.castShadow = true;
    wallR.receiveShadow = true;

    const roof = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(width + 3.6, 2.0, length)), mossMat);
    roof.position.set(0, height + 0.7, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;

    cave.add(wallL, wallR, roof);

    // Estalactitas colgantes y rocas interiores
    for (let i = 0; i < 7; i++) {
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.32 + Math.random() * 0.25, 1.3 + Math.random() * 0.9, 6), rockMat);
      stal.rotation.x = Math.PI;
      stal.position.set((Math.random() - 0.5) * (width * 0.75), height - 0.5, (Math.random() - 0.5) * (length * 0.8));
      cave.add(stal);
    }

    // Iluminación tenue ambiental dentro de la cueva
    const light = new THREE.PointLight(crystalGlow ? 0x22d3ee : 0xf59e0b, 1.6, 16);
    light.position.set(0, height * 0.72, 0);
    cave.add(light);

    this.group.add(cave);
    cave.updateMatrixWorld(true);
    this._registerCollider(wallL);
    this._registerCollider(wallR);
    this._registerCollider(roof);
    return cave;
  }

  /** Muro de ruina erosionado con almenas rotas y musgo superior */
  addRuinedWall(x, y, z, w, h, d) {
    const stoneMat = TextureFactory.createPBRMaterial('ruins', Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)));
    const mossMat = TextureFactory.createPBRMaterial('mossyStone', 1, 1);

    const wall = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(w, h, d)), stoneMat);
    wall.position.set(x, y + h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.group.add(wall);
    this._registerCollider(wall);

    // Remates superiores irregulares para silueta arqueológica
    const blocks = Math.max(2, Math.floor(Math.max(w, d) / 2.2));
    for (let i = 0; i < blocks; i++) {
      if ((i + Math.round(x)) % 3 === 0) continue;
      const bw = w >= d ? (w / blocks) * 0.75 : w * 0.85;
      const bd = d > w ? (d / blocks) * 0.75 : d * 0.85;
      const bh = 0.4 + ((i * 37) % 5) * 0.18;
      const ox = w >= d ? -w * 0.5 + (i + 0.5) * (w / blocks) : 0;
      const oz = d > w ? -d * 0.5 + (i + 0.5) * (d / blocks) : 0;
      const cap = new THREE.Mesh(this._addUv2(new THREE.BoxGeometry(bw, bh, bd)), mossMat);
      cap.position.set(x + ox, y + h + bh * 0.5, z + oz);
      cap.castShadow = true;
      this.group.add(cap);
    }
  }

  /** Árbol tropical complejo con raíces, tronco curvado, fronda estratificada y lianas */
  addTropicalTree(x, y, z, scale = 1.0) {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);

    const barkMat = TextureFactory.createPBRMaterial('bark', 1, 2);
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x225432,
      roughness: 0.76,
      side: THREE.DoubleSide
    });
    const frondBright = new THREE.MeshStandardMaterial({
      color: 0x347441,
      roughness: 0.72,
      side: THREE.DoubleSide
    });

    const h = 6.2 * scale;
    const trunk = new THREE.Mesh(this._addUv2(new THREE.CylinderGeometry(0.24 * scale, 0.5 * scale, h, 8)), barkMat);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = (Math.random() - 0.5) * 0.12;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // Raíces contrafuerte
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.4;
      const root = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 1.1 * scale, 0.9 * scale), barkMat);
      root.position.set(Math.cos(ang) * 0.42 * scale, 0.45 * scale, Math.sin(ang) * 0.42 * scale);
      root.rotation.y = -ang;
      root.rotation.x = 0.45;
      tree.add(root);
    }

    // Corona de hojas tropicales arqueadas
    const crownY = h - 0.2 * scale;
    for (let f = 0; f < 9; f++) {
      const ang = (f / 9) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.95 * scale, 3.4 * scale, 4),
        f % 2 === 0 ? frondMat : frondBright
      );
      frond.position.set(Math.cos(ang) * 1.4 * scale, crownY + (f % 2) * 0.45, Math.sin(ang) * 1.4 * scale);
      frond.rotation.z = -Math.cos(ang) * 1.15;
      frond.rotation.x = Math.sin(ang) * 1.15;
      frond.castShadow = true;
      tree.add(frond);
    }

    this.group.add(tree);
    tree.updateMatrixWorld(true);
    this._registerCollider(trunk);
    this.addHangingVines(x, y + crownY - 0.6, z, 2.6 * scale, 1.4 * scale);
    return tree;
  }

  /** Grupo de helechos tropicales con balanceo dinámico */
  addFernCluster(x, y, z, count = 4) {
    const fernMat = new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.78, side: THREE.DoubleSide });
    for (let c = 0; c < count; c++) {
      const fg = new THREE.Group();
      fg.position.set(x + (Math.random() - 0.5) * 2.2, y, z + (Math.random() - 0.5) * 2.2);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 3), fernMat);
        leaf.position.set(Math.cos(ang) * 0.35, 0.32, Math.sin(ang) * 0.35);
        leaf.rotation.z = -Math.cos(ang) * 0.95;
        leaf.rotation.x = Math.sin(ang) * 0.95;
        fg.add(leaf);
      }
      fg.userData.phase = Math.random() * Math.PI * 2;
      fg.userData.baseRotZ = fg.rotation.z;
      this.group.add(fg);
      this.dynamicFoliage.push(fg);
    }
  }

  /** Enredaderas colgantes animadas por el viento */
  addHangingVines(x, yTop, z, maxLen = 2.6, spread = 2.0, rotY = 0) {
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x2f6b36, roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const len = maxLen * (0.65 + Math.random() * 0.45);
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, len, 5), vineMat);
      const localX = (Math.random() - 0.5) * spread * 2;
      const localZ = (Math.random() - 0.5) * 0.5;
      const rx = localX * Math.cos(rotY) - localZ * Math.sin(rotY);
      const rz = localX * Math.sin(rotY) + localZ * Math.cos(rotY);
      strand.position.set(x + rx, yTop - len * 0.5, z + rz);
      strand.userData.phase = Math.random() * Math.PI * 2;
      strand.userData.baseRotZ = 0;
      this.group.add(strand);
      this.dynamicFoliage.push(strand);
    }
  }

  /** Campo de hierba instanciada de alto rendimiento con movimiento dinámico */
  addGrassField(centerX, y, centerZ, spanX, spanZ, count = 160, colorHex = 0x3b7a42) {
    const bladeGeo = new THREE.ConeGeometry(0.08, 0.65, 3);
    bladeGeo.translate(0, 0.32, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.82
    });

    const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
    const dummy = new THREE.Object3D();
    const bases = [];

    for (let i = 0; i < count; i++) {
      const px = centerX + (Math.random() - 0.5) * spanX;
      const pz = centerZ + (Math.random() - 0.5) * spanZ;
      const scale = 0.75 + Math.random() * 0.85;
      const rotY = Math.random() * Math.PI;
      dummy.position.set(px, y, pz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, scale, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      bases.push({ px, y, pz, scale, rotY, phase: Math.random() * Math.PI * 2 });
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    this.group.add(inst);
    this.grassBatches.push({ inst, bases, dummy });
  }

  /** Animación ligera de helechos, enredaderas y hierba al viento */
  update(timeSec) {
    for (const f of this.dynamicFoliage) {
      f.rotation.z = f.userData.baseRotZ + Math.sin(timeSec * 1.7 + f.userData.phase) * 0.065;
    }

    // Actualizar solo un subconjunto o onda suave en InstancedMesh de hierba
    for (const batch of this.grassBatches) {
      const { inst, bases, dummy } = batch;
      for (let i = 0; i < bases.length; i++) {
        const b = bases[i];
        const sway = Math.sin(timeSec * 2.2 + b.phase + b.px * 0.25) * 0.14;
        dummy.position.set(b.px, b.y, b.pz);
        dummy.rotation.set(sway * 0.5, b.rotY, sway);
        dummy.scale.set(1, b.scale, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }
}
