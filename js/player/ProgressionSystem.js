/**
 * ProgressionSystem.js
 * Gestiona Salud, Energía, Experiencia (XP), Niveles de personaje y Puntos de Habilidad.
 */

import { SKILLS } from '../core/Constants.js';

export class ProgressionSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 100;
    this.skillPoints = 0;
    this.skills = {
      vitality: 0,
      strength: 0,
      agility: 0,
      survival: 0
    };
    this.hp = 100;
    this.stamina = 100;
  }

  get maxHp() {
    return 100 + this.skills.vitality * 25;
  }

  get maxStamina() {
    return 100 + this.skills.agility * 20;
  }

  getDamageMultiplier() {
    return 1 + this.skills.strength * 0.18;
  }

  getSpeedMultiplier() {
    return 1 + this.skills.agility * 0.1;
  }

  getXpMultiplier() {
    return 1 + this.skills.survival * 0.2;
  }

  getHealMultiplier() {
    return 1 + this.skills.vitality * 0.15;
  }

  getDoubleHarvestChance() {
    return this.skills.survival * 0.2;
  }

  addXp(baseAmount) {
    const gained = Math.round(baseAmount * this.getXpMultiplier());
    this.xp += gained;
    let leveledUp = false;

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.skillPoints += 1;
      this.xpToNext = Math.round(100 * Math.pow(1.28, this.level - 1));
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      leveledUp = true;
    }

    return { gained, leveledUp, newLevel: this.level };
  }

  upgradeSkill(skillId) {
    const def = SKILLS.find((s) => s.id === skillId);
    if (!def || this.skillPoints <= 0) return false;
    if ((this.skills[skillId] || 0) >= def.maxRank) return false;
    this.skills[skillId] += 1;
    this.skillPoints -= 1;
    if (skillId === 'vitality') {
      this.hp = Math.min(this.maxHp, this.hp + 25);
    }
    if (skillId === 'agility') {
      this.stamina = this.maxStamina;
    }
    return true;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    return this.hp <= 0;
  }

  heal(baseAmount) {
    const actual = Math.round(baseAmount * this.getHealMultiplier());
    const prev = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + actual);
    return this.hp - prev;
  }

  serialize() {
    return {
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      skillPoints: this.skillPoints,
      skills: { ...this.skills },
      hp: this.hp,
      stamina: this.stamina
    };
  }

  deserialize(data) {
    if (!data) return;
    this.reset();
    this.level = data.level ?? 1;
    this.xp = data.xp ?? 0;
    this.xpToNext = data.xpToNext ?? 100;
    this.skillPoints = data.skillPoints ?? 0;
    Object.assign(this.skills, data.skills || {});
    this.hp = Math.min(this.maxHp, data.hp ?? this.maxHp);
    this.stamina = Math.min(this.maxStamina, data.stamina ?? this.maxStamina);
  }
}
