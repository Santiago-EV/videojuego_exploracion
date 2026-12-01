/**
 * PlayerController.js
 * Explorador low-poly articulado de alta calidad, equipamiento visible en espalda/mano,
 * animaciones completas (reposo, caminar, correr, saltar, agachado, escalar y ataque por arma),
 * vista en 3ª persona (por defecto) y 1ª persona (C), más cámara inteligente AAA con
 * zoom dinámico, colisión con obstáculos y transiciones cinematográficas.
 */

import * as THREE from 'three';

export class PlayerController {
  constructor(scene, camera, input, progression, inventory, audio) {
    this.scene = scene;
    this.camera = camera;
    this.input = input;
    this.progression = progression;
    this.inventory = inventory;
    this.audio = audio;

    // Estado espacial
    this.position = new THREE.Vector3(0, 2, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.18;

    // Dimensiones de colisión
    this.radius = 0.42;
    this.standHeight = 1.78;
    this.crouchHeight = 1.05;
    this.currentHeight = this.standHeight;

    // Estados de movimiento
    this.isGrounded = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.isClimbing = false;
    this.firstPerson = false;
    this.isAimingBow = false;
    this.stepTimer = 0;
    this.swingAnimTimer = 0;
    this.swingDuration = 0.3;
    this.highestGroundY = 0;
    this.checkpoint = new THREE.Vector3(0, 2, 0);

    // Estado de cámara inteligente AAA
    this.smoothCamPos = new THREE.Vector3(0, 4, 6);
    this.smoothLookAt = new THREE.Vector3(0, 2, 0);
    this.cinematic = { active: false, timer: 0, duration: 0, target: new THREE.Vector3(), title: '' };
    this.onCinematicStateChange = null;

    // Mallas del explorador y rigor articulado
    this.meshGroup = new THREE.Group();
    this.fpRig = new THREE.Group();
    this.toolMeshes = {};
    this.holsteredMeshes = {};
    this.torchLight = null;
    this._buildArticulatedExplorer();
    this._buildFirstPersonRig();
    this.scene.add(this.meshGroup);
    this.scene.add(this.fpRig);
    this.fpRig.visible = false;
  }

  _buildArticulatedExplorer() {
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x334756, roughness: 0.72, metalness: 0.08 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x5c432c, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.86 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1510, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a886, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x231712, roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.35 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0
    });

    this.rootPivot = new THREE.Group();
    this.meshGroup.add(this.rootPivot);

    // Pelvis (punto de anclaje central para agacharse y respirar)
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.86;
    this.rootPivot.add(this.pelvis);

