/**
 * Level3Ruins.js — Nivel 3: Ruinas Enterradas
 * Santuario subterráneo con cámaras columnadas, túneles de cueva, plataformas
 * sobre el abismo, puzle de braseros con puerta antigua, paso agachado,
 * Pico de exploración [5] y muro agrietado hacia la cámara del Guardián.
 */

import * as THREE from 'three';

export function buildLevel3(lm, player, inventory) {
  lm.particles.setupAmbient('dust');
  lm.killY = -12;
  const b = lm.builder;

  // Cámara inicial de entrada y túnel abovedado
  lm.addBox(0, -0.5, 16, 22, 1, 18, 'ruins');
  b.addCaveTunnel(0, 0, 16, 15, 6.5, 16, 0, true);

  // Plataformas de piedra tallada sobre el abismo subterráneo
  lm.addBox(0, 0.0, 2, 7, 1, 6, 'ruins');
  lm.addBox(-4.5, 0.7, -6, 6, 1, 6, 'mossyStone');
  lm.addBox(4.5, 1.3, -13, 6, 1, 6, 'ruins');

  // Gran sala central hipóstila
  lm.addBox(0, 1.5, -28, 30, 1.2, 22, 'ruins');
  lm.addRuinPillar(-9.5, 2.1, -22, 7.2);
  lm.addRuinPillar(9.5, 2.1, -22, 7.2);
  lm.addRuinPillar(-9.5, 2.1, -34, 7.2);
  lm.addRuinPillar(9.5, 2.1, -34, 7.2);
  b.addTempleArch(0, 2.1, -19.5, 10, 6.2, 2.0, 0);

  // Galería lateral secreta (izquierda) con mecanismo y cofre
  lm.addBox(-17, 1.5, -28, 8, 1.2, 12, 'mossyStone');
  b.addCaveTunnel(-17, 2.1, -28, 6.5, 4.4, 11, 0, true);
  lm.interactables.addChest(-18.5, 2.1, -28, { crystal: 2, salvage: 3, medkits: 1 }, 'Abrir cofre rúnico [E]');

  // Pasillo estrecho agachado (altura libre 1.4m: requiere agacharse con Ctrl/Z)
  lm.addBox(-4, 4.0, -42, 4, 4, 8, 'ruins');
  lm.addBox(4, 4.0, -42, 4, 4, 8, 'ruins');
  lm.addBox(0, 4.6, -42, 12, 2.2, 8, 'ruins');
  lm.addBox(0, 1.5, -46.5, 14, 1.2, 15, 'ruins');

  // Cámara del santuario final de las ruinas
  lm.addBox(0, 1.8, -64, 26, 1.2, 22, 'ruins');
  b.addTempleArch(0, 2.4, -56, 9, 6.4, 2.0, 0);
  b.addRuinedWall(-11, 2.4, -64, 1.5, 5.5, 18);
  b.addRuinedWall(11, 2.4, -64, 1.5, 5.5, 18);

  // Vegetación subterránea (enredaderas y helechos cerca de grietas de luz)
  b.addFernCluster(-7, 2.1, -26, 4);
  b.addFernCluster(7, 2.1, -30, 4);

  player.setPosition(0, 0.2, 21, 0);
  lm.objectiveTargetPos.set(0, 3.2, -71);

  lm.interactables.setObjectives([
    { id: 'l3_pickaxe', text: 'Encuentra el Pico de exploración [5] en la sala central', secondary: false },
    { id: 'l3_braziers', text: 'Enciende los 2 braseros antiguos con tu Antorcha [4] (0/2)', secondary: false },
    { id: 'l3_wall', text: 'Fractura el muro agrietado con el Pico [5]', secondary: false },
    { id: 'l3_guardian', text: 'Derrota al Guardián de Piedra de la cámara interior', secondary: false },
    { id: 'l3_relic', text: 'Secundario: Halla la Tablilla de los Arquitectos', secondary: true }
  ]);

  lm.interactables.addCampfire(0, 0, 14, null, true);

  if (!inventory.isToolUnlocked('pickaxe')) {
    lm.interactables.addToolPickup('pickaxe', -7.5, 2.1, -28, 'l3_pickaxe');
  } else {
    lm.interactables.completeObjective('l3_pickaxe');
  }

  lm.interactables.addResourceNode('crystal', 9, 2.1, -28, 3);
  lm.interactables.addResourceNode('salvage', -6, 0, 15, 3);
  lm.interactables.addSupplyPickup('arrows', 8, 5, 2.1, -25);
  lm.interactables.addSupplyPickup('medkits', 1, 0, 2.1, -48);
  lm.interactables.addDestructible('urn', -6.5, 2.4, -59, lm.colliders, { arrows: 6 });
  lm.interactables.addDestructible('urn', 6.5, 2.4, -59, lm.colliders, { resId: 'crystal', amount: 1 });

  // Puerta rúnica en el pasillo que se abre al encender los 2 braseros
  const ritualDoor = lm.interactables.addAncientDoor(0, 2.1, -44.5, 4.2, 2.6, 1.0, lm.colliders);

  let litCount = 0;
  const onBrazierLit = () => {
    litCount++;
    const obj = lm.interactables.objectives.find((o) => o.id === 'l3_braziers');
    if (obj) {
      obj.text = `Enciende los 2 braseros antiguos con tu Antorcha [4] (${Math.min(2, litCount)}/2)`;
      if (litCount >= 2) {
        obj.done = true;
        ritualDoor.open();
      }
      lm.interactables._emitObjectives();
    }
  };
  lm.interactables.addBrazier(-6.5, 2.1, -21, onBrazierLit);
  lm.interactables.addBrazier(6.5, 2.1, -21, onBrazierLit);

  lm.interactables.addObstacle('crackedWall', 0, 2.1, -39.6, 4.2, 2.5, 1.4, lm.colliders, () => {
    lm.interactables.completeObjective('l3_wall');
  });

  lm.interactables.addRelic('relic_3_tablet', 'Tablilla Estelar', 9.2, 2.4, -66, 'l3_relic');

  lm.enemies.spawnEnemy('guardian', 0, 2.1, -30);
  const bossRoomGuard = lm.enemies.spawnEnemy('guardian', 0, 2.4, -63);
  bossRoomGuard._onDeathHook = () => lm.interactables.completeObjective('l3_guardian');

  lm.interactables.addLevelPortal(0, 2.4, -71, 'Ascender a la Montaña del Vigía [E]');

  lm.addCinematicTrigger(0, 2.1, -23, 4.5, new THREE.Vector3(0, 4.2, -33), 'SALA HIPÓSTILA SUBTERRÁNEA', 2.8);
}
