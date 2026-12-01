/**
 * InventorySystem.js
 * Administra herramientas/armas (teclas 1-5), botiquines (tecla 6),
 * flechas, recursos recolectados y sistema de fabricación/mejoras.
 */

import { TOOLS, SLOT_TO_TOOL, RECIPES } from '../core/Constants.js';

export class InventorySystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.unlockedTools = {
      knife: false,
      spear: false,
      bow: false,
      torch: false,
      pickaxe: false
    };
    this.toolLevels = {
      knife: 1,
      spear: 1,
      bow: 1,
      torch: 1,
      pickaxe: 1
    };
    this.activeSlot = 1;
    this.resources = {
      wood: 0,
      stone: 0,
      herbs: 0,
      fiber: 0,
      salvage: 0,
      crystal: 0
    };
    this.arrows = 0;
    this.medkits = 1;
    this.relicsTotal = 0;
    this.relicsCollectedIds = [];
  }

  unlockTool(toolId, bonusArrows = 0) {
    const isNew = !this.unlockedTools[toolId];
    this.unlockedTools[toolId] = true;
    if (bonusArrows > 0) this.arrows += bonusArrows;
    const slot = TOOLS[toolId]?.slot;
    if (isNew && slot) {
      this.activeSlot = slot;
    }
    return isNew;
  }

  isToolUnlocked(toolId) {
    return Boolean(this.unlockedTools[toolId]);
  }

  equipSlot(slot) {
    const toolId = SLOT_TO_TOOL[slot];
    if (!toolId || !this.unlockedTools[toolId]) return false;
    this.activeSlot = slot;
    return true;
  }

  getActiveToolId() {
    const toolId = SLOT_TO_TOOL[this.activeSlot];
    if (toolId && this.unlockedTools[toolId]) return toolId;
    // Buscar primera herramienta desbloqueada si la actual no lo está
    for (let s = 1; s <= 5; s++) {
      const id = SLOT_TO_TOOL[s];
      if (this.unlockedTools[id]) {
        this.activeSlot = s;
        return id;
      }
    }
    return null;
  }

  getActiveToolData() {
    const id = this.getActiveToolId();
    if (!id) return null;
    const base = TOOLS[id];
    const lvl = this.toolLevels[id] || 1;
    return {
      ...base,
      level: lvl,
      effectiveDamage: base.damage + (lvl - 1) * 9
    };
  }

  addResource(resId, amount = 1) {
    if (!(resId in this.resources)) return;
    this.resources[resId] += amount;
  }

  canCraft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    for (const [resId, qty] of Object.entries(recipe.cost)) {
      if ((this.resources[resId] || 0) < qty) return false;
    }
    return true;
  }

  craft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe || !this.canCraft(recipeId)) return { ok: false, message: 'Recursos insuficientes.' };

    for (const [resId, qty] of Object.entries(recipe.cost)) {
      this.resources[resId] -= qty;
    }

    if (recipe.resultType === 'consumable') {
      if (recipe.resultId === 'medkits') this.medkits += recipe.amount;
      if (recipe.resultId === 'arrows') this.arrows += recipe.amount;
      return { ok: true, message: `${recipe.name} completado.` };
    }

    if (recipe.resultType === 'tool') {
      const id = recipe.resultId;
      if (!this.unlockedTools[id]) {
        this.unlockTool(id, recipe.bonusArrows || 0);
        return { ok: true, message: `¡${TOOLS[id].name} desbloqueado!` };
      } else {
        this.toolLevels[id] += 1;
        if (recipe.bonusArrows) this.arrows += recipe.bonusArrows;
        return { ok: true, message: `${TOOLS[id].name} mejorado a Nivel ${this.toolLevels[id]}.` };
      }
    }

    if (recipe.resultType === 'upgrade') {
      const id = recipe.resultId;
      if (!this.unlockedTools[id]) {
        this.unlockedTools[id] = true;
      } else {
        this.toolLevels[id] += 1;
      }
      return { ok: true, message: `${TOOLS[id].name} mejorado a Nivel ${this.toolLevels[id]}.` };
    }

    return { ok: false, message: 'Receta desconocida.' };
  }

  serialize() {
    return {
      unlockedTools: { ...this.unlockedTools },
      toolLevels: { ...this.toolLevels },
      activeSlot: this.activeSlot,
      resources: { ...this.resources },
      arrows: this.arrows,
      medkits: this.medkits,
      relicsTotal: this.relicsTotal,
      relicsCollectedIds: [...this.relicsCollectedIds]
    };
  }

  deserialize(data) {
    if (!data) return;
    this.reset();
    Object.assign(this.unlockedTools, data.unlockedTools || {});
    Object.assign(this.toolLevels, data.toolLevels || {});
    this.activeSlot = data.activeSlot ?? 1;
    Object.assign(this.resources, data.resources || {});
    this.arrows = data.arrows ?? 0;
    this.medkits = data.medkits ?? 1;
    this.relicsTotal = data.relicsTotal ?? 0;
    this.relicsCollectedIds = [...(data.relicsCollectedIds || [])];
  }
}
