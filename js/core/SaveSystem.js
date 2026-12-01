/**
 * SaveSystem.js
 * Persistencia en localStorage para guardar y cargar el progreso completo:
 * nivel actual, niveles desbloqueados, salud, XP, nivel, habilidades,
 * inventario, herramientas desbloqueadas, posición y objetivos.
 */

import { SAVE_STORAGE_KEY } from './Constants.js';

export class SaveSystem {
  static hasSave() {
    return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
  }

  static save(state) {
    try {
      const payload = {
        ...state,
        savedAt: new Date().toISOString()
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      console.error('Error al guardar partida en localStorage:', err);
      return false;
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      console.error('Error al cargar partida de localStorage:', err);
      return null;
    }
  }

  static getSummaryText() {
    const data = this.load();
    if (!data) return 'No hay partida guardada en almacenamiento local.';
    const date = new Date(data.savedAt).toLocaleString();
    const lvlNum = (data.currentLevel ?? 0) + 1;
    const charLvl = data.progression?.level ?? 1;
    return `Último guardado: Nivel de Campaña ${lvlNum}/5 · Explorador Nv.${charLvl} (${date})`;
  }

  static clear() {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  }
}
