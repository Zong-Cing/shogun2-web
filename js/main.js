// Total War: Shogun 2 Web Edition — Main Application Controller
// Connects Main Menu, Grand Campaign (Washi Strategy Map), Pre-Battle Scroll, 3D Three.js Tactical Battles, Audio & Encyclopedia

import {
  CLANS,
  SEASONS,
  UNIT_TYPES,
  BUILDINGS,
  ARTS,
  INITIAL_PROVINCES,
  HISTORICAL_BATTLES,
  createUnitInstance
} from './data.js';
import { audio } from './audio.js';
import { renderClanMonSVG } from './mon.js';
import { initEncyclopedia, openEncyclopedia } from './encyclopedia.js';
import { CampaignGame } from './campaign.js';
import { Battle3DEngine } from './battle3d.js';

const PLAYABLE_CLAN_IDS = ['oda', 'takeda', 'uesugi', 'shimazu'];

const SEASON_ICONS = {
  spring: '🌸',
  summer: '☀️',
  autumn: '🍁',
  winter: '❄️'
};

class Shogun2App {
  constructor() {
    this.selectedMenuClan = 'oda';
    this.activeScreen = 'menu'; // 'menu' | 'campaign' | 'battle'
    this.campaign = null;
    this.battleEngine = null;

    this.currentBattleContext = null; // null or campaign/custom battle context
    this.currentBattleOrigin = 'campaign'; // 'campaign' | 'custom'
    this.latestBattleResult = null;
    this.advisorHideTimer = null;
    this.toastHideTimer = null;
  }

  init() {
    initEncyclopedia();
    this._bindGlobalControls();
    this._initMainMenu();
    this._bindCampaignUI();
    this._bindBattleUI();
    this._bindModals();
  }

  // ==================== GLOBAL & SCREEN NAVIGATION ====================

  _showScreen(screenName) {
    this.activeScreen = screenName;
    document.getElementById('main-menu-screen')?.classList.toggle('hidden', screenName !== 'menu');
    document.getElementById('campaign-screen')?.classList.toggle('hidden', screenName !== 'campaign');
    document.getElementById('battle-screen')?.classList.toggle('hidden', screenName !== 'battle');

    if (screenName === 'campaign' && this.campaign) {
      requestAnimationFrame(() => this.campaign.resize());
      audio.startBgm('campaign');
    } else if (screenName === 'battle' && this.battleEngine) {
      requestAnimationFrame(() => this.battleEngine.resize());
    } else if (screenName === 'menu') {
      audio.stopBgm();
    }
  }

  _bindGlobalControls() {
    document.getElementById('btn-open-encyclopedia')?.addEventListener('click', () => {
      audio.playHyoshigi();
      const defaultTab = this.activeScreen === 'battle' ? 'controls' : this.activeScreen === 'campaign' ? 'campaign' : 'clans';
      openEncyclopedia(defaultTab);
    });

    const audioBtn = document.getElementById('btn-audio-toggle');
    audioBtn?.addEventListener('click', () => {
      const muted = audio.toggleMute();
      audioBtn.textContent = muted ? '🔇 靜音中' : '🔊 雅樂・戰鼓';
      if (!muted) audio.playHyoshigi();
    });
  }

  // ==================== MAIN MENU & CUSTOM SANDBOX ====================

  _initMainMenu() {
    const tabCamp = document.getElementById('tab-mode-campaign');
    const tabCustom = document.getElementById('tab-mode-custom');
    const panelCamp = document.getElementById('menu-campaign-panel');
    const panelCustom = document.getElementById('menu-custom-panel');

    tabCamp?.addEventListener('click', () => {
      audio.playHyoshigi();
      tabCamp.classList.add('active');
      tabCustom?.classList.remove('active');
      panelCamp?.classList.remove('hidden');
      panelCustom?.classList.add('hidden');
    });

    tabCustom?.addEventListener('click', () => {
      audio.playHyoshigi();
      tabCustom.classList.add('active');
      tabCamp?.classList.remove('active');
      panelCustom?.classList.remove('hidden');
      panelCamp?.classList.add('hidden');
    });

    this._renderClanSelectCards();
    this._renderSelectedClanDetail();
    this._renderHistoricalBattles();

    document.getElementById('btn-start-campaign')?.addEventListener('click', () => {
      audio.init();
      audio.playHoragai();
      this.startGrandCampaign(this.selectedMenuClan);
    });

    document.getElementById('btn-start-custom-battle')?.addEventListener('click', () => {
      audio.init();
      audio.playHoragai();
      this._launchCustomSandboxBattle();
    });
  }

