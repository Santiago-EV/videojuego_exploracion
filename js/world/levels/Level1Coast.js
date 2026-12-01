/**
 * Level1Coast.js — Nivel 1: Costa del Naufragio
 * Tormenta nocturna/crepuscular, restos detallados del navío con fuego,
 * cueva costera oculta, arcos antiguos cubiertos de enredaderas, tutorial
 * interactivo completo y obtención de Cuchillo [1] y Antorcha [4].
 */

import * as THREE from 'three';

export function buildLevel1(lm, player, inventory) {
  lm.particles.setupAmbient('rain');
  lm.killY = -10;
  const b = lm.builder;

  // Océano nocturno circundante
  lm.addWaterPlane(0, -0.6, -15, 190, 190);

  // Playa principal y sendero elevado hacia las ruinas de entrada a la selva
  lm.addBox(0, -0.5, 4, 36, 1, 28, 'sand');
  lm.addBox(0, -0.5, -20, 28, 1, 22, 'sand');
  lm.addBox(0, 0.2, -39, 24, 2.2, 18, 'mossyStone');

  // Escalinata de piedra antigua que conecta la playa con el umbral selvático
  b.addRuinedStaircase(0, 0.0, -29.2, 7.0, 1.3, 4.4, -1);

  // Acantilados erosionados y muros en ruinas laterales
  lm.addBox(-17, 4.0, -14, 4, 9, 72, 'rock');
  lm.addBox(17, 4.0, -14, 4, 9, 72, 'rock');
  b.addRuinedWall(-12.5, 0, -24, 6.5, 3.2, 1.5);
  b.addRuinedWall(12.5, 0, -24, 6.5, 3.2, 1.5);

  // Restos detallados del navío naufragado + fogata ardiente
  const hull = lm.addBox(-6.0, 1.35, 8.5, 5.2, 2.6, 10.5, 'wood', 0x6c4728);
  hull.rotation.z = 0.22;
  hull.rotation.y = 0.28;
  const mast = lm.addBox(-6.2, 3.2, 7.5, 0.55, 6.0, 0.55, 'wood', 0x4b311c);
  mast.rotation.z = 0.52;
  const wreckFire = new THREE.PointLight(0xff7722, 2.6, 14);
  wreckFire.position.set(-4.5, 2.2, 8.0);
  lm.levelGroup.add(wreckFire);

  // Cueva costera lateral explorables (izq) con cofre antiguo
  b.addCaveTunnel(-10.5, 0, -6.5, 6.2, 4.2, 10.5, Math.PI * 0.5, false);
  lm.interactables.addChest(-11.5, 0, -6.5, { wood: 3, salvage: 3, herbs: 2, medkits: 1 }, 'Abrir cofre del naufragio [E]');

  // Mirador antiguo escalable al este (reliquia secundaria)
  lm.addBox(10.0, 2.0, -6, 6.5, 4.0, 6.5, 'ruins');
  lm.addClimbWall(6.5, 2.0, -6, 0.5, 4.0, 3.4);
  b.addRuinedWall(12.2, 4.0, -6, 1.0, 1.8, 5.5);

  // Arco monumental frente a la entrada de la selva
  b.addTempleArch(0, 1.3, -34.5, 9.5, 6.2, 2.2, 0);

  // Vegetación costera tropical, helechos e hierba dinámica
  for (const [tx, ty, tz, s] of [
    [-11, 0, -15, 1.05], [11, 0, -22, 1.15], [-9, 1.3, -38, 1.1],
    [10, 1.3, -40, 1.2], [11, 0, 6, 0.95]
  ]) {
    b.addTropicalTree(tx, ty, tz, s);
  }
  b.addFernCluster(-8, 0, -14, 5);
  b.addFernCluster(9, 0, -16, 5);
  b.addFernCluster(-6, 1.3, -37, 4);
  b.addGrassField(0, 0.0, -16, 20, 16, 140, 0x2f683a);
  b.addGrassField(0, 1.3, -39, 18, 12, 120, 0x387442);

  // Spawn del jugador y objetivo
  player.setPosition(0, 0.2, 13.5, 0);
  lm.objectiveTargetPos.set(0, 1.5, -43);

  // Objetivos intactos del Nivel 1
  lm.interactables.setObjectives([
    { id: 'l1_knife', text: 'Recoge el Cuchillo de supervivencia entre los restos [E]', secondary: false },
    { id: 'l1_gather', text: 'Recolecta recursos de la costa (Madera o Hierbas)', secondary: false },
    { id: 'l1_torch', text: 'Obtén la Antorcha [4] y quema la maleza del paso', secondary: false },
    { id: 'l1_wolf', text: 'Derrota al Lobo Feral que merodea el sendero', secondary: false },
    { id: 'l1_camp', text: 'Enciende la hoguera de señales para guardar progreso [E]', secondary: false },
    { id: 'l1_relic', text: 'Secundario: Escala el risco este y halla la Brújula Antigua', secondary: true }
  ]);

  if (!inventory.isToolUnlocked('knife')) {
    lm.interactables.addToolPickup('knife', -2.5, 0, 7.5, 'l1_knife');
  } else {
    lm.interactables.completeObjective('l1_knife');
  }
  if (!inventory.isToolUnlocked('torch')) {
    lm.interactables.addToolPickup('torch', 4.5, 0, -10.5);
  }

  // Recursos, destructibles y reliquia
  lm.interactables.addResourceNode('wood', 3.5, 0, 6.5, 3);
  lm.interactables.addResourceNode('herbs', -5.5, 0, -1.5, 2);
  lm.interactables.addResourceNode('fiber', 5.5, 0, -2.0, 3);
  lm.interactables.addResourceNode('salvage', -7.5, 0, 5.0, 3);
  lm.interactables.addResourceNode('stone', -3.0, 0, -16.0, 3);
  lm.interactables.addDestructible('crate', 2.8, 0, 10.0, lm.colliders, { resId: 'salvage', amount: 2 });
  lm.interactables.addDestructible('crate', -2.2, 0, -13.5, lm.colliders, { resId: 'wood', amount: 2 });

  lm.interactables.addRelic('relic_1_compass', 'Brújula Geomagnética Antigua', 10.0, 4.0, -6.0, 'l1_relic');
  lm.interactables.addCampfire(0, 0, -18, 'l1_camp', false);

  const wolf = lm.enemies.spawnEnemy('wolf', 0, 0, -26, { id: 'l1_wolf_enemy' });
  wolf._onDeathHook = () => lm.interactables.completeObjective('l1_wolf');

  lm.interactables.addObstacle('thorns', 0, 1.3, -33.2, 7.5, 3.2, 1.4, lm.colliders, () => {
    lm.interactables.completeObjective('l1_torch');
  });

  lm.interactables.addLevelPortal(0, 1.3, -43, 'Entrar en la Selva de los Ecos [E]');

  // Transición cinematográfica al descubrir el arco antiguo
  lm.addCinematicTrigger(0, 0, -22, 4.0, new THREE.Vector3(0, 4.2, -34.5), 'UMBRAL DE LA SELVA ANTIGUA', 2.8);

  // Tutorial interactivo
  lm.addTutorialTrigger(0, 0, 13.5, 5.0, 'tut_move_cam', '1. Movimiento y Cámara', 'Usa las Flechas direccionales (o WASD) para caminar. Haz clic en la pantalla para girar la cámara. Shift corre, Espacio salta y Ctrl agacha.', 'Camina hacia los restos del barco frente a ti.');
  lm.addTutorialTrigger(0, 0, 6.5, 4.5, 'tut_view_collect', '2. Cambio de Vista y Recolección', 'Pulsa [C] para alternar entre 3ª y 1ª persona. Acércate a los objetos brillantes y pulsa [E] para recoger herramientas, cofres y recursos.', 'Pulsa [C] para probar la vista y [E] para recoger tu equipo.');
  lm.addTutorialTrigger(0, 0, -6.0, 5.0, 'tut_inventory', '3. Inventario y Fabricación', 'Pulsa [I] para abrir el Inventario. Allí puedes fabricar botiquines o armas con los recursos recolectados y gastar Puntos de Habilidad.', 'Explora la cueva lateral o recoge la Antorcha [4].');
  lm.addTutorialTrigger(0, 0, -16.5, 5.2, 'tut_save_combat', '4. Guardado de Progreso y Combate', 'Enciende la hoguera con [E] para curarte y guardar en tu navegador (también desde [ESC]). Equipa armas con [1–5] y ataca con Clic Izquierdo.', 'Enciende la hoguera, derrota al Lobo y quema la maleza con [4].');
}
