/**
 * Level2Jungle.js — Nivel 2: Selva de los Ecos
 * Ecosistema tropical denso con árboles gigantes, helechos dinámicos,
 * escalinata selvática, puente derrumbado sobre barranco, mecanismo secreto
 * para puerta oculta y obtención de Lanza artesanal [2] y Arco [3].
 */

import * as THREE from 'three';

export function buildLevel2(lm, player, inventory) {
  lm.particles.setupAmbient('spores');
  lm.killY = -12;
  const b = lm.builder;

  // Terrazas selváticas conectadas por escalinatas de piedra antigua
  lm.addBox(0, -0.5, 10, 34, 1, 24, 'grass');
  b.addRuinedStaircase(0, 0.0, -1.0, 6.5, 1.9, 3.8, -1);
  lm.addBox(0, 0.8, -13, 30, 2.2, 22, 'grass');
  b.addRuinedStaircase(0, 1.9, -23.0, 6.5, 2.0, 3.8, -1);
  lm.addBox(0, 2.4, -37, 32, 3.0, 24, 'grass');

  // Risco arqueológico escalable en lateral izquierdo (Reliquia + cofre)
  lm.addBox(-11.5, 4.2, -16, 7.5, 5.0, 9.5, 'mossyStone');
  lm.addClimbWall(-7.5, 3.6, -16, 0.5, 5.2, 3.8);
  b.addTempleArch(-11.5, 6.7, -18.5, 5.5, 4.2, 1.4, 0);

  // Puente antiguo parcialmente derrumbado hacia el atrio del templo
  b.addCollapsedBridge(0, 4.2, -54, 6.5, 11.5, 0, 1.6);
  lm.addBox(0, 4.0, -66, 16, 1.5, 14, 'ruins');
  b.addTempleArch(0, 4.75, -60.5, 8.8, 6.2, 2.2, 0);

  // Sala oculta tras puerta rúnica al este de la terraza 3
  const secretDoor = lm.interactables.addAncientDoor(12.0, 3.9, -36, 4.0, 3.8, 1.2, lm.colliders);
  b.addRuinedWall(14.5, 3.9, -36, 1.5, 4.2, 9.0);
  lm.interactables.addSecretMechanism(7.8, 3.9, -32, 'Girar monolito secreto [E]', () => {
    secretDoor.open();
  });
  lm.interactables.addChest(13.2, 3.9, -39, { crystal: 2, salvage: 3, arrows: 8, medkits: 1 }, 'Abrir cofre de la cámara oculta [E]');

  // Acantilados de contorno y arcos de ruinas intermedios
  lm.addBox(-18, 5, -24, 3, 13, 98, 'rock');
  lm.addBox(18, 5, -24, 3, 13, 98, 'rock');
  b.addTempleArch(0, 1.9, -5.5, 8.2, 5.4, 1.8, 0);
  lm.addRuinPillar(-5.5, 4.75, -64, 5.8);
  lm.addRuinPillar(5.5, 4.75, -64, 5.8);

  // Vegetación tropical exuberante y hierba dinámica
  for (const [tx, ty, tz, s] of [
    [-10, 0, 8, 1.2], [10, 0, 5, 1.15], [-10.5, 1.9, -6, 1.1], [10.5, 1.9, -15, 1.25],
    [-10, 3.9, -32, 1.2], [11.5, 3.9, -43, 1.1], [8.5, 3.9, -27, 1.0]
  ]) {
    b.addTropicalTree(tx, ty, tz, s);
  }
  b.addFernCluster(-6, 0, 10, 5);
  b.addFernCluster(7, 1.9, -12, 6);
  b.addFernCluster(-7, 3.9, -37, 6);
  b.addGrassField(0, 0.0, 10, 22, 16, 170, 0x2d6b38);
  b.addGrassField(0, 1.9, -13, 20, 14, 170, 0x357a40);
  b.addGrassField(0, 3.9, -37, 20, 16, 170, 0x3c8444);

  player.setPosition(0, 0.2, 18, 0);
  lm.objectiveTargetPos.set(0, 5.5, -68);

  lm.interactables.setObjectives([
    { id: 'l2_camp', text: 'Asegura el campamento de exploradores y obtén Lanza [2] y Arco [3]', secondary: false },
    { id: 'l2_beasts', text: 'Elimina a la fauna hostil de la espesura (0/3)', secondary: false },
    { id: 'l2_gate', text: 'Activa el sello de entrada del templo con el Arco [3]', secondary: false },
    { id: 'l2_relic', text: 'Secundario: Escala el risco oeste y recupera el Ídolo de Jade', secondary: true }
  ]);

  lm.interactables.addCampfire(3.5, 0, 10, null, true);

  if (!inventory.isToolUnlocked('spear')) {
    lm.interactables.addToolPickup('spear', -4.5, 0, 6.0);
  }
  if (!inventory.isToolUnlocked('bow')) {
    lm.interactables.addToolPickup('bow', 0, 1.9, -10.0, 'l2_camp', 10);
  } else {
    lm.interactables.completeObjective('l2_camp');
    lm.interactables.addSupplyPickup('arrows', 8, 0, 1.9, -10.0);
  }

  lm.interactables.addResourceNode('wood', -6, 0, 12, 3);
  lm.interactables.addResourceNode('fiber', 7, 0, 13, 3);
  lm.interactables.addResourceNode('herbs', 8, 1.9, -8, 3);
  lm.interactables.addResourceNode('stone', -8, 3.9, -36, 3);
  lm.interactables.addSupplyPickup('medkits', 1, 6, 3.9, -30);
  lm.interactables.addDestructible('urn', -4.2, 4.75, -62.5, lm.colliders, { arrows: 5 });
  lm.interactables.addDestructible('urn', 4.2, 4.75, -62.5, lm.colliders, { resId: 'herbs', amount: 2 });

  lm.interactables.addRelic('relic_2_idol', 'Ídolo de Jade Resonante', -11.5, 6.7, -16, 'l2_relic');

  let kills = 0;
  const trackKill = () => {
    kills++;
    const obj = lm.interactables.objectives.find((o) => o.id === 'l2_beasts');
    if (obj) {
      obj.text = `Elimina a la fauna hostil de la espesura (${Math.min(3, kills)}/3)`;
      if (kills >= 3) obj.done = true;
      lm.interactables._emitObjectives();
    }
  };
  const e1 = lm.enemies.spawnEnemy('wolf', -3, 1.9, -18);
  const e2 = lm.enemies.spawnEnemy('stalker', 4, 3.9, -31);
  const e3 = lm.enemies.spawnEnemy('stalker', -4, 3.9, -41);
  e1._onDeathHook = trackKill;
  e2._onDeathHook = trackKill;
  e3._onDeathHook = trackKill;

  lm.interactables.addTargetCrystal(0, 4.8, -60.5, false, () => {
    lm.interactables.completeObjective('l2_gate');
  });

  lm.interactables.addLevelPortal(0, 4.75, -68.5, 'Descender a las Ruinas Enterradas [E]');

  lm.addCinematicTrigger(0, 3.9, -44, 4.5, new THREE.Vector3(0, 7.0, -61), 'PUENTE DEL TEMPLO PERDIDO', 3.0);
}