  _renderClanSelectCards() {
    const container = document.getElementById('clan-select-cards');
    if (!container) return;

    container.innerHTML = PLAYABLE_CLAN_IDS.map((clanId) => {
      const c = CLANS[clanId];
      const capProv = INITIAL_PROVINCES.find((p) => p.id === c.capital);
      const isActive = clanId === this.selectedMenuClan;
      return `
        <button type="button" class="clan-card ${isActive ? 'active' : ''}" data-clan-id="${clanId}">
          <div class="clan-card-top">
            <div class="clan-mon-wrap">${renderClanMonSVG(clanId, 46)}</div>
            <div>
              <div class="clan-card-title">${c.name}・${c.fullName}</div>
              <div class="clan-card-leader">${c.title}</div>
            </div>
          </div>
          <div class="clan-card-desc">${c.summary}</div>
          <div class="clan-card-meta">
            <span>本城：${capProv ? capProv.name : c.capital}</span>
            <span>開局難度：${c.difficulty}</span>
          </div>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.clan-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playHyoshigi();
        this.selectedMenuClan = btn.dataset.clanId;
        this._renderClanSelectCards();
        this._renderSelectedClanDetail();
      });
    });
  }

  _renderSelectedClanDetail() {
    const detail = document.getElementById('selected-clan-detail');
    if (!detail) return;
    const c = CLANS[this.selectedMenuClan];
    const capProv = INITIAL_PROVINCES.find((p) => p.id === c.capital);

    detail.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;border-bottom:1px solid rgba(90,74,61,0.3);padding-bottom:10px;">
        ${renderClanMonSVG(c.id, 62)}
        <div>
          <h3>${c.name}（${c.fullName}）</h3>
          <div style="font-size:13px;color:#63110d;font-weight:700;">${c.title}</div>
          <div style="font-size:12px;color:#5a4a3d;margin-top:2px;">起始領國：<strong>${capProv?.name || ''}</strong>（${capProv?.specialty || ''}）｜ 難度：<strong>${c.difficulty}</strong></div>
        </div>
      </div>
      <p style="margin:4px 0;font-size:13.5px;line-height:1.55;">${c.summary}</p>
      <div style="font-family:var(--font-serif);font-weight:700;font-size:14px;color:#63110d;margin-top:4px;">◆ 氏族家風與軍事加成</div>
      <ul class="trait-list">
        ${c.traits.map((t) => `<li>${t}</li>`).join('')}
      </ul>
      <div style="padding:8px 10px;border-radius:5px;background:rgba(158,28,22,0.08);border-left:3px solid #9e1c16;font-size:12px;">
        <strong>天下布武勝利條件：</strong>攻克將軍御所<strong>「山城・京都」</strong>並統治至少 <strong>10 座令制國</strong>，即可受封<strong>征夷大將軍</strong>！
      </div>
    `;
  }

  _renderHistoricalBattles() {
    const grid = document.getElementById('historical-battle-cards');
    if (!grid) return;

    grid.innerHTML = HISTORICAL_BATTLES.map((hb) => {
      const pClan = CLANS[hb.playerClan];
      const eClan = CLANS[hb.enemyClan];
      return `
        <button type="button" class="historical-card" data-hb-id="${hb.id}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="historical-card-title">${hb.name}</span>
            <span style="display:inline-flex;gap:4px;align-items:center;">
              ${renderClanMonSVG(hb.playerClan, 24)}
              <span style="font-size:11px;color:#c89b3c;">對戰</span>
              ${renderClanMonSVG(hb.enemyClan, 24)}
            </span>
          </div>
          <div class="historical-card-sub">${hb.subtitle}（${pClan.name} 對陣 ${eClan.name}）</div>
          <div class="historical-card-desc">${hb.desc}</div>
          <div style="margin-top:auto;padding-top:6px;font-size:11.5px;color:#e5c158;font-weight:700;">
            ⚔️ 點擊立即進入 3D 戰場排兵布陣 →
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.historical-card').forEach((card) => {
      card.addEventListener('click', () => {
        const hb = HISTORICAL_BATTLES.find((b) => b.id === card.dataset.hbId);
        if (!hb) return;
        audio.init();
        audio.playHoragai();
        const ctx = {
          id: `hist_${hb.id}`,
          isPlayerAttacker: true,
          provinceName: hb.name,
          isSiege: false,
          castleLevel: 1,
          season: hb.season,
          playerClan: hb.playerClan,
          enemyClan: hb.enemyClan,
          playerUnits: hb.playerUnits.map((typeId) => createUnitInstance(typeId, hb.playerClan, 1)),
          enemyUnits: hb.enemyUnits.map((typeId) => createUnitInstance(typeId, hb.enemyClan, 1))
        };
        this._launch3DBattle(ctx, 'custom');
      });
    });
  }

  _buildClanPresetRoster(clanId, isLarge) {
    const rosters = {
      oda: isLarge
        ? ['general', 'oda_long_yari', 'oda_long_yari', 'oda_long_yari', 'yari_ashigaru', 'matchlock_ashigaru', 'matchlock_ashigaru', 'bow_ashigaru', 'bow_ashigaru', 'katana_samurai', 'yari_cavalry']
        : ['general', 'oda_long_yari', 'oda_long_yari', 'yari_ashigaru', 'matchlock_ashigaru', 'matchlock_ashigaru', 'bow_ashigaru', 'katana_samurai'],
      takeda: isLarge
        ? ['general', 'takeda_fire_cavalry', 'takeda_fire_cavalry', 'yari_cavalry', 'yari_cavalry', 'katana_samurai', 'katana_samurai', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru', 'bow_ashigaru']
        : ['general', 'takeda_fire_cavalry', 'takeda_fire_cavalry', 'yari_cavalry', 'katana_samurai', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'],
      uesugi: isLarge
        ? ['general', 'naginata_monks', 'naginata_monks', 'naginata_monks', 'yari_ashigaru', 'yari_ashigaru', 'bow_monks', 'bow_monks', 'matchlock_ashigaru', 'yari_cavalry', 'yari_cavalry']
        : ['general', 'naginata_monks', 'naginata_monks', 'yari_ashigaru', 'yari_ashigaru', 'bow_monks', 'bow_monks', 'yari_cavalry'],
      shimazu: isLarge
        ? ['general', 'shimazu_katana', 'shimazu_katana', 'nodachi_samurai', 'nodachi_samurai', 'yari_ashigaru', 'yari_ashigaru', 'matchlock_ashigaru', 'bow_ashigaru', 'bow_ashigaru', 'yari_cavalry']
        : ['general', 'shimazu_katana', 'shimazu_katana', 'nodachi_samurai', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru', 'yari_cavalry']
    };
    const types = rosters[clanId] || rosters.oda;
    return types.map((t) => createUnitInstance(t, clanId, 1));
  }

  _launchCustomSandboxBattle() {
    const pClan = document.getElementById('custom-player-clan')?.value || 'oda';
    const eClan = document.getElementById('custom-enemy-clan')?.value || 'takeda';
    const season = document.getElementById('custom-season')?.value || 'spring';
    const isLarge = document.getElementById('custom-army-size')?.value === 'large';

    const ctx = {
      id: `custom_${Date.now()}`,
      isPlayerAttacker: true,
      provinceName: '自訂戰國野戰',
      isSiege: false,
      castleLevel: 1,
      season,
      playerClan: pClan,
      enemyClan: eClan,
      playerUnits: this._buildClanPresetRoster(pClan, isLarge),
      enemyUnits: this._buildClanPresetRoster(eClan, isLarge)
    };
    this._launch3DBattle(ctx, 'custom');
  }

  // ==================== GRAND CAMPAIGN CONTROLLER ====================

  startGrandCampaign(clanId) {
    const canvas = document.getElementById('campaign-canvas');
    if (this.campaign) {
      this.campaign.destroy();
    }

    const logList = document.getElementById('campaign-log-list');
    if (logList) logList.innerHTML = '';

    this._showScreen('campaign');

    this.campaign = new CampaignGame(canvas, {
      onUIUpdate: (state) => this._renderCampaignUI(state),
      onBattleTriggered: (battleCtx) => this._openPreBattleModal(battleCtx),
      onLog: (msg, category) => this._appendCampaignLog(msg, category),
      onMajorEvent: (title, htmlBody) => this._openCampaignEventModal(title, htmlBody)
    });

    this.campaign.resize();
    this.campaign.startNewCampaign(clanId);
    audio.startBgm('campaign');
  }

  _bindCampaignUI() {
    window.addEventListener('resize', () => {
      if (this.activeScreen === 'campaign' && this.campaign) this.campaign.resize();
    });

    document.getElementById('btn-map-zoom-in')?.addEventListener('click', () => this.campaign?.zoom(1.18));
    document.getElementById('btn-map-zoom-out')?.addEventListener('click', () => this.campaign?.zoom(0.84));
    document.getElementById('btn-map-center')?.addEventListener('click', () => this.campaign?.centerOnCapital());

    document.querySelector('#campaign-log-panel .chronicle-header')?.addEventListener('click', () => {
      document.getElementById('campaign-log-panel')?.classList.toggle('collapsed');
    });

    document.getElementById('btn-upgrade-castle')?.addEventListener('click', () => {
      const st = this.campaign?.getState();
      if (st?.selectedProvince) {
        this.campaign.upgradeCastle(st.selectedProvince.id);
      }
    });

    document.getElementById('camp-tax-select')?.addEventListener('change', (e) => {
      this.campaign?.setTaxRate(e.target.value);
    });

    document.getElementById('btn-end-turn')?.addEventListener('click', () => {
      if (!this.campaign) return;
      audio.playTaiko(0.6, 70);
      this.campaign.endTurn();
    });

    document.getElementById('btn-camp-arts')?.addEventListener('click', () => {
      audio.playHyoshigi();
      this._openArtsModal();
    });

    document.getElementById('btn-camp-diplomacy')?.addEventListener('click', () => {
      audio.playHyoshigi();
      this._openDiplomacyModal();
    });

    document.getElementById('btn-camp-menu')?.addEventListener('click', () => {
      audio.playHyoshigi();
      this._showScreen('menu');
    });
  }

  _renderCampaignUI(st) {
    if (!st) return;
    const clan = CLANS[st.playerClan];

    // Topbar
    const badgeEl = document.getElementById('camp-clan-badge');
    if (badgeEl) {
      badgeEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${renderClanMonSVG(st.playerClan, 22)} ${clan.name}</span>`;
    }

    const seasonIcon = SEASON_ICONS[st.seasonId] || '🌸';
    const yearEl = document.getElementById('camp-year-season');
    if (yearEl) {
      yearEl.parentElement.querySelector('.stat-icon').textContent = seasonIcon;
      yearEl.textContent = `${st.japaneseEra} (${st.year}) ・ ${st.season.name}`;
    }

    const kokuEl = document.getElementById('camp-koku');
    if (kokuEl) {
      const sign = st.netIncome >= 0 ? '+' : '';
      kokuEl.innerHTML = `石高: <strong>${st.koku.toLocaleString()}</strong> <span style="color:${st.netIncome >= 0 ? '#86efac' : '#fca5a5'};">(${sign}${st.netIncome}/季)</span>`;
    }

    const foodEl = document.getElementById('camp-food');
    if (foodEl) {
      const sign = st.foodSurplus >= 0 ? '+' : '';
      foodEl.innerHTML = `餘糧: <strong style="color:${st.foodSurplus >= 0 ? '#86efac' : '#f87171'};">${sign}${st.foodSurplus}</strong>`;
    }

    const provCountEl = document.getElementById('camp-provinces-count');
    if (provCountEl) {
      provCountEl.innerHTML = `領國: <strong>${st.ownedCount} / ${st.victoryTarget}</strong> ${st.hasKyoto ? '👑已據京都' : '（未取京都）'}`;
    }

    const fameFill = document.getElementById('camp-fame-bar-fill');
    const fameLabel = document.getElementById('camp-fame-label');
    if (fameFill) fameFill.style.width = `${st.fame}%`;
    if (fameLabel) {
      const rank = st.realmDivideTriggered
        ? '🔥 幕府包圍網！'
        : st.fame >= 65
          ? '威震天下'
          : st.fame >= 35
            ? '一方霸主'
            : '嶄露頭角';
      fameLabel.textContent = `${rank} (${st.fame}%)`;
    }

    const taxSelect = document.getElementById('camp-tax-select');
    if (taxSelect && taxSelect.value !== st.taxRate) {
      taxSelect.value = st.taxRate;
    }

    // Selected Province Sidebar
    const sp = st.selectedProvince;
    const provHeader = document.getElementById('prov-header');
    const provStats = document.getElementById('prov-stats');
    const castleBtn = document.getElementById('btn-upgrade-castle');
    const bList = document.getElementById('province-buildings');
    const bOpts = document.getElementById('province-build-options');
    const armyBadge = document.getElementById('army-count-badge');
    const armyList = document.getElementById('province-army-units');
    const recOpts = document.getElementById('province-recruit-options');

    if (!sp) return;

    if (provHeader) {
      provHeader.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            ${renderClanMonSVG(sp.owner, 32)}
            <div>
              <h3>${sp.name} ${sp.isKyoto ? '👑' : ''}</h3>
              <div style="font-size:11.5px;color:#5a4a3d;">${sp.region} ・ 領主：<strong>${sp.ownerName}</strong></div>
            </div>
          </div>
          <span style="font-size:11px;padding:3px 7px;border-radius:4px;background:rgba(158,28,22,0.12);color:#63110d;font-weight:700;">
            ${sp.specialty}
          </span>
        </div>
      `;
    }

    const castleNames = ['', '砦・初級城郭（一階）', '二之丸堅城（二階）', '巨城天守閣（三階）'];
    if (provStats) {
      provStats.innerHTML = `
        <div class="prov-stat-item">🌾 石高產出：<strong>+${sp.income}/季</strong></div>
        <div class="prov-stat-item">🏯 城郭：<strong>${sp.castleLevel}階</strong> (${sp.buildings.length}/${sp.maxBuildings}槽)</div>
        <div class="prov-stat-item">🏮 領民治安：<strong>${sp.publicOrder}%</strong></div>
        <div class="prov-stat-item">🛡️ 守城加成：<strong>+${sp.castleLevel * 12}%</strong></div>
      `;
    }

    if (castleBtn) {
      if (!sp.isPlayerOwned) {
        castleBtn.disabled = true;
        castleBtn.textContent = `🏯 ${castleNames[sp.castleLevel] || '敵方城郭'}`;
      } else if (sp.castleLevel >= 3) {
        castleBtn.disabled = true;
        castleBtn.textContent = '🏯 已達最高級天守閣（三階）';
      } else if (sp.buildingQueue) {
        castleBtn.disabled = true;
        castleBtn.textContent = `🔨 普請施工中：${sp.buildingQueue.name} (${sp.buildingQueue.turnsLeft}季)`;
      } else {
        castleBtn.disabled = !sp.canUpgradeCastle;
        castleBtn.textContent = `🏯 擴建至 ${sp.castleLevel + 1} 階城郭 (${sp.castleUpgradeCost} 石 / 糧-1)`;
      }
    }

    if (bList) {
      const items = sp.buildings.map((bId) => {
        const b = BUILDINGS[bId];
        return `<div class="building-item"><span>${b?.icon || '🏯'} <strong>${b?.name || bId}</strong></span><span style="font-size:11px;color:#5a4a3d;">${b?.income ? `+${b.income}石` : '軍事道場'}</span></div>`;
      });
      if (sp.buildingQueue) {
        items.push(
          `<div class="building-item" style="border-color:#c89b3c;background:rgba(229,193,88,0.2);"><span>🔨 興建中：<strong>${sp.buildingQueue.name}</strong></span><span>剩 ${sp.buildingQueue.turnsLeft} 季</span></div>`
        );
      }
      bList.innerHTML = items.length ? items.join('') : '<div style="font-size:12px;color:#5a4a3d;">尚無城下町設施</div>';
    }

    if (bOpts) {
      if (!sp.isPlayerOwned) {
        bOpts.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:#5a4a3d;">非本家領地（可選取本家相鄰領地派兵攻取！）</div>';
      } else {
        bOpts.innerHTML = st.selectedProvinceBuildableBuildings
          .filter((b) => !b.alreadyBuilt)
          .map(
            (b) => `
            <button type="button" class="build-option-btn" data-build-id="${b.id}" ${b.canBuild ? '' : 'disabled'} title="${b.desc}">
              <div style="font-weight:700;">${b.icon} ${b.name}</div>
              <div style="font-size:11px;color:#63110d;">${b.cost} 石 ・ ${b.turns}季</div>
            </button>
          `
          )
          .join('');

        bOpts.querySelectorAll('[data-build-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.campaign.constructBuilding(sp.id, btn.dataset.buildId);
          });
        });
      }
    }

    // Army & Recruitment Panel
    const totalTroops = sp.army.reduce((sum, u) => sum + u.soldiers, 0);
    if (armyBadge) {
      armyBadge.textContent = `${sp.army.length}/12 隊 (${totalTroops}人)`;
    }

    if (armyList) {
      const unitRows = sp.army.map((u) => {
        const def = UNIT_TYPES[u.typeId];
        const xpStars = u.experience > 0 ? `★${u.experience}` : '';
        const movedTag = sp.isPlayerOwned ? (u.moved ? '<span style="color:#9ca3af;">已行動</span>' : '<span style="color:#15803d;font-weight:700;">可出陣</span>') : '';
        return `
          <div class="army-unit-row">
            <span>${def?.icon || '⚔️'} <strong>${def?.shortName || u.typeId}</strong> <small style="color:#b45309;">${xpStars}</small></span>
            <span>${u.soldiers}/${u.maxSoldiers}人 ${movedTag}</span>
          </div>
        `;
      });
      sp.recruitQueue.forEach((rq) => {
        unitRows.push(
          `<div class="army-unit-row" style="background:rgba(229,193,88,0.22);"><span>⏳ 徵募中：<strong>${rq.name}</strong></span><span>下季成軍</span></div>`
        );
      });
      armyList.innerHTML = unitRows.length
        ? unitRows.join('')
        : '<div style="font-size:12px;color:#5a4a3d;">僅有城池守備隊駐防</div>';
    }

    if (recOpts) {
      if (!sp.isPlayerOwned) {
        // Quick Attack button right in the sidebar if player has an adjacent province with ready units!
        const playerReadyNeighbor = this.campaign.provinces.find(
          (p) =>
            p.owner === st.playerClan &&
            p.neighbors.includes(sp.id) &&
            p.army.some((u) => !u.moved)
        );
        if (playerReadyNeighbor) {
          recOpts.innerHTML = `
            <button type="button" id="btn-sidebar-invade" class="vermilion-gold-btn" style="grid-column:1/-1;padding:9px;font-size:13.5px;">
              ⚔️ 自「${playerReadyNeighbor.name}」發兵進攻「${sp.name}」！
            </button>
          `;
          document.getElementById('btn-sidebar-invade')?.addEventListener('click', () => {
            this.campaign.moveOrAttackProvince(playerReadyNeighbor.id, sp.id);
          });
        } else {
          recOpts.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:#5a4a3d;">無相鄰可出動之我方軍勢</div>';
        }
      } else {
        recOpts.innerHTML = st.selectedProvinceRecruitableUnits
          .map((u) => {
            const lockNote = !u.hasBuilding ? `需:${u.reqBuildingName}` : `${u.cost}石 (維${u.upkeep})`;
            return `
              <button type="button" class="recruit-btn" data-recruit-id="${u.typeId}" ${u.canRecruit ? '' : 'disabled'} title="${u.desc}">
                <div style="font-weight:700;">${u.icon} ${u.shortName}</div>
                <div style="font-size:11px;color:${u.hasBuilding ? '#63110d' : '#78716c'};">${lockNote}</div>
              </button>
            `;
          })
          .join('');

        recOpts.querySelectorAll('[data-recruit-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.campaign.recruitUnit(sp.id, btn.dataset.recruitId);
          });
        });
      }
    }

    // Refresh open Arts / Diplomacy modals if visible
    if (!document.getElementById('arts-modal')?.classList.contains('hidden')) {
      this._renderArtsModalBody(st);
    }
    if (!document.getElementById('diplomacy-modal')?.classList.contains('hidden')) {
      this._renderDiplomacyModalBody(st);
    }
  }

  _appendCampaignLog(msg, category) {
    const list = document.getElementById('campaign-log-list');
    if (list) {
      const icons = { war: '⚔️', economy: '🌾', season: '🌸', diplomacy: '📜', art: '☯️' };
      const div = document.createElement('div');
      div.className = 'chronicle-entry';
      div.innerHTML = `<span>${icons[category] || '◆'}</span> ${msg}`;
      list.prepend(div);
      while (list.children.length > 35) list.lastChild.remove();
    }

    if (category === 'war' || category === 'art') {
      const toast = document.getElementById('campaign-event-toast');
      if (toast) {
        toast.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(this.toastHideTimer);
        this.toastHideTimer = setTimeout(() => toast.classList.add('hidden'), 3800);
      }
    }
  }

  // ==================== CAMPAIGN SUB-MODALS (ARTS, DIPLOMACY, PRE-BATTLE) ====================

  _bindModals() {
    document.getElementById('btn-close-arts')?.addEventListener('click', () => {
      document.getElementById('arts-modal')?.classList.add('hidden');
    });
    document.getElementById('btn-close-diplomacy')?.addEventListener('click', () => {
      document.getElementById('diplomacy-modal')?.classList.add('hidden');
    });
    document.getElementById('btn-event-modal-ok')?.addEventListener('click', () => {
      audio.playHyoshigi();
      document.getElementById('campaign-event-modal')?.classList.add('hidden');
    });

    // Pre-battle Modal Buttons
    document.getElementById('btn-fight-3d-battle')?.addEventListener('click', () => {
      if (!this.currentBattleContext) return;
      document.getElementById('prebattle-modal')?.classList.add('hidden');
      this._launch3DBattle(this.currentBattleContext, 'campaign');
    });

    document.getElementById('btn-autoresolve-battle')?.addEventListener('click', () => {
      if (!this.currentBattleContext || !this.campaign) return;
      audio.playTaiko(0.8, 72);
      document.getElementById('prebattle-modal')?.classList.add('hidden');
      const res = this.campaign.resolveAutoBattle(this.currentBattleContext);

      // Compute initial totals for post-battle summary scroll
      const pInit = this.currentBattleContext.playerUnits.reduce((s, u) => s + u.soldiers, 0);
      const eInit = this.currentBattleContext.enemyUnits.reduce((s, u) => s + u.soldiers, 0);
      res.playerInitial = pInit;
      res.playerRemaining = pInit - res.playerLost;
      res.enemyInitial = eInit;
      res.enemyRemaining = eInit - res.enemyLost;

      this.currentBattleOrigin = 'campaign_auto';
      this.latestBattleResult = res;
      this._openPostBattleModal(res, false);
    });

    document.getElementById('btn-retreat-battle')?.addEventListener('click', () => {
      document.getElementById('prebattle-modal')?.classList.add('hidden');
      this.campaign?.cancelPendingAttack();
      this.currentBattleContext = null;
    });

    // Post-battle Modal Buttons
    document.getElementById('btn-postbattle-chase')?.addEventListener('click', () => {
      audio.playHoragai();
      document.getElementById('postbattle-modal')?.classList.add('hidden');
      this.battleEngine?.continueChasingRouters();
    });

    document.getElementById('btn-postbattle-continue')?.addEventListener('click', () => {
      audio.playHyoshigi();
      document.getElementById('postbattle-modal')?.classList.add('hidden');

      if (this.battleEngine) {
        if (this.battleEngine.phase !== 'ended') {
          this.latestBattleResult = this.battleEngine.buildBattleResultSummary(
            this.latestBattleResult ? this.latestBattleResult.playerWon : true
          );
        }
        this.battleEngine.destroy();
        this.battleEngine = null;
      }

      if ((this.currentBattleOrigin === 'campaign' || this.currentBattleOrigin === 'campaign_auto') && this.campaign && this.currentBattleContext && this.latestBattleResult) {
        this._showScreen('campaign');
        const ctx = this.currentBattleContext;
        const res = this.latestBattleResult;
        this.currentBattleContext = null;
        this.latestBattleResult = null;
        this.campaign.applyBattleResult(ctx, res);
      } else {
        this.currentBattleContext = null;
        this.latestBattleResult = null;
        this._showScreen('menu');
      }
    });
  }

  _openArtsModal() {
    if (!this.campaign) return;
    const modal = document.getElementById('arts-modal');
    modal?.classList.remove('hidden');
    this._renderArtsModalBody(this.campaign.getState());
  }

  _renderArtsModalBody(st) {
    const body = document.getElementById('arts-modal-body');
    if (!body) return;
    const unlocked = new Set(st.unlockedArts);

    const renderBranch = (branchId, title) => {
      const arts = ARTS.filter((a) => a.branch === branchId);
      return `
        <div style="flex:1;min-width:260px;display:flex;flex-direction:column;gap:10px;">
          <h4 style="margin:0;padding-bottom:6px;border-bottom:2px solid #9e1c16;color:#63110d;">${title}</h4>
          ${arts
            .map((a) => {
              const isDone = unlocked.has(a.id);
              const isCurrent = st.currentArt?.id === a.id;
              const reqMet = !a.req || unlocked.has(a.req);
              const reqArt = a.req ? ARTS.find((x) => x.id === a.req) : null;
              return `
                <div style="padding:11px;border-radius:6px;border:1.5px solid ${isDone ? '#16a34a' : isCurrent ? '#c89b3c' : '#c9b289'};background:${isDone ? 'rgba(22,163,74,0.1)' : isCurrent ? 'rgba(229,193,88,0.25)' : 'rgba(255,252,245,0.75)'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong style="font-size:14.5px;">${a.icon} ${a.name}</strong>
                    <span style="font-size:12px;font-weight:700;color:${isDone ? '#15803d' : '#63110d'};">
                      ${isDone ? '✓ 已習得' : isCurrent ? `研習中 (${st.currentArt.progress}/${st.currentArt.total}季)` : `需 ${a.turns} 季`}
                    </span>
                  </div>
                  <div style="font-size:12.5px;margin:6px 0;">${a.desc}</div>
                  ${
                    !isDone && !isCurrent
                      ? `<button type="button" class="gold-outline-btn" data-art-id="${a.id}" style="padding:5px 12px;font-size:12px;" ${reqMet ? '' : 'disabled'}>
                          ${reqMet ? '開始研習此藝道' : `需先習得：${reqArt?.name || ''}`}
                        </button>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    };

    body.innerHTML = `<div style="display:flex;gap:18px;flex-wrap:wrap;">
      ${renderBranch('bushido', '⚔️ 武士道（兵法與軍制）')}
      ${renderBranch('chi', '☯️ 氣之道（農政與樂市）')}
    </div>`;

    body.querySelectorAll('[data-art-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.campaign.startArtResearch(btn.dataset.artId);
      });
    });
  }

  _openDiplomacyModal() {
    if (!this.campaign) return;
    document.getElementById('diplomacy-modal')?.classList.remove('hidden');
    this._renderDiplomacyModalBody(this.campaign.getState());
  }

  _renderDiplomacyModalBody(st) {
    const body = document.getElementById('diplomacy-modal-body');
    if (!body) return;

    const activeClans = st.diplomacyList.filter((d) => d.provincesOwned > 0);
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${activeClans
          .map(
            (d) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:6px;background:rgba(255,252,245,0.78);border:1px solid #c9b289;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;">
              ${renderClanMonSVG(d.clanId, 38)}
              <div>
                <div style="font-weight:700;font-size:14.5px;">${d.name}（${d.fullName}）</div>
                <div style="font-size:12px;color:#5a4a3d;">領國：${d.provincesOwned} ｜ 總兵力：約 ${d.totalSoldiers} 人 ｜ 態度：${d.opinion}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="padding:3px 9px;border-radius:12px;font-size:12px;font-weight:700;background:${d.atWar ? 'rgba(220,38,38,0.16)' : 'rgba(22,163,74,0.16)'};color:${d.atWar ? '#b91c1c' : '#15803d'};">
                ${d.atWar ? '⚔️ 交戰中' : d.trade ? '🏮 通商友好' : '🕊️ 和平'}
              </span>
              ${
                !d.atWar && !d.trade
                  ? `<button type="button" class="gold-outline-btn" style="padding:5px 10px;font-size:12px;" data-dip-trade="${d.clanId}" ${st.realmDivideTriggered ? 'disabled' : ''}>締結通商 (+${d.tradeValue}石)</button>`
                  : ''
              }
              ${
                d.atWar
                  ? `<button type="button" class="gold-outline-btn" style="padding:5px 10px;font-size:12px;" data-dip-peace="${d.clanId}" ${st.realmDivideTriggered ? 'disabled' : ''}>遣使議和</button>`
                  : `<button type="button" class="lacquer-btn danger-btn" style="padding:5px 10px;font-size:12px;" data-dip-war="${d.clanId}">宣戰</button>`
              }
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    body.querySelectorAll('[data-dip-trade]').forEach((b) =>
      b.addEventListener('click', () => this.campaign.proposeTrade(b.dataset.dipTrade))
    );
    body.querySelectorAll('[data-dip-peace]').forEach((b) =>
      b.addEventListener('click', () => this.campaign.proposePeace(b.dataset.dipPeace))
    );
    body.querySelectorAll('[data-dip-war]').forEach((b) =>
      b.addEventListener('click', () => this.campaign.declareWar(b.dataset.dipWar))
    );
  }

  _openCampaignEventModal(title, htmlBody) {
    const modal = document.getElementById('campaign-event-modal');
    const titleEl = document.getElementById('event-modal-title');
    const bodyEl = document.getElementById('event-modal-body');
    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.innerHTML = htmlBody;
    modal?.classList.remove('hidden');
  }

  _openPreBattleModal(ctx) {
    this.currentBattleContext = ctx;
    const modal = document.getElementById('prebattle-modal');
    const pClan = CLANS[ctx.playerClan];
    const eClan = CLANS[ctx.enemyClan];
    const seasonObj = SEASONS.find((s) => s.id === ctx.season) || SEASONS[0];

    document.getElementById('prebattle-title').textContent = `${ctx.provinceName}・${ctx.isSiege ? '城郭攻防合戰' : '野戰對決'}`;
    document.getElementById('prebattle-subtitle').textContent = `${ctx.isPlayerAttacker ? '我軍主動進攻' : '敵軍來襲・守城迎擊'} ｜ 季節：${seasonObj.name} ｜ 城郭規模：${ctx.castleLevel}階`;

    // Balance of Power estimation
    const pSoldiers = ctx.playerUnits.reduce((s, u) => s + u.soldiers, 0);
    const eSoldiers = ctx.enemyUnits.reduce((s, u) => s + u.soldiers, 0);
    const pPower = this.campaign ? this.campaign._evaluateArmyPower(ctx.playerUnits, ctx.playerClan, ctx.castleLevel, !ctx.isPlayerAttacker) : pSoldiers;
    const ePower = this.campaign ? this.campaign._evaluateArmyPower(ctx.enemyUnits, ctx.enemyClan, ctx.castleLevel, ctx.isPlayerAttacker) : eSoldiers;
    const pPct = Math.round((pPower / Math.max(1, pPower + ePower)) * 100);

    document.getElementById('prebattle-power-player').style.width = `${pPct}%`;
    document.getElementById('prebattle-power-enemy').style.width = `${100 - pPct}%`;

    const renderSide = (clan, units, total) => `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        ${renderClanMonSVG(clan.id, 42)}
        <div>
          <div style="font-family:var(--font-serif);font-size:17px;font-weight:700;">${clan.name}（${clan.fullName}）</div>
          <div style="font-size:12.5px;color:#5a4a3d;">參戰兵力：<strong>${units.length} 隊 / 共 ${total} 人</strong></div>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:170px;overflow-y:auto;">
        ${units
          .map((u) => {
            const def = UNIT_TYPES[u.typeId];
            return `<span style="padding:4px 8px;border-radius:4px;background:rgba(255,252,245,0.82);border:1px solid #bda377;font-size:12px;">${def?.icon || '⚔️'} ${def?.shortName || u.typeId} (${u.soldiers})</span>`;
          })
          .join('')}
      </div>
    `;

    document.getElementById('prebattle-player-side').innerHTML = renderSide(pClan, ctx.playerUnits, pSoldiers);
    document.getElementById('prebattle-enemy-side').innerHTML = renderSide(eClan, ctx.enemyUnits, eSoldiers);

    const retreatBtn = document.getElementById('btn-retreat-battle');
    if (retreatBtn) {
      retreatBtn.classList.toggle('hidden', !ctx.isPlayerAttacker);
    }

    modal?.classList.remove('hidden');
  }

  // ==================== 3D BATTLE LAUNCH & HUD CONTROLLER ====================

  _launch3DBattle(battleContext, origin = 'campaign') {
    this.currentBattleContext = battleContext;
    this.currentBattleOrigin = origin;
    this.latestBattleResult = null;
    this._showScreen('battle');

    const container = document.getElementById('battle-canvas-container');
    const minimap = document.getElementById('battle-minimap');

    if (this.battleEngine) {
      this.battleEngine.destroy();
    }

    this.battleEngine = new Battle3DEngine(container, minimap, {
      onHUDUpdate: (hud) => this._renderBattleHUD(hud),
      onAdvisor: (msg, tone) => this._showBattleAdvisor(msg, tone),
      onBattleDecision: (summary, canChase) => {
        this.latestBattleResult = summary;
        this._openPostBattleModal(summary, canChase);
      },
      onBattleEnded: (summary) => {
        this.latestBattleResult = summary;
        this._openPostBattleModal(summary, false);
      }
    });

    this.battleEngine.startBattle(battleContext);
  }

  _bindBattleUI() {
    document.getElementById('btn-start-deployment-battle')?.addEventListener('click', () => {
      this.battleEngine?.beginCombatPhase();
    });

    document.getElementById('btn-speed-pause')?.addEventListener('click', () => {
      if (!this.battleEngine) return;
      this.battleEngine.setSpeed(this.battleEngine.speedMultiplier, !this.battleEngine.paused);
    });
    document.getElementById('btn-speed-1x')?.addEventListener('click', () => this.battleEngine?.setSpeed(1, false));
    document.getElementById('btn-speed-2x')?.addEventListener('click', () => this.battleEngine?.setSpeed(2, false));
    document.getElementById('btn-speed-3x')?.addEventListener('click', () => this.battleEngine?.setSpeed(3, false));

    document.getElementById('btn-battle-cinematic')?.addEventListener('click', () => {
      this.battleEngine?.toggleCinematicCamera();
    });

    document.getElementById('btn-battle-retreat')?.addEventListener('click', () => {
      if (!this.battleEngine) return;
      audio.playHyoshigi();
      // If currently chasing routing enemies, ending battle counts as Victory! Otherwise retreating forfeits battle.
      const won = this.battleEngine.phase === 'chasing';
      const summary = this.battleEngine.finishBattle(won);
      this.latestBattleResult = summary;
      this._openPostBattleModal(summary, false);
    });

    // Tactical Orders
    document.getElementById('btn-order-run')?.addEventListener('click', () => this.battleEngine?.toggleSelectedOrder('run'));
    document.getElementById('btn-order-guard')?.addEventListener('click', () => this.battleEngine?.toggleSelectedOrder('guard'));
    document.getElementById('btn-order-skirmish')?.addEventListener('click', () => this.battleEngine?.toggleSelectedOrder('skirmish'));
    document.getElementById('btn-order-halt')?.addEventListener('click', () => this.battleEngine?.toggleSelectedOrder('halt'));
    document.getElementById('btn-unit-ability')?.addEventListener('click', () => this.battleEngine?.activateSelectedAbility());

    // Click minimap to jump 3D camera directly to that spot!
    const minimap = document.getElementById('battle-minimap');
    minimap?.addEventListener('click', (e) => {
      if (!this.battleEngine) return;
      const rect = minimap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const wx = (nx - 0.5) * 330;
      const wz = (ny - 0.5) * 330;
      this.battleEngine.cinematicFollow = false;
      this.battleEngine.camTarget.set(wx, this.battleEngine.getTerrainHeight(wx, wz), wz);
      this.battleEngine._updateCameraTransform();
    });
  }

  _renderBattleHUD(hud) {
    // Topbar Phase & Start button
    const phaseBadge = document.getElementById('battle-phase-badge');
    const startBtn = document.getElementById('btn-start-deployment-battle');
    if (phaseBadge) {
      phaseBadge.textContent =
        hud.phase === 'deployment'
          ? '🟦 戰前佈陣階段'
          : hud.phase === 'chasing'
            ? '🐎 追擊潰軍中'
            : hud.paused
              ? '⏸ 戰術暫停中'
              : '⚔️ 合戰進行中';
    }
    if (startBtn) {
      startBtn.classList.toggle('hidden', hud.phase !== 'deployment');
    }

    // Balance of Power
    const pPct = Math.round(hud.playerPowerRatio * 100);
    const bopP = document.getElementById('battle-bop-player');
    const bopE = document.getElementById('battle-bop-enemy');
    if (bopP) bopP.style.width = `${pPct}%`;
    if (bopE) bopE.style.width = `${100 - pPct}%`;

    const countsEl = document.getElementById('battle-army-counts');
    if (countsEl) {
      const pName = CLANS[hud.playerClan]?.name || '我軍';
      const eName = CLANS[hud.enemyClan]?.name || '敵軍';
      countsEl.textContent = `${pName} ${hud.playerSoldiers} 人 對陣 ${eName} ${hud.enemySoldiers} 人`;
    }

    // Speed buttons active highlight
    document.getElementById('btn-speed-pause')?.classList.toggle('active', hud.paused);
    document.getElementById('btn-speed-1x')?.classList.toggle('active', !hud.paused && hud.speedMultiplier === 1);
    document.getElementById('btn-speed-2x')?.classList.toggle('active', !hud.paused && hud.speedMultiplier === 2);
    document.getElementById('btn-speed-3x')?.classList.toggle('active', !hud.paused && hud.speedMultiplier === 3);
    document.getElementById('btn-battle-cinematic')?.classList.toggle('active', hud.cinematicFollow);

    const retreatBtn = document.getElementById('btn-battle-retreat');
    if (retreatBtn) {
      retreatBtn.textContent = hud.phase === 'chasing' ? '🏯 結束追擊・結算' : '🏳️ 撤退/結算';
    }

    // Render Shogun 2 Vertical Washi Unit Cards
    this._renderBattleUnitCards(hud.playerCards);

    // Render Selected Unit Inspector & Orders State
    const selectedCards = hud.playerCards.filter((c) => c.selected && c.alive > 0);
    this._renderBattleInspectorAndOrders(selectedCards);
  }

  _renderBattleUnitCards(cards) {
    const strip = document.getElementById('battle-unit-cards');
    if (!strip) return;

    // Build/update cards in-place so clicks are never swallowed by 220ms DOM rebuilds!
    if (strip.children.length !== cards.length) {
      strip.innerHTML = cards
        .map(
          (c) => `
          <div class="unit-card" data-reg-id="${c.id}">
            <div class="unit-card-top">
              <span class="uc-status"></span>
              <span class="unit-card-count"></span>
            </div>
            <div class="unit-card-icon">${c.icon}</div>
            <div class="unit-card-name">${c.shortName}</div>
            <div class="unit-card-bars">
              <div class="unit-bar-track" title="兵力"><div class="unit-bar-hp"></div></div>
              <div class="unit-bar-track" title="士氣"><div class="unit-bar-morale"></div></div>
              ${c.maxAmmo > 0 ? '<div class="unit-bar-track" title="彈藥"><div class="unit-bar-ammo"></div></div>' : ''}
            </div>
          </div>
        `
        )
        .join('');

      strip.querySelectorAll('.unit-card').forEach((cardEl) => {
        cardEl.addEventListener('click', (e) => {
          const id = cardEl.dataset.regId;
          this.battleEngine?.selectRegimentById(id, e.shiftKey, false);
        });
        cardEl.addEventListener('dblclick', () => {
          const id = cardEl.dataset.regId;
          this.battleEngine?.selectRegimentById(id, false, false);
          this.battleEngine?.focusCameraOnRegiment(id);
        });
      });
    }

    cards.forEach((c, idx) => {
      const el = strip.children[idx];
      if (!el) return;
      const isRouting = c.moraleState === 'routing' || c.moraleState === 'shattered';
      el.classList.toggle('active', c.selected);
      el.classList.toggle('wavering', c.moraleState === 'wavering' && c.alive > 0);
      el.classList.toggle('routing', isRouting && c.alive > 0);
      el.classList.toggle('dead', c.alive <= 0);

      const statusSpan = el.querySelector('.uc-status');
      if (statusSpan) {
        statusSpan.textContent =
          c.alive <= 0
            ? '💀'
            : c.yariWall
              ? '🔱'
              : c.abilityActiveTimer > 0
                ? '🔥'
                : c.hidden
                  ? '👁️'
                  : c.running
                    ? '🏃'
                    : '';
      }

      const countSpan = el.querySelector('.unit-card-count');
      if (countSpan) countSpan.textContent = `${c.alive}`;

      const hpBar = el.querySelector('.unit-bar-hp');
      if (hpBar) hpBar.style.width = `${Math.round((c.alive / Math.max(1, c.initial)) * 100)}%`;

      const mBar = el.querySelector('.unit-bar-morale');
      if (mBar) mBar.style.width = `${Math.max(0, Math.min(100, c.morale))}%`;

      const aBar = el.querySelector('.unit-bar-ammo');
      if (aBar && c.maxAmmo > 0) aBar.style.width = `${Math.round((c.ammo / c.maxAmmo) * 100)}%`;
    });
  }

  _renderBattleInspectorAndOrders(selectedCards) {
    const inspector = document.getElementById('battle-unit-inspector');
    const runBtn = document.getElementById('btn-order-run');
    const guardBtn = document.getElementById('btn-order-guard');
    const skirmBtn = document.getElementById('btn-order-skirmish');
    const abilBtn = document.getElementById('btn-unit-ability');

    if (!selectedCards.length) {
      if (inspector) {
        inspector.innerHTML = `<div class="inspector-empty">左鍵點選或框選部隊<br/>按住右鍵拖曳可拉出方陣寬度與朝向</div>`;
      }
      if (abilBtn) {
        abilBtn.disabled = true;
        abilBtn.textContent = '🔥 部隊技能';
      }
      return;
    }

    const u = selectedCards[0];
    const moraleLabels = {
      steady: '<span style="color:#4ade80;">士氣高昂</span>',
      wavering: '<span style="color:#fbbf24;">士氣動搖！</span>',
      routing: '<span style="color:#f87171;">白旗潰逃！</span>',
      shattered: '<span style="color:#ef4444;">徹底崩潰</span>'
    };
    const fatigueLabel =
      u.fatigue < 25 ? '精力充沛' : u.fatigue < 55 ? '稍感喘息' : u.fatigue < 80 ? '相當疲憊' : '精疲力竭';

    const terrainTags = [];
    if (u.hidden) terrainTags.push('👁️ 森林潛伏中');
    else if (u.inForest) terrainTags.push('🌲 森林掩護');
    if (u.inRiver) terrainTags.push('🌊 涉水減速');
    if (u.elevation > 4.0) terrainTags.push(`⛰️ 高地 (+${u.elevation.toFixed(1)}m)`);
    if (u.yariWall) terrainTags.push('🔱 槍衾拒馬陣');

    if (inspector) {
      inspector.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(200,155,60,0.3);padding-bottom:4px;margin-bottom:5px;">
          <strong style="font-family:var(--font-serif);font-size:14px;color:#f5df9d;">
            ${u.icon} ${u.name} ${selectedCards.length > 1 ? `(共選 ${selectedCards.length} 隊)` : ''}
          </strong>
          <span style="font-size:11.5px;color:#cbd5e1;">斬敵 <strong>${u.kills}</strong></span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:11.5px;margin-bottom:4px;">
          <span>兵力: <strong>${u.alive}/${u.initial}</strong></span>
          <span>狀態: ${moraleLabels[u.moraleState] || ''} (${u.morale})</span>
          <span>體力: <strong>${fatigueLabel}</strong></span>
          ${u.maxAmmo > 0 ? `<span>彈藥: <strong>${u.ammo}/${u.maxAmmo}</strong></span>` : ''}
        </div>
        <div style="font-size:11px;color:#b8a891;">
          近攻 ${u.stats.attack} ｜ 近防 ${u.stats.defense} ｜ 護甲 ${u.stats.armor} ｜ 衝鋒 ${u.stats.charge}
        </div>
        ${
          terrainTags.length
            ? `<div style="margin-top:4px;font-size:11px;color:#fde047;">${terrainTags.join(' ・ ')}</div>`
            : ''
        }
      `;
    }

    runBtn?.classList.toggle('active', u.running);
    guardBtn?.classList.toggle('active', u.guardMode);
    skirmBtn?.classList.toggle('active', u.skirmishMode);

    if (abilBtn) {
      const ab = u.ability;
      if (!ab) {
        abilBtn.disabled = true;
        abilBtn.textContent = '無主動技能';
      } else if (ab.toggle) {
        abilBtn.disabled = false;
        abilBtn.textContent = u.yariWall ? `🔱 解除${ab.name} (F)` : `🔱 開啟${ab.name} (F)`;
      } else if (u.abilityActiveTimer > 0) {
        abilBtn.disabled = true;
        abilBtn.textContent = `🔥 ${ab.name} 發動中 (${Math.ceil(u.abilityActiveTimer)}s)`;
      } else if (u.abilityCooldownTimer > 0) {
        abilBtn.disabled = true;
        abilBtn.textContent = `⏳ ${ab.name} (${Math.ceil(u.abilityCooldownTimer)}s)`;
      } else {
        abilBtn.disabled = false;
        abilBtn.textContent = `🔥 ${ab.name} (F)`;
      }
    }
  }

  _showBattleAdvisor(msg, tone) {
    const banner = document.getElementById('battle-advisor-banner');
    const textEl = document.getElementById('battle-advisor-text');
    if (!banner || !textEl) return;

    textEl.textContent = msg;
    banner.style.borderColor = tone === 'bad' ? '#ef4444' : tone === 'good' ? '#4ade80' : '#e5c158';
    banner.classList.remove('hidden');

    clearTimeout(this.advisorHideTimer);
    this.advisorHideTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, 5200);
  }

  _openPostBattleModal(summary, canChase) {
    const modal = document.getElementById('postbattle-modal');
    const titleEl = document.getElementById('postbattle-title');
    const subEl = document.getElementById('postbattle-subtitle');
    const bodyEl = document.getElementById('postbattle-summary');
    const chaseBtn = document.getElementById('btn-postbattle-chase');

    if (titleEl) {
      titleEl.textContent = summary.victoryType || (summary.playerWon ? '合戰大勝！' : '合戰敗北');
      titleEl.style.color = summary.playerWon ? '#7c1914' : '#374151';
    }
    if (subEl) {
      subEl.textContent = summary.playerWon
        ? '敵軍陣線全面崩潰，我方武名響徹戰國！'
        : '勝敗乃兵家常事，重整殘部以圖東山再起。';
    }

    const pClan = CLANS[this.currentBattleContext?.playerClan || 'oda'];
    const eClan = CLANS[this.currentBattleContext?.enemyClan || 'takeda'];

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:8px 0;">
          <div style="padding:12px;border-radius:6px;background:rgba(255,252,245,0.85);border:1.5px solid #bda377;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              ${renderClanMonSVG(pClan.id, 34)}
              <strong>我軍：${pClan.name}</strong>
            </div>
            <div>參戰兵力：<strong>${summary.playerInitial ?? '-'} 人</strong></div>
            <div>陣亡傷損：<strong style="color:#b91c1c;">${summary.playerLost} 人</strong></div>
            <div>殺敵戰果：<strong style="color:#15803d;">${summary.playerKilled} 人</strong></div>
            <div>生還兵力：<strong>${summary.playerRemaining ?? '-'} 人</strong></div>
          </div>
          <div style="padding:12px;border-radius:6px;background:rgba(255,252,245,0.85);border:1.5px solid #bda377;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              ${renderClanMonSVG(eClan.id, 34)}
              <strong>敵軍：${eClan.name}</strong>
            </div>
            <div>參戰兵力：<strong>${summary.enemyInitial ?? '-'} 人</strong></div>
            <div>陣亡傷損：<strong style="color:#b91c1c;">${summary.enemyLost} 人</strong></div>
            <div>殺敵戰果：<strong>${summary.enemyKilled} 人</strong></div>
            <div>殘存逃兵：<strong>${summary.enemyRemaining ?? '-'} 人</strong></div>
          </div>
        </div>
      `;
    }

    if (chaseBtn) {
      chaseBtn.classList.toggle('hidden', !canChase);
    }

    modal?.classList.remove('hidden');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new Shogun2App();
  app.init();
  window.__shogun2App = app;
});