    const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.26), pantsMat);
    hipMesh.castShadow = true;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.28), vestMat);
    belt.position.y = 0.06;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), brassMat);
    buckle.position.set(0, 0.06, -0.15);
    this.pelvis.add(hipMesh, belt, buckle);

    // Piernas articuladas (Cadera -> Muslo -> Rodilla -> Bota)
    const buildLeg = (sideX) => {
      const hip = new THREE.Group();
      hip.position.set(sideX, -0.02, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 7), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.36, 7), pantsMat);
      shin.position.y = -0.18;
      shin.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.27), bootMat);
      boot.position.set(0, -0.37, -0.04);
      boot.castShadow = true;

      knee.add(shin, boot);
      hip.add(thigh, knee);
      this.pelvis.add(hip);
      return { hip, knee };
    };
    this.leftLeg = buildLeg(-0.13);
    this.rightLeg = buildLeg(0.13);

    // Torso superior
    this.upperBody = new THREE.Group();
    this.upperBody.position.y = 0.1;
    this.pelvis.add(this.upperBody);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.56, 8), jacketMat);
    chest.scale.set(1.15, 1, 0.68);
    chest.position.y = 0.28;
    chest.castShadow = true;

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.32), vestMat);
    strap.position.set(0.04, 0.29, 0);
    strap.rotation.z = -0.45;

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 6, 12), vestMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.57;

    this.upperBody.add(chest, strap, scarf);

    // Mochila de expedición con sensor magnético + equipamiento colgado
    this.backpack = new THREE.Group();
    this.backpack.position.set(0, 0.3, 0.21);
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.18), vestMat);
    packBody.castShadow = true;
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.38, 8), jacketMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.y = 0.25;
    const sensorTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), cyanGlowMat);
    sensorTip.position.set(0.13, 0.28, 0.07);
    this.backpack.add(packBody, bedroll, sensorTip);
    this.upperBody.add(this.backpack);

    // Armas visibles en la mochila cuando no están en la mano
    this._buildHolsteredGear(this.backpack);

    // Cabeza esculpida
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.62;
    const headMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), skinMat);
    headMesh.position.y = 0.14;
    headMesh.castShadow = true;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.position.set(0, 0.17, 0.02);
    this.headGroup.add(headMesh, hairCap);
    this.upperBody.add(this.headGroup);

    // Brazos articulados (Hombro -> Brazo -> Codo -> Antebrazo -> Mano)
    const buildArm = (sideX) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideX, 0.5, 0);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.3, 7), jacketMat);
      upperArm.position.y = -0.15;
      upperArm.castShadow = true;

      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.26, 7), jacketMat);
      forearm.position.y = -0.13;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), skinMat);
      hand.position.y = -0.27;

      elbow.add(forearm, hand);
      shoulder.add(upperArm, elbow);
      this.upperBody.add(shoulder);
      return { shoulder, elbow, hand };
    };

    this.leftArm = buildArm(-0.31);
    this.rightArm = buildArm(0.31);

    this.handMount = new THREE.Group();
    this.handMount.position.set(0, -0.27, -0.06);
    this.rightArm.elbow.add(this.handMount);
    this._createToolMeshes(this.handMount, this.toolMeshes);

    // Luz cálida de antorcha
    this.torchLight = new THREE.PointLight(0xff8c2b, 0, 22, 1.4);
    this.torchLight.position.set(0.42, 1.5, -0.45);
    this.meshGroup.add(this.torchLight);
  }

  _buildHolsteredGear(backpack) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.35 });

    // Arco colgado en diagonal en la espalda
    const bowHolster = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.024, 6, 14, Math.PI), wood);
    bowHolster.position.set(-0.05, 0.04, 0.11);
    bowHolster.rotation.z = 0.4;
    backpack.add(bowHolster);
    this.holsteredMeshes.bow = bowHolster;

    // Lanza cruzada en espalda
    const spearHolster = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 6), wood);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), steel);
    tip.position.y = 0.68;
    spearHolster.add(shaft, tip);
    spearHolster.position.set(0.08, 0.1, 0.1);
    spearHolster.rotation.z = -0.38;
    backpack.add(spearHolster);
    this.holsteredMeshes.spear = spearHolster;

    // Pico sujeto en el lateral de la mochila
    const pickHolster = new THREE.Group();
    const pStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6), wood);
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.06), steel);
    pHead.position.y = 0.26;
    pickHolster.add(pStick, pHead);
    pickHolster.position.set(-0.2, -0.05, 0.04);
    pickHolster.rotation.z = 0.15;
    backpack.add(pickHolster);
    this.holsteredMeshes.pickaxe = pickHolster;
  }

  _buildFirstPersonRig() {
    this.fpToolMeshes = {};
    this.fpHand = new THREE.Group();
    this.fpHand.position.set(0.34, -0.28, -0.52);
    this.fpRig.add(this.fpHand);
    this._createToolMeshes(this.fpHand, this.fpToolMeshes);
  }

  _createToolMeshes(parent, registry) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.72, roughness: 0.3 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
    const flame = new THREE.MeshBasicMaterial({ color: 0xffb703 }); // Emite brillo suficiente para Bloom

    // Cuchillo
    const knife = new THREE.Group();
    const kHandle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.16), wood);
    const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 0.28), steel);
    kBlade.position.z = -0.22;
    knife.add(kHandle, kBlade);
    parent.add(knife);
    registry.knife = knife;

    // Lanza
    const spear = new THREE.Group();
    const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.45, 8), wood);
    sShaft.rotation.x = Math.PI / 2;
    sShaft.position.z = -0.35;
    const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 6), steel);
    sTip.rotation.x = -Math.PI / 2;
    sTip.position.z = -1.15;
    spear.add(sShaft, sTip);
    parent.add(spear);
    registry.spear = spear;

    // Arco con flecha tensada
    const bow = new THREE.Group();
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 16, Math.PI), wood);
    bowArc.rotation.z = -Math.PI / 2;
    bowArc.position.z = -0.2;
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 6), wood);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.z = -0.35;
    bow.add(bowArc, arrow);
    parent.add(bow);
    registry.bow = bow;

    // Antorcha luminosa
    const torch = new THREE.Group();
    const tStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.55, 8), wood);
    tStick.rotation.x = -Math.PI / 3;
    tStick.position.set(0, 0.12, -0.18);
    const tFire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 8), flame);
    tFire.position.set(0, 0.32, -0.38);
    torch.add(tStick, tFire);
    parent.add(torch);
    registry.torch = torch;

    // Pico de exploración
    const pickaxe = new THREE.Group();
    const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8), wood);
    pShaft.rotation.x = Math.PI / 2;
    pShaft.position.z = -0.22;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.07), steel);
    pHead.position.z = -0.5;
    pickaxe.add(pShaft, pHead);
    parent.add(pickaxe);
    registry.pickaxe = pickaxe;
  }

  setPosition(x, y, z, yaw = 0) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.highestGroundY = y;
    this.checkpoint.set(x, y, z);
    this.isClimbing = false;
    this.smoothCamPos.set(x, y + 3.2, z + 4.5);
    this.smoothLookAt.set(x, y + 1.5, z);
  }

  toggleCameraView() {
    this.firstPerson = !this.firstPerson;
    return this.firstPerson;
  }

  triggerSwingAnimation() {
    this.swingDuration = 0.32;
    this.swingAnimTimer = this.swingDuration;
  }

  /** Inicia una transición cinematográfica temporal hacia un punto de interés */
  triggerCinematicLook(targetPos, titleText = '', duration = 3.2) {
    this.cinematic.active = true;
    this.cinematic.timer = duration;
    this.cinematic.duration = duration;
    this.cinematic.target.copy(targetPos);
    this.cinematic.title = titleText;
    if (this.onCinematicStateChange) {
      this.onCinematicStateChange(true, titleText);
    }
  }

  update(dt, levelContext) {
    // 1. Rotación por ratón (desactivada durante breve paneo cinematográfico)
    const { dx, dy } = this.input.consumeMouseDelta();
    if (!this.cinematic.active) {
      const sensitivity = this.isAimingBow ? 0.0017 : 0.0024;
      this.yaw -= dx * sensitivity;
      this.pitch = Math.max(-1.15, Math.min(1.05, this.pitch - dy * sensitivity));
    }

    // 2. Agacharse
    const wantCrouch = this.input.isDown('ControlLeft') || this.input.isDown('ControlRight') || this.input.isDown('KeyZ');
    this.isCrouching = wantCrouch && !this.isClimbing;
    const targetH = this.isCrouching ? this.crouchHeight : this.standHeight;
    this.currentHeight += (targetH - this.currentHeight) * Math.min(1, dt * 12);

    // 3. Ejes de movimiento
    const { forward, right } = this.cinematic.active ? { forward: 0, right: 0 } : this.input.getMoveAxes();
    const hasMoveInput = forward !== 0 || right !== 0;

    const wantSprint = (this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight')) && hasMoveInput && !this.isCrouching && !this.isClimbing && !this.isAimingBow;
    if (wantSprint && this.progression.stamina > 2) {
      this.isSprinting = true;
      this.progression.stamina = Math.max(0, this.progression.stamina - 22 * dt);
    } else {
      this.isSprinting = false;
      this.progression.stamina = Math.min(this.progression.maxStamina, this.progression.stamina + 16 * dt);
    }

    // 4. Escalada en muros escalables
    const climbBox = this._findNearbyClimbable(levelContext.climbables);
    if (climbBox && (forward > 0 || this.isClimbing)) {
      this.isClimbing = true;
    } else if (!climbBox) {
      this.isClimbing = false;
    }

    const speedMult = this.progression.getSpeedMultiplier();

    if (this.isClimbing) {
      const pickBonus = this.inventory.isToolUnlocked('pickaxe') ? 1.35 : 1.0;
      const climbSpeed = 4.3 * speedMult * pickBonus;
      this.velocity.x = 0;
      this.velocity.z = 0;
      this.velocity.y = forward * climbSpeed;

      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.position.addScaledVector(rightVec, right * 2.5 * dt);

      if (this.input.consumeJustPressed('Space')) {
        this.isClimbing = false;
        this.velocity.y = 8.4;
      }

      this.position.y += this.velocity.y * dt;
      if (this.position.y > climbBox.max.y - 0.3) {
        this.position.y = climbBox.max.y + 0.15;
        const fwdVec = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        this.position.addScaledVector(fwdVec, 0.9);
        this.isClimbing = false;
        this.velocity.y = 0;
      }
      if (this.position.y < climbBox.min.y) {
        this.position.y = climbBox.min.y;
        this.isClimbing = false;
      }
    } else {
      let moveSpeed = 5.4 * speedMult;
      if (this.isSprinting) moveSpeed *= 1.52;
      if (this.isCrouching) moveSpeed *= 0.56;
      if (this.isAimingBow) moveSpeed *= 0.65;

      const fwdVec = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const moveDir = new THREE.Vector3().addScaledVector(fwdVec, forward).addScaledVector(rightVec, right);

      if (moveDir.lengthSq() > 0.001) {
        moveDir.normalize();
        this.velocity.x = moveDir.x * moveSpeed;
        this.velocity.z = moveDir.z * moveSpeed;
      } else {
        this.velocity.x *= Math.max(0, 1 - 14 * dt);
        this.velocity.z *= Math.max(0, 1 - 14 * dt);
      }

      if (!this.cinematic.active && this.input.consumeJustPressed('Space') && this.isGrounded) {
        this.velocity.y = 8.9;
        this.isGrounded = false;
        this.audio.playJump();
      }

      this.velocity.y -= 22.0 * dt;
      this._moveAndCollide(dt, levelContext.colliders);
    }

    // 5. Daño por caída y abismo
    if (this.isGrounded) {
      const fallHeight = this.highestGroundY - this.position.y;
      if (fallHeight > 7.5) {
        const fallDmg = Math.round((fallHeight - 7.0) * 6);
        this.progression.takeDamage(fallDmg);
        this.audio.playPlayerHurt();
      }
      this.highestGroundY = this.position.y;
    } else if (this.position.y > this.highestGroundY) {
      this.highestGroundY = this.position.y;
    }

    if (this.position.y < (levelContext.killY ?? -14)) {
      this.progression.takeDamage(22);
      this.audio.playPlayerHurt();
      this.position.copy(this.checkpoint);
      this.velocity.set(0, 0, 0);
      this.highestGroundY = this.checkpoint.y;
    }

    // 6. Pasos
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && horizSpeed > 1.2) {
      this.stepTimer -= dt * (this.isSprinting ? 1.55 : 1.0);
      if (this.stepTimer <= 0) {
        this.audio.playStep(this.isSprinting);
        this.stepTimer = 0.38;
      }
    }

    // 7. Animaciones del explorador y cámara AAA
    this._updateAnimations(dt, horizSpeed);
    this._updateCamera(dt, levelContext.colliders);
  }

  _findNearbyClimbable(climbables) {
    if (!climbables) return null;
    const pMinX = this.position.x - (this.radius + 0.35);
    const pMaxX = this.position.x + (this.radius + 0.35);
    const pMinZ = this.position.z - (this.radius + 0.35);
    const pMaxZ = this.position.z + (this.radius + 0.35);
    const pMinY = this.position.y - 0.1;
    const pMaxY = this.position.y + this.currentHeight;

    for (const box of climbables) {
      if (
        pMaxX >= box.min.x && pMinX <= box.max.x &&
        pMaxZ >= box.min.z && pMinZ <= box.max.z &&
        pMaxY >= box.min.y && pMinY <= box.max.y
      ) {
        return box;
      }
    }
    return null;
  }

  _moveAndCollide(dt, colliders) {
    this.position.x += this.velocity.x * dt;
    this._resolveHorizontalCollisions(colliders, 'x');

    this.position.z += this.velocity.z * dt;
    this._resolveHorizontalCollisions(colliders, 'z');

    this.position.y += this.velocity.y * dt;
    this.isGrounded = false;

    const r = this.radius * 0.85;
    for (const box of colliders) {
      if (
        this.position.x + r > box.min.x && this.position.x - r < box.max.x &&
        this.position.z + r > box.min.z && this.position.z - r < box.max.z
      ) {
        const feet = this.position.y;
        const head = this.position.y + this.currentHeight;
        if (this.velocity.y <= 0 && feet <= box.max.y && feet >= box.max.y - 0.55) {
          this.position.y = box.max.y;
          this.velocity.y = 0;
          this.isGrounded = true;
        } else if (this.velocity.y > 0 && head >= box.min.y && feet < box.min.y) {
          this.position.y = box.min.y - this.currentHeight - 0.01;
          this.velocity.y = 0;
        }
      }
    }
  }

  _resolveHorizontalCollisions(colliders, axis) {
    const r = this.radius;
    const stepUpAllowance = 0.46;
    const feet = this.position.y + stepUpAllowance;
    const head = this.position.y + this.currentHeight;

    for (const box of colliders) {
      if (
        head > box.min.y && feet < box.max.y &&
        this.position.x + r > box.min.x && this.position.x - r < box.max.x &&
        this.position.z + r > box.min.z && this.position.z - r < box.max.z
      ) {
        if (axis === 'x') {
          if (this.velocity.x > 0) this.position.x = box.min.x - r - 0.001;
          else if (this.velocity.x < 0) this.position.x = box.max.x + r + 0.001;
          this.velocity.x = 0;
        } else {
          if (this.velocity.z > 0) this.position.z = box.min.z - r - 0.001;
          else if (this.velocity.z < 0) this.position.z = box.max.z + r + 0.001;
          this.velocity.z = 0;
        }
      }
    }
  }

  _updateAnimations(dt, horizSpeed) {
    this.meshGroup.position.copy(this.position);
    this.meshGroup.rotation.y = this.yaw;

    const now = performance.now() * 0.001;
    const activeTool = this.inventory.getActiveToolId();

    // Altura de pelvis al agacharse vs de pie
    const targetPelvisY = this.isCrouching ? 0.54 : 0.86;
    this.pelvis.position.y += (targetPelvisY - this.pelvis.position.y) * Math.min(1, dt * 12);

    if (this.isClimbing) {
      const p = Math.sin(now * 8.5);
      this.leftLeg.hip.rotation.x = p * 0.55 - 0.4;
      this.leftLeg.knee.rotation.x = 0.7;
      this.rightLeg.hip.rotation.x = -p * 0.55 - 0.4;
      this.rightLeg.knee.rotation.x = 0.7;
      this.leftArm.shoulder.rotation.x = -2.25 + p * 0.45;
      this.rightArm.shoulder.rotation.x = -2.25 - p * 0.45;
      this.upperBody.rotation.x = 0.14;
    } else if (!this.isGrounded) {
      // Pose en el aire / salto
      this.leftLeg.hip.rotation.x = -0.42;
      this.leftLeg.knee.rotation.x = 0.75;
      this.rightLeg.hip.rotation.x = 0.22;
      this.rightLeg.knee.rotation.x = 0.35;
      this.leftArm.shoulder.rotation.x = -0.85;
      this.rightArm.shoulder.rotation.x = -0.55;
      this.upperBody.rotation.x = 0.08;
    } else if (horizSpeed > 0.55) {
      // Caminar o correr con articulación de rodillas y codos
      const cycle = now * (this.isSprinting ? 13.0 : 8.5);
      const amp = this.isSprinting ? 0.82 : 0.48;
      const s = Math.sin(cycle);
      this.leftLeg.hip.rotation.x = s * amp - (this.isCrouching ? 0.45 : 0);
      this.rightLeg.hip.rotation.x = -s * amp - (this.isCrouching ? 0.45 : 0);
      this.leftLeg.knee.rotation.x = Math.max(0.05, -s * amp * 0.85 + (this.isCrouching ? 0.85 : 0.15));
      this.rightLeg.knee.rotation.x = Math.max(0.05, s * amp * 0.85 + (this.isCrouching ? 0.85 : 0.15));

      this.leftArm.shoulder.rotation.x = -s * amp * 0.75;
      this.leftArm.elbow.rotation.x = -0.35;
      this.upperBody.rotation.x = this.isSprinting ? 0.24 : this.isCrouching ? 0.32 : 0.06;
      this.pelvis.position.y += Math.abs(Math.cos(cycle)) * (this.isSprinting ? 0.06 : 0.025);
    } else {
      // Reposo (Idle) con respiración suave y ligero balanceo
      const breath = Math.sin(now * 2.2);
      this.leftLeg.hip.rotation.x = this.isCrouching ? -0.55 : 0.02;
      this.rightLeg.hip.rotation.x = this.isCrouching ? -0.55 : -0.02;
      this.leftLeg.knee.rotation.x = this.isCrouching ? 1.05 : 0.05;
      this.rightLeg.knee.rotation.x = this.isCrouching ? 1.05 : 0.05;
      this.leftArm.shoulder.rotation.x = -0.08 + breath * 0.03;
      this.leftArm.elbow.rotation.x = -0.22;
      this.upperBody.rotation.x = this.isCrouching ? 0.28 : breath * 0.02;
      this.headGroup.rotation.y = Math.sin(now * 0.9) * 0.08;
    }

    // Animación de brazo derecho según ataque / apuntado / antorcha
    if (this.swingAnimTimer > 0) {
      this.swingAnimTimer = Math.max(0, this.swingAnimTimer - dt);
      const p = Math.sin((this.swingAnimTimer / this.swingDuration) * Math.PI);
      if (activeTool === 'spear') {
        this.rightArm.shoulder.rotation.x = -1.45;
        this.rightArm.elbow.rotation.x = -0.1 + p * 0.3;
        this.handMount.position.z = -0.06 - p * 0.35;
      } else {
        this.rightArm.shoulder.rotation.x = -0.95 - p * 1.25;
        this.rightArm.elbow.rotation.x = -0.45 + p * 0.35;
        this.handMount.position.z = -0.06;
      }
      this.fpHand.rotation.x = -p * 0.9;
    } else {
      this.handMount.position.z = -0.06;
      if (this.isAimingBow) {
        this.rightArm.shoulder.rotation.x = -1.45;
        this.leftArm.shoulder.rotation.x = -1.45;
        this.rightArm.elbow.rotation.x = -0.6;
      } else if (activeTool === 'torch') {
        this.rightArm.shoulder.rotation.x = -0.95;
        this.rightArm.elbow.rotation.x = -0.4;
      } else if (horizSpeed > 0.55) {
        const s = Math.sin(now * (this.isSprinting ? 13.0 : 8.5));
        this.rightArm.shoulder.rotation.x = s * (this.isSprinting ? 0.72 : 0.42);
        this.rightArm.elbow.rotation.x = -0.3;
      } else {
        this.rightArm.shoulder.rotation.x = -0.12;
        this.rightArm.elbow.rotation.x = -0.25;
      }
      this.fpHand.rotation.x *= 0.82;
    }

    // Mostrar herramienta activa en mano y ocultar de la mochila
    for (const [id, mesh] of Object.entries(this.toolMeshes)) {
      mesh.visible = id === activeTool;
    }
    for (const [id, mesh] of Object.entries(this.fpToolMeshes)) {
      mesh.visible = id === activeTool;
    }
    for (const [id, mesh] of Object.entries(this.holsteredMeshes)) {
      mesh.visible = this.inventory.isToolUnlocked(id) && id !== activeTool;
    }

    // Luz cálida de antorcha con parpadeo orgánico
    if (activeTool === 'torch') {
      this.torchLight.intensity = 3.2 + Math.sin(now * 16) * 0.45 + Math.cos(now * 23) * 0.25;
    } else {
      this.torchLight.intensity = 0;
    }

    this.rootPivot.visible = !this.firstPerson;
    this.fpRig.visible = this.firstPerson;
  }

  _updateCamera(dt, colliders) {
    // Transición cinematográfica hacia hitos o jefes
    if (this.cinematic.active) {
      this.cinematic.timer -= dt;
      const mid = this.position.clone().lerp(this.cinematic.target, 0.35);
      const desiredCam = mid.clone().add(new THREE.Vector3(7, 4.8, 9));
      this.smoothCamPos.lerp(desiredCam, Math.min(1, dt * 3.5));
      this.smoothLookAt.lerp(this.cinematic.target, Math.min(1, dt * 4.5));
      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      this.camera.fov += (58 - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();

      if (this.cinematic.timer <= 0) {
        this.cinematic.active = false;
        if (this.onCinematicStateChange) this.onCinematicStateChange(false, '');
      }
      return;
    }

    const eyeY = this.position.y + this.currentHeight * 0.88;
    const lookDir = this.getAimDirection();

    // FOV dinámico según acción (esprintar / apuntar arco / agachado)
    let targetFov = 68;
    if (this.isAimingBow) targetFov = 54;
    else if (this.isSprinting) targetFov = 74;
    else if (this.isCrouching) targetFov = 63;

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    if (this.firstPerson) {
      this.camera.position.set(this.position.x, eyeY, this.position.z);
      const target = this.camera.position.clone().add(lookDir);
      this.camera.lookAt(target);
      this.fpRig.position.copy(this.camera.position);
      this.fpRig.quaternion.copy(this.camera.quaternion);
      return;
    }

    // Tercera persona inteligente estilo aventura AAA
    const shoulderRight = this.isAimingBow ? 0.72 : 0.56;
    const shoulderOffset = new THREE.Vector3(
      Math.cos(this.yaw) * shoulderRight,
      this.isAimingBow ? 0.18 : 0.28,
      -Math.sin(this.yaw) * shoulderRight
    );
    const focusPoint = new THREE.Vector3(this.position.x, eyeY, this.position.z).add(shoulderOffset);

    let desiredDist = this.isAimingBow ? 2.45 : this.isSprinting ? 4.65 : 4.15;

    // Sondeo de colisión contra paredes, techos y pilares
    for (let d = 0.8; d <= desiredDist; d += 0.35) {
      const testPos = focusPoint.clone().addScaledVector(lookDir, -d);
      let blocked = false;
      for (const box of colliders) {
        if (box.containsPoint(testPos)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        desiredDist = Math.max(0.85, d - 0.35);
        break;
      }
    }

    const desiredPos = focusPoint.clone().addScaledVector(lookDir, -desiredDist);
    // Suavizado exponencial independiente de framerate
    const camLerp = 1 - Math.exp(-14 * dt);
    this.smoothCamPos.lerp(desiredPos, camLerp);
    const desiredLook = focusPoint.clone().addScaledVector(lookDir, 14);
    this.smoothLookAt.lerp(desiredLook, 1 - Math.exp(-18 * dt));

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
  }

  getAimDirection() {
    return new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();
  }

  getEyePosition() {
    return new THREE.Vector3(this.position.x, this.position.y + this.currentHeight * 0.85, this.position.z);
  }
}
