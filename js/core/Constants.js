/**
 * Constants.js
 * Definiciones globales escalables para armas, herramientas, recursos,
 * recetas de fabricación, habilidades y estructura de los 5 niveles.
 */

export const SAVE_STORAGE_KEY = 'ecos_horizonte_magnetico_save_v1';

export const TOOLS = {
  knife: {
    id: 'knife',
    slot: 1,
    name: 'Cuchillo de supervivencia',
    icon: '🗡️',
    type: 'melee',
    damage: 18,
    range: 2.5,
    cooldown: 0.38,
    description: 'Arma cuerpo a cuerpo rápida. Sirve para recolectar fibras y defenderte de cerca.'
  },
  spear: {
    id: 'spear',
    slot: 2,
    name: 'Lanza artesanal',
    icon: '🔱',
    type: 'melee',
    damage: 32,
    range: 3.7,
    cooldown: 0.62,
    description: 'Mayor alcance y penetración contra bestias salvajes y guardianes blindados.'
  },
  bow: {
    id: 'bow',
    slot: 3,
    name: 'Arco y flechas',
    icon: '🏹',
    type: 'ranged',
    damage: 38,
    range: 45,
    cooldown: 0.55,
    description: 'Ataque a distancia preciso. Permite activar interruptores lejanos y cristales resonantes.'
  },
  torch: {
    id: 'torch',
    slot: 4,
    name: 'Antorcha',
    icon: '🔥',
    type: 'utility',
    damage: 20,
    range: 2.6,
    cooldown: 0.5,
    description: 'Ilumina zonas oscuras, quema maleza espinosa y enciende braseros antiguos.'
  },
  pickaxe: {
    id: 'pickaxe',
    slot: 5,
    name: 'Pico de exploración',
    icon: '⛏️',
    type: 'utility',
    damage: 28,
    range: 2.8,
    cooldown: 0.58,
    description: 'Rompe muros agrietados, extrae minerales magnéticos y mejora la escalada en roca.'
  }
};

export const SLOT_TO_TOOL = {
  1: 'knife',
  2: 'spear',
  3: 'bow',
  4: 'torch',
  5: 'pickaxe'
};

export const RESOURCES = {
  wood: { id: 'wood', name: 'Madera', icon: '🪵' },
  stone: { id: 'stone', name: 'Piedra', icon: '🪨' },
  herbs: { id: 'herbs', name: 'Hierbas', icon: '🌿' },
  fiber: { id: 'fiber', name: 'Fibras', icon: '🧵' },
  salvage: { id: 'salvage', name: 'Chatarra', icon: '⚙️' },
  crystal: { id: 'crystal', name: 'Cristal Magnético', icon: '💎' }
};

export const RECIPES = [
  {
    id: 'craft_medkit',
    name: 'Fabricar Botiquín',
    desc: 'Restaura 45 PS al instante al usarse [Tecla 6].',
    cost: { herbs: 2, fiber: 1 },
    resultType: 'consumable',
    resultId: 'medkits',
    amount: 1
  },
  {
    id: 'craft_arrows',
    name: 'Fabricar Flechas (x5)',
    desc: 'Munición para el Arco y flechas.',
    cost: { wood: 2, stone: 1, fiber: 1 },
    resultType: 'consumable',
    resultId: 'arrows',
    amount: 5
  },
  {
    id: 'craft_spear',
    name: 'Forjar Lanza artesanal [2]',
    desc: 'Desbloquea o mejora la lanza de largo alcance (+10 daño por nivel).',
    cost: { wood: 3, stone: 2, fiber: 2 },
    resultType: 'tool',
    resultId: 'spear'
  },
  {
    id: 'craft_bow',
    name: 'Construir Arco de caza [3]',
    desc: 'Desbloquea o mejora el arco y otorga +6 flechas.',
    cost: { wood: 3, fiber: 3, salvage: 1 },
    resultType: 'tool',
    resultId: 'bow',
    bonusArrows: 6
  },
  {
    id: 'craft_pickaxe',
    name: 'Reforzar Pico de exploración [5]',
    desc: 'Desbloquea o mejora el pico para romper muros y extraer cristales.',
    cost: { wood: 2, salvage: 3, stone: 2 },
    resultType: 'tool',
    resultId: 'pickaxe'
  },
  {
    id: 'upgrade_knife',
    name: 'Afilar Cuchillo [1]',
    desc: 'Aumenta el daño del Cuchillo de supervivencia (+8 daño).',
    cost: { stone: 2, salvage: 2 },
    resultType: 'upgrade',
    resultId: 'knife'
  }
];

