/**
 * Level4Mountain.js — Nivel 4: Montaña del Vigía
 * Ascenso vertical por acantilados con escaleras monumentales, puentes de montaña,
 * muros escalables, túnel de paso, repetidores magnéticos y Centinelas Antiguos.
 */

import * as THREE from 'three';

export function buildLevel4(lm, player) {
  lm.particles.setupAmbient('snow');
  lm.killY = -12;
  const b = lm.builder;

  // Base de la montaña
  lm.addBox(0, -0.5, 14, 26, 1, 22, 'rock');
  b.addRuinedWall(-11, 0, 12, 2, 4.5, 14);
  b.addRuinedWall(11, 0, 12, 2, 4.5, 14);

  // Primera terraza + muro escalable y atajo lateral de escalera rota
  lm.addBox(0, 1.5, -6, 24, 4, 16, 'rock');
  lm.addClimbWall(0, 1.5, 2.2, 5.6, 4.0, 0.6);
  b.addTempleArch(0, 3.5, -1.5, 8.5, 5.8, 1.8, 0);

  // Segunda terraza + puente de piedra sobre abismo de altura
  lm.addBox(0, 4.5, -26, 24, 4, 18, 'mossyStone');
  lm.addClimbWall(-5, 4.5, -16.8, 5.2, 4.2, 0.6);
  b.addCaveTunnel(8.5, 6.5, -26, 5.5, 4.0, 9.0, 0, true);
  lm.interactables.addChest(8.5, 6.5, -26, { crystal: 2, herbs: 3, arrows: 8, medkits: 1 }, 'Abrir alijo del vigía [E]');

  // Puente rocoso hacia la tercera terraza: Cumbre del Vigía
  b.addCollapsedBridge(5, 6.5, -36.5, 6.0, 4.2, 0, 0);
  lm.addBox(0, 8.2, -49, 28, 4.5, 22, 'ruins');
  lm.addClimbWall(5, 8.2, -37.8, 5.4, 4.5, 0.6);

  // Templete de observación en la cumbre
  b.addTempleArch(0, 10.45, -52, 11.5, 7.0, 2.4, 0);
  lm.addRuinPillar(-8.5, 10.45, -47, 6.5);
  lm.addRuinPillar(8.5, 10.45, -47, 6.5);

  // Vegetación alpina resistente e hierba en terrazas
  b.addTropicalTree(-9, 0, 14, 0.9);
  b.addTropicalTree(9, 3.5, -9, 0.85);
  b.addGrassField(0, 3.5, -6, 16, 12, 110, 0x3b6e4c);
  b.addGrassField(0, 6.5, -26, 16, 12, 110, 0x457a5a);

  player.setPosition(0, 0.2, 19, 0);
  lm.objectiveTargetPos.set(0, 11.2, -57);

  lm.interactables.setObjectives([
    { id: 'l4_relays', text: 'Activa los 2 cristales repetidores de la montaña con el Arco o Pico (0/2)', secondary: false },
    { id: 'l4_sentinels', text: 'Derrota a los Centinelas Antiguos de la cumbre (0/2)', secondary: false },
    { id: 'l4_relic', text: 'Secundario: Recupera la Lente del Observatorio', secondary: true }
  ]);

  lm.interactables.addCampfire(0, 0, 10, null, true);
  lm.interactables.addCampfire(0, 6.5, -24, null, false);

  lm.interactables.addResourceNode('crystal', -7, 3.5, -6, 3);
  lm.interactables.addResourceNode('salvage', 5, 6.5, -22, 4);
  lm.interactables.addResourceNode('herbs', -7, 6.5, -28, 3);
  lm.interactables.addSupplyPickup('arrows', 10, 4, 3.5, -5);
  lm.interactables.addSupplyPickup('medkits', 2, -4, 10.45, -45);
  lm.interactables.addDestructible('crate', -6, 10.45, -52, lm.colliders, { arrows: 8 });

  let relays = 0;
  const onRelay = () => {
    relays++;
    const obj = lm.interactables.objectives.find((o) => o.id === 'l4_relays');
    if (obj) {
      obj.text = `Activa los 2 cristales repetidores de la montaña (${Math.min(2, relays)}/2)`;
      if (relays >= 2) obj.done = true;
      lm.interactables._emitObjectives();
    }
  };
  lm.interactables.addTargetCrystal(-8, 3.5, -10, false, onRelay);
  lm.interactables.addTargetCrystal(8, 10.45, -46, false, onRelay);

  lm.interactables.addRelic('relic_4_lens', 'Lente del Vigía', -10, 10.45, -55, 'l4_relic');

  lm.enemies.spawnEnemy('stalker', 4, 3.5, -7);
  lm.enemies.spawnEnemy('guardian', -4, 6.5, -26);

  let sentinelsDown = 0;
  const onSentinelKill = () => {
    sentinelsDown++;
    const obj = lm.interactables.objectives.find((o) => o.id === 'l4_sentinels');
    if (obj) {
      obj.text = `Derrota a los Centinelas Antiguos de la cumbre (${Math.min(2, sentinelsDown)}/2)`;
      if (sentinelsDown >= 2) obj.done = true;
      lm.interactables._emitObjectives();
    }
  };
  const s1 = lm.enemies.spawnEnemy('sentinel', -5, 10.45, -48);
  const s2 = lm.enemies.spawnEnemy('sentinel', 5, 10.45, -50);
  s1._onDeathHook = onSentinelKill;
  s2._onDeathHook = onSentinelKill;

  lm.interactables.addLevelPortal(0, 10.45, -57, 'Entrar al Núcleo de la Isla [E]');

  lm.addCinematicTrigger(0, 10.45, -41, 4.5, new THREE.Vector3(0, 14.0, -52), 'CUMBRE DEL OBSERVATORIO', 3.0);
}
