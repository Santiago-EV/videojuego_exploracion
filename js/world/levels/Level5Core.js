/**
 * Level5Core.js — Nivel 5: El Núcleo de la Isla
 * Santuario cristalino monumental con anillos orbitales luminosos,
 * pilares antiguos de cobertura, Jefe Final (Coloso del Núcleo Magnético)
 * y embarcadero secreto de evacuación.
 */

import * as THREE from 'three';

export function buildLevel5(lm, player) {
  lm.particles.setupAmbient('magnetic');
  lm.killY = -12;
  const b = lm.builder;

  // Pasarela ceremonial de entrada con arco ciclópeo
  lm.addBox(0, -0.5, 22, 12, 1, 18, 'ruins');
  b.addTempleArch(0, 0, 15, 10, 7.2, 2.2, 0);

  // Arena monumental del Reactor Magnético
  lm.addBox(0, -0.5, -8, 46, 1, 44, 'ruins', 0xdbeafe);
  b.addRuinedWall(-21, 0, -8, 2.5, 7.0, 42);
  b.addRuinedWall(21, 0, -8, 2.5, 7.0, 42);

  // Coberturas tácticas arquitectónicas
  lm.addRuinPillar(-11, 0, -4, 4.8);
  lm.addRuinPillar(11, 0, -4, 4.8);
  lm.addRuinPillar(-11, 0, -16, 4.8);
  lm.addRuinPillar(11, 0, -16, 4.8);
  b.addRuinedWall(0, 0, -21.5, 6.0, 3.0, 2.4);

  // Reactor cristalino central flotante + anillos de energía (emisión Bloom)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 9.5, -28);
  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(3.2, 0),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.2,
      roughness: 0.1
    })
  );
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(5.2, 0.16, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(6.5, 0.12, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  ring2.rotation.x = Math.PI / 3;
  const coreLight = new THREE.PointLight(0x22d3ee, 4.2, 48);
  coreGroup.add(coreCrystal, ring1, ring2, coreLight);
  lm.levelGroup.add(coreGroup);

  // Muelle de evacuación y océano subterráneo detrás del reactor
  lm.addBox(0, -0.5, -38, 14, 1, 16, 'wood');
  b.addTempleArch(0, 0, -31.5, 11, 7.5, 2.2, 0);
  lm.addWaterPlane(0, -1.2, -55, 140, 48);

  // Lancha de escape amarrada junto al portal
  const boat = lm.addBox(3.5, 0.1, -43.5, 2.4, 0.9, 5.2, 'wood', 0x854d0e, false);
  boat.rotation.y = 0.25;

  player.setPosition(0, 0.2, 27, 0);
  lm.objectiveTargetPos.set(0, 1.5, -10);

  lm.interactables.setObjectives([
    { id: 'l5_crystals', text: 'Destruye los 3 cristales de escudo del Coloso (0/3)', secondary: false },
    { id: 'l5_boss', text: 'Derrota al Coloso del Núcleo Magnético', secondary: false },
    { id: 'l5_escape', text: 'Aborda la lancha de evacuación para escapar de la isla', secondary: false, isExitStep: true },
    { id: 'l5_relic', text: 'Secundario: Descifra la Crónica del Núcleo', secondary: true }
  ]);

  lm.interactables.addCampfire(0, 0, 18, null, true);

  lm.interactables.addSupplyPickup('arrows', 15, -4, 0, 17);
  lm.interactables.addSupplyPickup('medkits', 2, 4, 0, 17);
  lm.interactables.addSupplyPickup('arrows', 12, -14, 0, -14);
  lm.interactables.addSupplyPickup('medkits', 1, 14, 0, -14);
  lm.interactables.addDestructible('urn', -5, 0, 19, lm.colliders, { arrows: 8 });
  lm.interactables.addDestructible('urn', 5, 0, 19, lm.colliders, { medkits: 1 });

  lm.interactables.addRelic('relic_5_chronicle', 'Crónica del Primer Guardián', -15, 0, 4, 'l5_relic');

  const boss = lm.enemies.spawnEnemy('boss', 0, 0, -10, { id: 'final_boss', shielded: true });
  boss._onDeathHook = () => {
    lm.interactables.completeObjective('l5_boss');
    lm.objectiveTargetPos.set(0, 1.5, -43);
  };

  let crystalsBroken = 0;
  const onPylonBroken = () => {
    crystalsBroken++;
    const obj = lm.interactables.objectives.find((o) => o.id === 'l5_crystals');
    if (obj) {
      obj.text = `Destruye los 3 cristales de escudo del Coloso (${Math.min(3, crystalsBroken)}/3)`;
      if (crystalsBroken >= 3) {
        obj.done = true;
        boss.shielded = false;
      }
      lm.interactables._emitObjectives();
    }
  };

  lm.interactables.addTargetCrystal(-14, 0, -8, true, onPylonBroken);
  lm.interactables.addTargetCrystal(14, 0, -8, true, onPylonBroken);
  lm.interactables.addTargetCrystal(0, 0, -24, true, onPylonBroken);

  lm.interactables.addLevelPortal(0, 0, -43, 'Escapar de la isla en la lancha [E]');

  lm.addCinematicTrigger(0, 0, 12, 4.5, new THREE.Vector3(0, 5.0, -14), 'EL COLOSO DEL NÚCLEO MAGNÉTICO', 3.4);
}