export const SKILLS = [
  {
    id: 'vitality',
    name: 'Vitalidad de Náufrago',
    maxRank: 4,
    desc: '+25 Salud máxima y +15% eficacia de botiquines por rango.'
  },
  {
    id: 'strength',
    name: 'Instinto de Combate',
    maxRank: 4,
    desc: '+18% daño con todas las armas cuerpo a cuerpo y arco por rango.'
  },
  {
    id: 'agility',
    name: 'Agilidad de Escalador',
    maxRank: 4,
    desc: '+10% velocidad de carrera/escalada y +20 energía máxima por rango.'
  },
  {
    id: 'survival',
    name: 'Ingeniería de Campo',
    maxRank: 4,
    desc: '+20% XP obtenida y probabilidad de doble recurso al recolectar.'
  }
];

export const LEVELS_META = [
  {
    index: 0,
    tag: 'NIVEL 1',
    name: 'Costa del Naufragio',
    story: 'Despiertas entre los restos ardientes de tu embarcación tras una tormenta geomagnética. Encuentra tus primeras herramientas, enciende la hoguera de señales y ábrete paso hacia el interior.',
    skyColor: 0x1a2634,
    fogColor: 0x182532,
    fogDensity: 0.013,
    ambientColor: 0x6b8299,
    sunColor: 0xffb36b,
    startTimeOfDay: 0.62,
    indoor: false
  },
  {
    index: 1,
    tag: 'NIVEL 2',
    name: 'Selva de los Ecos',
    story: 'La espesura oculta senderos elevados, fauna territorial y monolitos antiguos que zumban con energía residual. Fabrica armamento mejorado y localiza la entrada del templo.',
    skyColor: 0x132622,
    fogColor: 0x183026,
    fogDensity: 0.014,
    ambientColor: 0x5c8a72,
    sunColor: 0xd9f99d,
    startTimeOfDay: 0.18,
    indoor: false
  },
  {
    index: 2,
    tag: 'NIVEL 3',
    name: 'Ruinas Enterradas',
    story: 'Un santuario subterráneo de piedra tallada. Usa la antorcha para encender los braseros rituales, el arco para activar sellos lejanos y el pico para abrir brechas en la roca.',
    skyColor: 0x070a12,
    fogColor: 0x0b101b,
    fogDensity: 0.019,
    ambientColor: 0x4b5c78,
    sunColor: 0x93c5fd,
    startTimeOfDay: 0.78,
    indoor: true
  },
  {
    index: 3,
    tag: 'NIVEL 4',
    name: 'Montaña del Vigía',
    story: 'Acantilados azotados por el viento donde los antiguos instalaron repetidores magnéticos. Escala hacia la cumbre, resiste a los guardianes de élite y activa la baliza superior.',
    skyColor: 0x1d2638,
    fogColor: 0x223047,
    fogDensity: 0.011,
    ambientColor: 0x7c8ea8,
    sunColor: 0xfde68a,
    startTimeOfDay: 0.44,
    indoor: false
  },
  {
    index: 4,
    tag: 'NIVEL 5',
    name: 'El Núcleo de la Isla',
    story: 'En las profundidades late un reactor cristalino prehistórico que distorsiona la brújula del mundo. Derrota al Coloso del Núcleo Magnético y escapa hacia el embarcadero secreto.',
    skyColor: 0x050914,
    fogColor: 0x081122,
    fogDensity: 0.014,
    ambientColor: 0x3b6080,
    sunColor: 0x38bdf8,
    startTimeOfDay: 0.76,
    indoor: true
  }
];
