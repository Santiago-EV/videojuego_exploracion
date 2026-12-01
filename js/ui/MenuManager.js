/**
 * MenuManager.js
 * Controla la pantalla de título, modal de inventario/crafteo/habilidades/diario,
 * menú de pausa con guardado/carga local y pantallas de derrota/victoria.
 */

import { TOOLS, RESOURCES, RECIPES, SKILLS, LEVELS_META } from '../core/Constants.js';
import { SaveSystem } from '../core/SaveSystem.js';

export class MenuManager {
  constructor(callbacks) {
    this.cb = callbacks;

    this.titleScreen = document.getElementById('title-screen');
    this.btnNewGame = document.getElementById('btn-new-game');
    this.btnContinue = document.getElementById('btn-continue-game');
    this.savePreviewEl = document.getElementById('save-preview-info');

    this.inventoryModal = document.getElementById('inventory-modal');
    this.pauseModal = document.getElementById('pause-modal');
    this.endModal = document.getElementById('end-modal');

    this.tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
    this.tabContents = Array.from(document.querySelectorAll('.tab-content'));

    this._bindEvents();
    this.refreshTitleSaveState();
  }

  _bindEvents() {
    this.btnNewGame.addEventListener('click', () => this.cb.onNewGame());
    this.btnContinue.addEventListener('click', () => this.cb.onContinueGame());

    document.getElementById('btn-close-inventory').addEventListener('click', () => this.cb.onCloseModals());
    document.getElementById('btn-resume').addEventListener('click', () => this.cb.onCloseModals());
    document.getElementById('btn-save-game').addEventListener('click', () => this.cb.onSaveGame());
    document.getElementById('btn-load-game').addEventListener('click', () => this.cb.onLoadGame());
    document.getElementById('btn-open-inv-from-pause').addEventListener('click', () => {
      this.pauseModal.classList.add('hidden');
      this.openInventory();
    });
    document.getElementById('btn-restart-level').addEventListener('click', () => this.cb.onRestartLevel());
    document.getElementById('btn-return-title').addEventListener('click', () => this.cb.onReturnTitle());

    document.getElementById('btn-end-primary').addEventListener('click', () => this.cb.onEndPrimary());
    document.getElementById('btn-end-title').addEventListener('click', () => this.cb.onReturnTitle());

    for (const btn of this.tabBtns) {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        this.tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.tabContents.forEach((c) => c.classList.toggle('active', c.id === target));
      });
    }
  }

  refreshTitleSaveState() {
    const hasSave = SaveSystem.hasSave();
    this.btnContinue.disabled = !hasSave;
    this.savePreviewEl.textContent = SaveSystem.getSummaryText();
    document.getElementById('btn-load-game').disabled = !hasSave;
  }

  showTitle() {
    this.refreshTitleSaveState();
    this.titleScreen.classList.remove('hidden');
    this.inventoryModal.classList.add('hidden');
    this.pauseModal.classList.add('hidden');
    this.endModal.classList.add('hidden');
  }

  hideAll() {
    this.titleScreen.classList.add('hidden');
    this.inventoryModal.classList.add('hidden');
    this.pauseModal.classList.add('hidden');
    this.endModal.classList.add('hidden');
  }

  isAnyModalOpen() {
    return (
      !this.titleScreen.classList.contains('hidden') ||
      !this.inventoryModal.classList.contains('hidden') ||
      !this.pauseModal.classList.contains('hidden') ||
      !this.endModal.classList.contains('hidden')
    );
  }

  openInventory() {
    this.renderInventory();
    this.inventoryModal.classList.remove('hidden');
  }

  openPause(unlockedMaxLevel, currentLevel) {
    this.refreshTitleSaveState();
    const box = document.getElementById('unlocked-levels-buttons');
    box.innerHTML = '';
    for (let i = 0; i <= unlockedMaxLevel; i++) {
      const btn = document.createElement('button');
      btn.className = `level-pill-btn ${i === currentLevel ? 'active' : ''}`;
      btn.textContent = `${i + 1}. ${LEVELS_META[i].name}`;
      btn.addEventListener('click', () => this.cb.onJumpToLevel(i));
      box.appendChild(btn);
    }
    this.pauseModal.classList.remove('hidden');
  }

  showEndScreen(victory, statsText) {
    const titleEl = document.getElementById('end-title');
    const msgEl = document.getElementById('end-message');
    const primaryBtn = document.getElementById('btn-end-primary');

    if (victory) {
      titleEl.textContent = '¡HAS ESCAPADO DE LA ISLA!';
      titleEl.style.color = '#38bdf8';
      msgEl.textContent = 'Has estabilizado la anomalía del Núcleo Magnético, derrotado al Coloso y alcanzado la lancha de rescate con tus hallazgos científicos.';
      primaryBtn.textContent = 'JUGAR DE NUEVO (NIVEL 1)';
    } else {
      titleEl.textContent = 'HAS CAÍDO EN LA EXPEDICIÓN';
      titleEl.style.color = '#ef4444';
      msgEl.textContent = 'Tu señal vital se ha perdido en la isla. Puedes reintentar el nivel o cargar tu último punto guardado.';
      primaryBtn.textContent = 'REINTENTAR NIVEL ACTUAL';
    }

    document.getElementById('end-stats').innerHTML = statsText;
    this.endModal.classList.remove('hidden');
  }

  renderInventory() {
    const state = this.cb.getGameState();
    const { inventory, progression, currentLevel } = state;

    document.getElementById('skill-points-badge').textContent = progression.skillPoints;
    document.getElementById('skills-player-level').textContent = progression.level;
    document.getElementById('skills-available-pts').textContent = progression.skillPoints;

    // 1. Herramientas y armas
    const toolsList = document.getElementById('inv-tools-list');
    toolsList.innerHTML = '';
    for (const tool of Object.values(TOOLS)) {
      const unlocked = inventory.isToolUnlocked(tool.id);
      const lvl = inventory.toolLevels[tool.id] || 1;
      const dmg = tool.damage + (lvl - 1) * 9;
      const card = document.createElement('div');
      card.className = `item-card ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="item-card-info">
          <h4>${tool.icon} [${tool.slot}] ${tool.name} ${unlocked ? `(Nv.${lvl})` : '(Bloqueado)'}</h4>
          <p>${tool.description} · Daño base: ${dmg}</p>
        </div>
      `;
      if (unlocked) {
        const btn = document.createElement('button');
        const isEq = inventory.activeSlot === tool.slot;
        btn.className = isEq ? 'btn-primary' : 'btn-secondary';
        btn.textContent = isEq ? 'EQUIPADO' : 'EQUIPAR';
        btn.addEventListener('click', () => {
          inventory.equipSlot(tool.slot);
          this.renderInventory();
        });
        card.appendChild(btn);
      }
      toolsList.appendChild(card);
    }

    // Botiquín en lista de equipo
    const medCard = document.createElement('div');
    medCard.className = 'item-card';
    medCard.innerHTML = `
      <div class="item-card-info">
        <h4>🩹 [6] Botiquín de campaña (x${inventory.medkits})</h4>
        <p>Restaura ${Math.round(45 * progression.getHealMultiplier())} PS al instante.</p>
      </div>
    `;
    const useBtn = document.createElement('button');
    useBtn.className = 'btn-primary';
    useBtn.textContent = 'USAR';
    useBtn.disabled = inventory.medkits <= 0 || progression.hp >= progression.maxHp;
    useBtn.addEventListener('click', () => {
      this.cb.onUseMedkit();
      this.renderInventory();
    });
    medCard.appendChild(useBtn);
    toolsList.appendChild(medCard);

    // 2. Recursos
    const resList = document.getElementById('inv-resources-list');
    resList.innerHTML = '';
    for (const res of Object.values(RESOURCES)) {
      const chip = document.createElement('div');
      chip.className = 'resource-chip';
      chip.innerHTML = `<span>${res.icon} ${res.name}</span><b>${inventory.resources[res.id] || 0}</b>`;
      resList.appendChild(chip);
    }

    // 3. Fabricación
    const craftList = document.getElementById('inv-crafting-list');
    craftList.innerHTML = '';
    for (const rec of RECIPES) {
      const can = inventory.canCraft(rec.id);
      const costText = Object.entries(rec.cost)
        .map(([k, v]) => `${RESOURCES[k]?.icon || ''}${v} ${RESOURCES[k]?.name || k}`)
        .join(' · ');
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="item-card-info">
          <h4>${rec.name}</h4>
          <p>${rec.desc}<br/><b>Coste:</b> ${costText}</p>
        </div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-primary';
      btn.textContent = 'FABRICAR';
      btn.disabled = !can;
      btn.addEventListener('click', () => {
        this.cb.onCraftRecipe(rec.id);
        this.renderInventory();
      });
      card.appendChild(btn);
      craftList.appendChild(card);
    }

    // 4. Habilidades
    const skillsList = document.getElementById('skills-list');
    skillsList.innerHTML = '';
    for (const sk of SKILLS) {
      const rank = progression.skills[sk.id] || 0;
      const card = document.createElement('div');
      card.className = 'skill-card';
      card.innerHTML = `
        <div class="skill-top">
          <h4>${sk.name}</h4>
          <span class="skill-rank">RANGO ${rank}/${sk.maxRank}</span>
        </div>
        <p style="font-size:12px;color:#94a3b8;">${sk.desc}</p>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-primary';
      btn.textContent = rank >= sk.maxRank ? 'MÁXIMO' : 'MEJORAR (1 PT)';
      btn.disabled = progression.skillPoints <= 0 || rank >= sk.maxRank;
      btn.addEventListener('click', () => {
        progression.upgradeSkill(sk.id);
        this.renderInventory();
      });
      card.appendChild(btn);
      skillsList.appendChild(card);
    }

    // 5. Diario de campaña
    const meta = LEVELS_META[currentLevel];
    document.getElementById('journal-story-box').innerHTML = `
      <b>${meta.tag}: ${meta.name}</b><br/>${meta.story}
    `;
    const journalList = document.getElementById('journal-levels-list');
    journalList.innerHTML = '';
    for (const lvl of LEVELS_META) {
      const row = document.createElement('div');
      row.className = `journal-level-row ${lvl.index === currentLevel ? 'current' : ''}`;
      const status = lvl.index < currentLevel ? '✓ Completado' : lvl.index === currentLevel ? '◆ En curso' : '🔒 Pendiente';
      row.innerHTML = `<b>${lvl.tag} — ${lvl.name}</b> <span style="float:right;color:#f59e0b;">${status}</span><p style="color:#94a3b8;margin-top:4px;">${lvl.story}</p>`;
      journalList.appendChild(row);
    }
  }
}
