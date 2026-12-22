// Total War: Shogun 2 Web Edition - Sengoku Campaign Engine & Washi Map Renderer

import {
  SEASONS,
  CLANS,
  UNIT_TYPES,
  BUILDINGS,
  ARTS,
  INITIAL_PROVINCES,
  createUnitInstance,
  getUnitRecruitCost,
  getUnitUpkeep
} from './data.js';
import { drawClanMonCanvas } from './mon.js';
import { audio } from './audio.js';

const VICTORY_TARGET = 10;
const MAX_ARMY_SIZE = 12;
const MAX_RECRUIT_PER_TURN = 2;

const SEA_LANES = new Set([
  'aki|bungo',
  'bungo|tosa',
  'aki|sanuki',
  'bizen|sanuki',
  'sanuki|settsu'
]);

const TAX_RATES = {
  low: { id: 'low', label: '輕稅休養', mult: 0.8, orderDelta: 6 },
  normal: { id: 'normal', label: '常規年貢', mult: 1.0, orderDelta: 0 },
  high: { id: 'high', label: '重稅徵收', mult: 1.28, orderDelta: -8 }
};

const INITIAL_WARS = {
  oda: ['imagawa'],
  takeda: ['imagawa'],
  uesugi: ['ikko'],
  shimazu: ['otomo']
};

const STARTING_ARMIES = {
  oda: ['general', 'oda_long_yari', 'yari_ashigaru', 'yari_ashigaru', 'matchlock_ashigaru', 'bow_ashigaru'],
  takeda: ['general', 'takeda_fire_cavalry', 'yari_cavalry', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'],
  uesugi: ['general', 'naginata_monks', 'bow_monks', 'yari_ashigaru', 'yari_ashigaru', 'yari_cavalry'],
  shimazu: ['general', 'shimazu_katana', 'nodachi_samurai', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'],
  kyoto: [
    'general',
    'katana_samurai',
    'katana_samurai',
    'naginata_monks',
    'naginata_monks',
    'matchlock_ashigaru',
    'bow_monks',
    'yari_cavalry',
    'yari_ashigaru'
  ]
};

// Detailed landmass polygons in 1000 x 640 Washi map space
const HONSHU_POLY = [
  [212, 416], [244, 376], [294, 354], [386, 344], [438, 336], [496, 286],
  [504, 248], [526, 246], [524, 276], [556, 274], [610, 226], [656, 198],
  [706, 152], [748, 86], [804, 82], [818, 118], [822, 186], [794, 232],
  [796, 286], [774, 354], [748, 404], [722, 372], [696, 418], [666, 412],
  [642, 444], [622, 434], [602, 428], [554, 430], [526, 418], [488, 474],
  [442, 474], [424, 432], [384, 406], [336, 404], [264, 420]
];

const SHIKOKU_POLY = [
  [244, 466], [278, 438], [346, 420], [378, 440], [354, 500], [316, 486], [264, 516]
];

const KYUSHU_POLY = [
  [145, 434], [208, 452], [216, 488], [194, 544], [162, 578], [142, 558],
  [114, 574], [94, 522], [84, 478], [96, 444]
];

const SADO_POLY = [
  [578, 206], [592, 192], [604, 200], [594, 220], [580, 218]
];

const AWAJI_POLY = [
  [386, 428], [395, 416], [403, 426], [394, 440]
];

const MOUNTAIN_RANGES = [
  [564, 308, 1.0], [582, 296, 0.85], [596, 316, 0.9], [574, 344, 0.8],
  [608, 348, 0.85], [648, 312, 0.9], [664, 286, 0.85], [732, 232, 0.95],
  [752, 152, 0.9], [462, 336, 0.75], [308, 376, 0.7], [156, 502, 0.75]
];

const CN_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function toJapaneseNumber(n) {
  if (n === 1) return '元';
  if (n < 10) return CN_DIGITS[n];
  if (n === 10) return '十';
  if (n < 20) return '十' + CN_DIGITS[n - 10];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return CN_DIGITS[tens] + '十' + CN_DIGITS[ones];
}

function getJapaneseEra(year) {
  if (year < 1555) return `天文${toJapaneseNumber(year - 1531)}年`;
  if (year < 1558) return `弘治${toJapaneseNumber(year - 1554)}年`;
  if (year < 1570) return `永祿${toJapaneseNumber(year - 1557)}年`;
  if (year < 1573) return `元龜${toJapaneseNumber(year - 1569)}年`;
  if (year < 1592) return `天正${toJapaneseNumber(year - 1572)}年`;
  if (year < 1596) return `文祿${toJapaneseNumber(year - 1591)}年`;
  return `慶長${toJapaneseNumber(year - 1595)}年`;
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export class CampaignGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.callbacks = callbacks || {};

    this.playerClanId = 'oda';
    this.provinces = [];
    this.provinceMap = {};
    this.year = 1545;
    this.seasonIndex = 0;
    this.turn = 1;
    this.koku = 2200;
    this.taxRate = 'normal';
    this.fame = 12;
    this.battlesWon = 0;
    this.realmDivideTriggered = false;
    this.gameOver = null;

    this.unlockedArts = new Set();
    this.currentArt = null;
    this.artProgressMap = {};

    this.relations = {};
    this.aiTreasury = {};
    this.selectedProvinceId = null;
    this.hoveredProvinceId = null;
    this.hoveredBadgeProvId = null;
    this.pendingBattle = null;
    this.aiTurnQueue = [];

    // Camera & input state
    this.camera = { x: 500, y: 360, zoom: 1.05, targetZoom: 1.05 };
    this.viewSize = { width: 1000, height: 640, dpr: 1 };
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.actionBadges = []; // Screen-space hitboxes for clickable neighbor move/attack pills

    // Visual caches & particles
    this.washiPatternCanvas = null;
    this.particles = [];
    this.animFrameId = null;
    this.lastFrameTime = 0;
    this.destroyed = false;

    this._bindCanvasEvents();
    this.resize();
  }

  // ==================== CAMPAIGN INITIALIZATION ====================

  startNewCampaign(playerClanId = 'oda') {
    if (!CLANS[playerClanId]) playerClanId = 'oda';
    this.playerClanId = playerClanId;
    this.year = 1545;
    this.seasonIndex = 0;
    this.turn = 1;
    this.koku = 2200;
    this.taxRate = 'normal';
    this.fame = 12;
    this.battlesWon = 0;
    this.realmDivideTriggered = false;
    this.gameOver = null;
    this.unlockedArts = new Set();
    this.currentArt = null;
    this.artProgressMap = {};
    this.pendingBattle = null;
    this.aiTurnQueue = [];

    // Deep-clone all 19 historical provinces
    this.provinces = INITIAL_PROVINCES.map((p) => ({
      ...p,
      buildings: [...(p.buildings || [])],
      neighbors: [...(p.neighbors || [])],
      army: [],
      movedThisTurn: false,
      recruitQueue: [],
      recruitedThisTurn: 0,
      buildingQueue: null,
      publicOrder: 80
    }));

    this.provinceMap = {};
    for (const prov of this.provinces) {
      this.provinceMap[prov.id] = prov;
    }

    this._initDiplomacy();
    this._initStartingArmies();
    this._initParticles();

    const capitalId = CLANS[this.playerClanId].capital;
    this.selectedProvinceId = capitalId;
    this.centerOnCapital();
    this._startRenderLoop();

    this._log(`${CLANS[this.playerClanId].fullName}於${getJapaneseEra(this.year)}出陣，目標統一日本、就任征夷大將軍！`, 'season');
    this._emitUIUpdate();
  }

  _initDiplomacy() {
    this.relations = {};
    this.aiTreasury = {};
    const playerWarTargets = new Set(INITIAL_WARS[this.playerClanId] || []);
    const playerNeighborClans = new Set();

    for (const prov of this.provinces) {
      if (prov.owner !== this.playerClanId) continue;
      for (const nId of prov.neighbors) {
        const nProv = this.provinceMap[nId];
        if (nProv && nProv.owner !== this.playerClanId) {
          playerNeighborClans.add(nProv.owner);
        }
      }
    }

    for (const clanId of Object.keys(CLANS)) {
      if (clanId === this.playerClanId) continue;
      const atWar = playerWarTargets.has(clanId);
      let opinion = 10;
      if (atWar) opinion = -65;
      else if (clanId === 'ashikaga') opinion = -10;
      else if (playerNeighborClans.has(clanId)) opinion = -5;
      else opinion = 18;

      this.relations[clanId] = {
        status: atWar ? 'war' : 'peace',
        trade: false,
        opinion
      };
      this.aiTreasury[clanId] = clanId === 'ashikaga' ? 2400 : 1800;
    }
  }

  _initStartingArmies() {
    for (const prov of this.provinces) {
      const clan = CLANS[prov.owner];
      const isClanCapital = clan && clan.capital === prov.id;
      let template = null;

      if (prov.owner === this.playerClanId && isClanCapital && STARTING_ARMIES[this.playerClanId]) {
        template = STARTING_ARMIES[this.playerClanId];
      } else if (prov.id === 'kyoto') {
        template = STARTING_ARMIES.kyoto;
      } else if (isClanCapital) {
        template = this._getAICapitalArmyTemplate(prov.owner, prov);
      } else {
        template = this._getAIProvinceArmyTemplate(prov);
      }

      prov.army = template.slice(0, MAX_ARMY_SIZE).map((typeId) => {
        const unit = createUnitInstance(typeId, prov.owner, prov.id === 'kyoto' ? 1 : 0);
        unit.moved = false;
        return unit;
      });
    }
  }

  _getAICapitalArmyTemplate(clanId, prov) {
    if (clanId === 'oda') return ['general', 'oda_long_yari', 'yari_ashigaru', 'matchlock_ashigaru', 'bow_ashigaru'];
    if (clanId === 'takeda') return ['general', 'takeda_fire_cavalry', 'yari_cavalry', 'yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'uesugi') return ['general', 'naginata_monks', 'bow_monks', 'yari_ashigaru', 'yari_ashigaru'];
    if (clanId === 'shimazu') return ['general', 'shimazu_katana', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'imagawa') return ['general', 'katana_samurai', 'yari_ashigaru', 'bow_ashigaru', 'bow_ashigaru'];
    if (clanId === 'hojo') return ['general', 'katana_samurai', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'date') return ['general', 'yari_cavalry', 'matchlock_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'mori') return ['general', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru', 'katana_samurai'];
    if (clanId === 'chosokabe') return ['general', 'bow_ashigaru', 'bow_ashigaru', 'yari_ashigaru', 'yari_ashigaru'];
    if (clanId === 'otomo') return ['general', 'matchlock_ashigaru', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'ikko') return ['general', 'naginata_monks', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    return prov.buildings.includes('stables')
      ? ['general', 'yari_cavalry', 'yari_ashigaru', 'bow_ashigaru']
      : ['general', 'yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
  }

  _getAIProvinceArmyTemplate(prov) {
    const units = ['yari_ashigaru', 'yari_ashigaru', 'bow_ashigaru'];
    if (prov.buildings.includes('sword_dojo')) units.push('katana_samurai');
    else if (prov.buildings.includes('teppo_range')) units.push('matchlock_ashigaru');
    else if (prov.buildings.includes('temple')) units.push('naginata_monks');
    else if (prov.buildings.includes('stables')) units.push('yari_cavalry');
    else if (prov.castleLevel >= 2) units.push('yari_ashigaru');
    return units;
  }

  // ==================== ECONOMY, FOOD & STATE ====================

  _getOwnedProvinces(clanId = this.playerClanId) {
    return this.provinces.filter((p) => p.owner === clanId);
  }

  _calculateClanEconomy(clanId = this.playerClanId) {
    const owned = this._getOwnedProvinces(clanId);
    const isPlayer = clanId === this.playerClanId;
    const clan = CLANS[clanId] || {};
    const bonuses = clan.bonuses || {};
    const arts = isPlayer ? this.unlockedArts : new Set();
    const season = SEASONS[this.seasonIndex];
    const taxCfg = isPlayer ? (TAX_RATES[this.taxRate] || TAX_RATES.normal) : TAX_RATES.normal;

    let grossProvinceIncome = 0;
    let foodProduced = owned.length > 0 ? 2 : 0; // Base clan granary supply
    let foodConsumed = 0;

    for (const prov of owned) {
      let provIncome = prov.baseWealth * 0.35;
      let farmIncome = 0;
      let marketIncome = 0;
      let otherBuildingIncome = 0;

      for (const bId of prov.buildings) {
        const b = BUILDINGS[bId];
        if (!b) continue;
        if (bId === 'farm') farmIncome += b.income;
        else if (bId === 'market') marketIncome += b.income;
        else otherBuildingIncome += b.income;

        if (b.food > 0) foodProduced += b.food;
        else if (b.food < 0) foodConsumed += Math.abs(b.food);
      }

      foodConsumed += Math.max(0, (prov.castleLevel || 1) - 1);

      if (arts.has('equal_fields')) farmIncome *= 1.18;
      if (arts.has('todofuken_trade')) marketIncome *= 1.22;
      if (bonuses.tradeIncomeMult) marketIncome *= bonuses.tradeIncomeMult;

      let totalProv = provIncome + farmIncome + marketIncome + otherBuildingIncome;
      totalProv *= taxCfg.mult;
      if (arts.has('chi_zen')) totalProv *= 1.08;
      if (season.incomeMult) totalProv *= season.incomeMult;

      prov._lastIncome = Math.round(totalProv);
      grossProvinceIncome += prov._lastIncome;
    }

    if (arts.has('equal_fields')) foodProduced += 2;
    const foodSurplus = foodProduced - foodConsumed;

    // Trade treaty income (player)
    let tradeIncome = 0;
    if (isPlayer) {
      for (const [otherClanId, rel] of Object.entries(this.relations)) {
        if (!rel.trade || rel.status === 'war') continue;
        const partnerProvs = this._getOwnedProvinces(otherClanId).length;
        if (partnerProvs === 0) continue;
        let val = 180 + Math.min(4, partnerProvs) * 55;
        if (bonuses.tradeIncomeMult) val *= bonuses.tradeIncomeMult;
        if (arts.has('todofuken_trade')) val *= 1.22;
        tradeIncome += Math.round(val);
      }
    }

    // Army upkeep
    let upkeepTotal = 0;
    for (const prov of owned) {
      for (const u of prov.army) {
        upkeepTotal += getUnitUpkeep(u.typeId, clanId, arts);
      }
    }

    const grossIncome = Math.round(grossProvinceIncome + tradeIncome);
    const netIncome = grossIncome - upkeepTotal;
    return { grossIncome, tradeIncome, upkeepTotal, netIncome, foodSurplus };
  }

  getState() {
    const owned = this._getOwnedProvinces(this.playerClanId);
    const econ = this._calculateClanEconomy(this.playerClanId);
    const seasonObj = SEASONS[this.seasonIndex];
    const hasKyoto = this.provinceMap['kyoto']?.owner === this.playerClanId;
    const selProv = this.selectedProvinceId ? this.provinceMap[this.selectedProvinceId] : null;

    let selectedProvince = null;
    let selectedProvinceRecruitableUnits = [];
    let selectedProvinceBuildableBuildings = [];

    if (selProv) {
      const isPlayerOwned = selProv.owner === this.playerClanId;
      const ownerClan = CLANS[selProv.owner] || {};
      const castleUpgradeCost = selProv.castleLevel === 1 ? 1200 : selProv.castleLevel === 2 ? 2200 : null;
      const maxSlots = (selProv.castleLevel || 1) + 1;

      selectedProvince = {
        id: selProv.id,
        name: selProv.name,
        region: selProv.region,
        x: selProv.x,
        y: selProv.y,
        owner: selProv.owner,
        ownerName: ownerClan.name || selProv.owner,
        ownerColor: ownerClan.color || '#78716c',
        isPlayerOwned,
        isKyoto: !!selProv.isKyoto,
        baseWealth: Math.round(selProv.baseWealth),
        castleLevel: selProv.castleLevel,
        maxBuildings: maxSlots,
        specialty: selProv.specialty,
        buildings: [...selProv.buildings],
        buildingQueue: selProv.buildingQueue ? { ...selProv.buildingQueue } : null,
        army: selProv.army.map((u) => this._cloneUnit(u)),
        recruitQueue: selProv.recruitQueue.map((r) => ({ ...r })),
        recruitedThisTurn: selProv.recruitedThisTurn,
        publicOrder: selProv.publicOrder,
        movedThisTurn: selProv.movedThisTurn,
        neighbors: [...selProv.neighbors],
        income: selProv._lastIncome || Math.round(selProv.baseWealth * 0.35),
        castleUpgradeCost,
        canUpgradeCastle: isPlayerOwned && castleUpgradeCost !== null && !selProv.buildingQueue && this.koku >= castleUpgradeCost,
        movableUnitsCount: selProv.army.filter((u) => !u.moved).length
      };

      if (isPlayerOwned) {
        selectedProvinceRecruitableUnits = this._getRecruitableList(selProv);
        selectedProvinceBuildableBuildings = this._getBuildableList(selProv);
      }
    }

    const diplomacyList = Object.keys(CLANS)
      .filter((id) => id !== this.playerClanId)
      .map((clanId) => {
        const clan = CLANS[clanId];
        const rel = this.relations[clanId] || { status: 'peace', trade: false, opinion: 0 };
        const clanProvs = this._getOwnedProvinces(clanId);
        const totalSoldiers = clanProvs.reduce(
          (sum, p) => sum + p.army.reduce((s, u) => s + u.soldiers, 0),
          0
        );
        return {
          clanId,
          name: clan.name,
          fullName: clan.fullName,
          title: clan.title,
          color: clan.color,
          monChar: clan.monChar,
          provincesOwned: clanProvs.length,
          totalSoldiers,
          status: rel.status,
          atWar: rel.status === 'war',
          trade: rel.trade,
          opinion: rel.opinion,
          tradeValue: 180 + Math.min(4, clanProvs.length) * 55
        };
      });

    return {
      turn: this.turn,
      year: this.year,
      japaneseEra: getJapaneseEra(this.year),
      season: { ...seasonObj },
      seasonId: seasonObj.id,
      playerClan: this.playerClanId,
      koku: Math.round(this.koku),
      grossIncome: econ.grossIncome,
      upkeepTotal: econ.upkeepTotal,
      netIncome: econ.netIncome,
      foodSurplus: econ.foodSurplus,
      taxRate: this.taxRate,
      fame: this.fame,
      realmDivideTriggered: this.realmDivideTriggered,
      ownedCount: owned.length,
      victoryTarget: VICTORY_TARGET,
      hasKyoto,
      selectedProvince,
      selectedProvinceRecruitableUnits,
      selectedProvinceBuildableBuildings,
      unlockedArts: Array.from(this.unlockedArts),
      currentArt: this.currentArt ? { ...this.currentArt } : null,
      diplomacyList,
      gameOver: this.gameOver ? { ...this.gameOver } : null
    };
  }

  _getRecruitableList(prov) {
    const slotsLeft = MAX_ARMY_SIZE - (prov.army.length + prov.recruitQueue.length);
    const turnSlotsLeft = MAX_RECRUIT_PER_TURN - prov.recruitedThisTurn;
    const list = [];

    for (const [typeId, def] of Object.entries(UNIT_TYPES)) {
      if (!def.recruitable) continue;
      if (def.clanOnly && def.clanOnly !== this.playerClanId) continue;

      const cost = getUnitRecruitCost(typeId, this.playerClanId, this.unlockedArts);
      const upkeep = getUnitUpkeep(typeId, this.playerClanId, this.unlockedArts);
      const hasBuilding = !def.reqBuilding || prov.buildings.includes(def.reqBuilding);
      const canAfford = this.koku >= cost;
      const canRecruit = hasBuilding && canAfford && slotsLeft > 0 && turnSlotsLeft > 0;

      list.push({
        id: typeId,
        typeId,
        name: def.name,
        shortName: def.shortName,
        icon: def.icon,
        category: def.category,
        desc: def.desc,
        cost,
        upkeep,
        reqBuilding: def.reqBuilding,
        reqBuildingName: def.reqBuilding ? BUILDINGS[def.reqBuilding]?.name : null,
        hasBuilding,
        canAfford,
        canRecruit,
        stats: {
          size: def.size,
          attack: def.attack,
          defense: def.defense,
          morale: def.morale,
          range: def.range || 0
        }
      });
    }
    return list;
  }

  _getBuildableList(prov) {
    const maxSlots = (prov.castleLevel || 1) + 1;
    const slotsFull = prov.buildings.length >= maxSlots;
    const queueBusy = !!prov.buildingQueue;

    return Object.values(BUILDINGS).map((b) => {
      const alreadyBuilt = prov.buildings.includes(b.id);
      const canAfford = this.koku >= b.cost;
      return {
        ...b,
        alreadyBuilt,
        slotsFull,
        queueBusy,
        canAfford,
        canBuild: !alreadyBuilt && !slotsFull && !queueBusy && canAfford
      };
    });
  }

  // ==================== PLAYER CAMPAIGN ACTIONS ====================

  selectProvince(provId) {
    if (!this.provinceMap[provId]) return false;
    this.selectedProvinceId = provId;
    audio.playHyoshigi();
    this._emitUIUpdate();
    return true;
  }

  setTaxRate(rate) {
    if (!TAX_RATES[rate]) return false;
    this.taxRate = rate;
    audio.playHyoshigi();
    this._log(`稅率調整為【${TAX_RATES[rate].label}】。`, 'economy');
    this._emitUIUpdate();
    return true;
  }

  upgradeCastle(provId) {
    const prov = this.provinceMap[provId];
    if (!prov || prov.owner !== this.playerClanId) return false;
    if (prov.castleLevel >= 3 || prov.buildingQueue) return false;

    const targetLevel = prov.castleLevel + 1;
    const cost = targetLevel === 2 ? 1200 : 2200;
    if (this.koku < cost) {
      this._log(`石高不足，擴建「${prov.name}」城郭需 ${cost} 石！`, 'economy');
      return false;
    }

    this.koku -= cost;
    prov.buildingQueue = {
      type: 'castle',
      id: `castle_lv${targetLevel}`,
      name: targetLevel === 2 ? '擴建二之丸城郭' : '興建巨城天守閣',
      targetLevel,
      turnsLeft: 1,
      totalTurns: 1
    };

    audio.playHyoshigi();
    this._log(`「${prov.name}」開始${prov.buildingQueue.name}（下季竣工，糧食消耗 +1）。`, 'economy');
    this._emitUIUpdate();
    return true;
  }

  constructBuilding(provId, buildingId) {
    const prov = this.provinceMap[provId];
    const bDef = BUILDINGS[buildingId];
    if (!prov || !bDef || prov.owner !== this.playerClanId) return false;
    if (prov.buildingQueue) return false;
    if (prov.buildings.includes(buildingId)) return false;
    if (prov.buildings.length >= (prov.castleLevel || 1) + 1) return false;
    if (this.koku < bDef.cost) {
      this._log(`石高不足，建造「${bDef.name}」需 ${bDef.cost} 石！`, 'economy');
      return false;
    }

    this.koku -= bDef.cost;
    prov.buildingQueue = {
      type: 'building',
      id: buildingId,
      name: bDef.name,
      turnsLeft: bDef.turns,
      totalTurns: bDef.turns
    };

    audio.playHyoshigi();
    this._log(`「${prov.name}」動工興建【${bDef.name}】（需 ${bDef.turns} 季）。`, 'economy');
    this._emitUIUpdate();
    return true;
  }

  recruitUnit(provId, unitTypeId) {
    const prov = this.provinceMap[provId];
    const def = UNIT_TYPES[unitTypeId];
    if (!prov || !def || !def.recruitable || prov.owner !== this.playerClanId) return false;
    if (def.clanOnly && def.clanOnly !== this.playerClanId) return false;
    if (def.reqBuilding && !prov.buildings.includes(def.reqBuilding)) return false;
    if (prov.army.length + prov.recruitQueue.length >= MAX_ARMY_SIZE) return false;
    if (prov.recruitedThisTurn >= MAX_RECRUIT_PER_TURN) {
      this._log(`「${prov.name}」本季已達徵募上限（每季最多 ${MAX_RECRUIT_PER_TURN} 隊）。`, 'economy');
      return false;
    }

    const cost = getUnitRecruitCost(unitTypeId, this.playerClanId, this.unlockedArts);
    if (this.koku < cost) {
      this._log(`石高不足，招募【${def.name}】需 ${cost} 石！`, 'economy');
      return false;
    }

    this.koku -= cost;
    prov.recruitedThisTurn += 1;
    prov.recruitQueue.push({
      typeId: unitTypeId,
      name: def.name,
      turnsLeft: 1
    });

    audio.playHyoshigi();
    this._log(`「${prov.name}」開始徵募【${def.name}】（下季成軍）。`, 'economy');
    this._emitUIUpdate();
    return true;
  }

  startArtResearch(artId) {
    const art = ARTS.find((a) => a.id === artId);
    if (!art || this.unlockedArts.has(artId)) return false;
    if (art.req && !this.unlockedArts.has(art.req)) return false;

    const savedProgress = this.artProgressMap[artId] || 0;
    this.currentArt = {
      id: art.id,
      progress: savedProgress,
      total: art.turns
    };

    audio.playHyoshigi();
    this._log(`開始研習【${art.name}】（尚需 ${art.turns - savedProgress} 季）。`, 'art');
    this._emitUIUpdate();
    return true;
  }

  // ==================== DIPLOMACY ====================

  declareWar(targetClanId, silent = false) {
    const rel = this.relations[targetClanId];
    const targetClan = CLANS[targetClanId];
    if (!rel || !targetClan || rel.status === 'war') return false;

    rel.status = 'war';
    rel.trade = false;
    rel.opinion = Math.max(-100, rel.opinion - 45);

    if (!silent) audio.playTaiko(0.85, 68);
    this._log(`本家正式向【${targetClan.name}】宣戰！通商協定即時廢止。`, 'war');
    this._emitUIUpdate();
    return true;
  }

  proposeTrade(targetClanId) {
    const rel = this.relations[targetClanId];
    const targetClan = CLANS[targetClanId];
    if (!rel || !targetClan || rel.status === 'war' || rel.trade) return false;
    if (this._getOwnedProvinces(targetClanId).length === 0) return false;

    if (this.realmDivideTriggered) {
      this._log(`幕府包圍網期間，${targetClan.name}拒絕與本家進行任何通商！`, 'diplomacy');
      return false;
    }

    if (rel.opinion >= -10) {
      rel.trade = true;
      rel.opinion = Math.min(100, rel.opinion + 12);
      audio.playHyoshigi();
      this._log(`與【${targetClan.name}】締結通商協定，商隊石高收入增加！`, 'diplomacy');
      this._emitUIUpdate();
      return true;
    }

    this._log(`【${targetClan.name}】對本家心存戒備，婉拒通商提議。`, 'diplomacy');
    return false;
  }

  proposePeace(targetClanId) {
    const rel = this.relations[targetClanId];
    const targetClan = CLANS[targetClanId];
    if (!rel || !targetClan || rel.status !== 'war') return false;

    if (this.realmDivideTriggered) {
      this._log(`幕府包圍網已成死戰之局，【${targetClan.name}】絕不議和！`, 'diplomacy');
      return false;
    }

    const playerPower = this._getClanTotalPower(this.playerClanId);
    const enemyPower = this._getClanTotalPower(targetClanId);
    const enemyProvs = this._getOwnedProvinces(targetClanId).length;

    if (enemyProvs === 0) {
      rel.status = 'peace';
      this._emitUIUpdate();
      return true;
    }

    // Stronger player or weakened enemy accepts peace; otherwise requires 300 koku gift
    if (playerPower >= enemyPower * 0.85 || enemyProvs === 1) {
      rel.status = 'peace';
      rel.opinion = Math.max(-25, rel.opinion + 20);
      audio.playHyoshigi();
      this._log(`【${targetClan.name}】同意休戰講和，雙方重歸和平。`, 'diplomacy');
      this._emitUIUpdate();
      return true;
    }

    if (this.koku >= 350 && playerPower >= enemyPower * 0.5) {
      this.koku -= 350;
      rel.status = 'peace';
      rel.opinion = Math.max(-20, rel.opinion + 22);
      audio.playHyoshigi();
      this._log(`獻上 350 石軍資禮金後，【${targetClan.name}】同意締結停戰和約。`, 'diplomacy');
      this._emitUIUpdate();
      return true;
    }

    this._log(`【${targetClan.name}】戰意正盛，拒絕本家停戰請求！`, 'diplomacy');
    return false;
  }

  _getClanTotalPower(clanId) {
    let power = 0;
    for (const p of this._getOwnedProvinces(clanId)) {
      power += this._evaluateArmyPower(p.army, clanId, p.castleLevel, false);
    }
    return power;
  }

  // ==================== ARMY MOVEMENT & BATTLE TRIGGER ====================

  moveOrAttackProvince(fromProvId, toProvId) {
    return this.moveUnits(fromProvId, toProvId, null);
  }

  moveUnits(fromProvId, toProvId, unitUids = null) {
    if (this.gameOver || this.pendingBattle) return false;
    const fromProv = this.provinceMap[fromProvId];
    const toProv = this.provinceMap[toProvId];
    if (!fromProv || !toProv) return false;
    if (fromProv.owner !== this.playerClanId) return false;
    if (!fromProv.neighbors.includes(toProvId)) return false;

    const uidSet = Array.isArray(unitUids) ? new Set(unitUids) : null;
    const readyUnits = fromProv.army.filter((u) => !u.moved && (!uidSet || uidSet.has(u.uid)));
    if (readyUnits.length === 0) {
      this._log(`「${fromProv.name}」目前無可調動之軍勢！`, 'war');
      return false;
    }

    // Friendly movement
    if (toProv.owner === this.playerClanId) {
      const space = MAX_ARMY_SIZE - toProv.army.length;
      if (space <= 0) {
        this._log(`「${toProv.name}」駐軍已達 ${MAX_ARMY_SIZE} 隊上限！`, 'war');
        return false;
      }
      const moving = readyUnits.slice(0, space);
      const movingSet = new Set(moving.map((u) => u.uid));
      fromProv.army = fromProv.army.filter((u) => !movingSet.has(u.uid));
      for (const u of moving) {
        u.moved = true;
        toProv.army.push(u);
      }
      fromProv.movedThisTurn = fromProv.army.every((u) => u.moved);
      this.selectedProvinceId = toProv.id;
      audio.playHyoshigi();
      this._log(`調動 ${moving.length} 隊軍勢進駐「${toProv.name}」。`, 'war');
      this._emitUIUpdate();
      return true;
    }

    // Hostile attack
    const defenderClan = toProv.owner;
    if (this.relations[defenderClan] && this.relations[defenderClan].status !== 'war') {
      this.declareWar(defenderClan, true);
    }

    const defenderUnits = this._getDefenderBattleUnits(toProv);
    const battleContext = {
      id: `battle_${this.turn}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isPlayerAttacker: true,
      attackerClan: this.playerClanId,
      defenderClan,
      fromProvinceId: fromProv.id,
      targetProvinceId: toProv.id,
      provinceName: toProv.name,
      isSiege: (toProv.castleLevel || 1) >= 2 || toProv.army.length > 0,
      castleLevel: toProv.castleLevel || 1,
      season: SEASONS[this.seasonIndex].id,
      playerClan: this.playerClanId,
      enemyClan: defenderClan,
      playerUnits: readyUnits.map((u) => this._cloneUnit(u)),
      enemyUnits: defenderUnits
    };

    this.pendingBattle = {
      context: battleContext,
      attackingUnitUids: readyUnits.map((u) => u.uid),
      fromProvId: fromProv.id,
      toProvId: toProv.id,
      resumeAI: false
    };

    audio.playHoragai();
    this._log(`率領 ${readyUnits.length} 隊進攻${CLANS[defenderClan].name}領地「${toProv.name}」！`, 'war');
    if (this.callbacks.onBattleTriggered) {
      this.callbacks.onBattleTriggered(battleContext);
    } else {
      const autoRes = this.resolveAutoBattle(battleContext);
      this.applyBattleResult(battleContext, autoRes);
    }
    return true;
  }

  _getDefenderBattleUnits(prov) {
    if (prov.army.length > 0) {
      return prov.army.map((u) => this._cloneUnit(u));
    }
    // Castle garrison if field army is empty
    const garrisonTypes = prov.castleLevel >= 3
      ? ['katana_samurai', 'yari_ashigaru', 'bow_ashigaru']
      : prov.castleLevel === 2
        ? ['yari_ashigaru', 'bow_ashigaru']
        : ['yari_ashigaru'];

    return garrisonTypes.map((typeId) => {
      const u = createUnitInstance(typeId, prov.owner, 0);
      u.isGarrison = true;
      return u;
    });
  }

  // ==================== BATTLE RESOLUTION & CONSEQUENCES ====================

  _evaluateArmyPower(units, clanId, castleLevel = 1, isDefender = false) {
    const arts = clanId === this.playerClanId ? this.unlockedArts : new Set();
    let power = 0;

    for (const u of units) {
      if (!u || u.soldiers <= 0) continue;
      const def = UNIT_TYPES[u.typeId];
      if (!def) continue;
      const ratio = u.soldiers / Math.max(1, u.maxSoldiers || def.size);

      let unitScore =
        (u.stats?.attack || def.attack) * 1.4 +
        (u.stats?.defense || def.defense) * 1.2 +
        (u.stats?.armor || def.armor) * 0.9 +
        (u.stats?.charge || def.charge) * 0.75 +
        (u.stats?.morale || def.morale) * 0.35 +
        (def.range ? (def.missileDamage || 16) * 0.95 : 0) +
        (def.isGeneral ? 28 : 0);

      if (arts.has('bushido_way') && !def.range) unitScore *= 1.08;
      if (arts.has('spear_mastery') && (def.isAshigaru || def.category === 'infantry_spear')) unitScore *= 1.09;
      if (arts.has('gunpowder_mastery') && def.range > 0) unitScore *= 1.14;

      unitScore *= 1 + (u.experience || 0) * 0.06;
      power += unitScore * Math.max(0.2, ratio);
    }

    if (isDefender) {
      power *= 1 + 0.12 * Math.max(1, castleLevel);
    }
    return power;
  }

  cancelPendingAttack() {
    if (!this.pendingBattle) return false;
    if (!this.pendingBattle.context?.isPlayerAttacker) return false;
    this.pendingBattle = null;
    audio.playHyoshigi();
    this._log('主公下令暫緩進攻，全軍返回原駐地待命。', 'war');
    this._emitUIUpdate();
    return true;
  }

  resolveAutoBattle(battleContext) {
    const playerIsDef = !battleContext.isPlayerAttacker;
    const enemyIsDef = !!battleContext.isPlayerAttacker;

    const rawPlayer = this._evaluateArmyPower(
      battleContext.playerUnits,
      battleContext.playerClan,
      battleContext.castleLevel,
      playerIsDef
    );
    const rawEnemy = this._evaluateArmyPower(
      battleContext.enemyUnits,
      battleContext.enemyClan,
      battleContext.castleLevel,
      enemyIsDef
    );

    const playerPower = rawPlayer * (0.93 + Math.random() * 0.14);
    const enemyPower = rawEnemy * (0.93 + Math.random() * 0.14);
    const playerWon = playerPower >= enemyPower;

    const strong = Math.max(playerPower, enemyPower);
    const weak = Math.max(1, Math.min(playerPower, enemyPower));
    const ratio = strong / weak;

    let victoryType = '險勝';
    if (ratio >= 2.2) victoryType = '完勝';
    else if (ratio >= 1.45) victoryType = '大勝';
    else if (ratio >= 1.15) victoryType = '勝利';

    const winnerLossRate = Math.min(0.48, Math.max(0.1, 0.44 / Math.pow(ratio, 0.9)));
    const loserLossRate = Math.min(0.92, Math.max(0.56, 0.45 + 0.22 * ratio));

    const playerLossRate = playerWon ? winnerLossRate : loserLossRate;
    const enemyLossRate = playerWon ? loserLossRate : winnerLossRate;

    let playerKilled = 0;
    let enemyKilled = 0;
    let playerLost = 0;
    let enemyLost = 0;

    const applyCasualties = (units, lossRate, isPlayer) =>
      units.map((u) => {
        const cloned = this._cloneUnit(u);
        const before = cloned.soldiers;
        const jitter = 0.8 + Math.random() * 0.4;
        const lost = Math.min(before, Math.max(0, Math.round(before * lossRate * jitter)));
        cloned.soldiers = Math.max(0, before - lost);
        if (isPlayer) {
          playerLost += lost;
          enemyKilled += lost;
        } else {
          enemyLost += lost;
          playerKilled += lost;
        }
        return cloned;
      });

    const playerUnitsAfter = applyCasualties(battleContext.playerUnits, playerLossRate, true);
    const enemyUnitsAfter = applyCasualties(battleContext.enemyUnits, enemyLossRate, false);

    return {
      playerWon,
      victoryType,
      playerUnitsAfter,
      enemyUnitsAfter,
      playerKilled,
      enemyKilled,
      playerLost,
      enemyLost
    };
  }

  applyBattleResult(battleContext, result) {
    const pending = this.pendingBattle;
    const wasMidAITurn = !!(pending && pending.resumeAI);
    this.pendingBattle = null;

    const fromProv = this.provinceMap[battleContext.fromProvinceId];
    const targetProv = this.provinceMap[battleContext.targetProvinceId];
    if (!targetProv) return;

    const attackerWon = battleContext.isPlayerAttacker ? !!result.playerWon : !result.playerWon;

    const mergeSurvivors = (origUnits, afterList, wonSide) => {
      const afterMap = new Map();
      for (const item of afterList || []) {
        if (item && item.uid) afterMap.set(item.uid, item);
      }

      const survivors = [];
      for (const orig of origUnits) {
        const match = afterMap.get(orig.uid);
        const soldiers = match ? Math.max(0, Math.round(match.soldiers)) : 0;
        if (soldiers <= 0) continue;

        const updated = this._cloneUnit(orig);
        updated.soldiers = Math.min(updated.maxSoldiers, soldiers);
        if (wonSide && updated.experience < 5) {
          updated.experience += 1;
          this._recalcUnitStats(updated);
        }
        updated.moved = true;
        survivors.push(updated);
      }
      return survivors;
    };

    const attackerOrig = battleContext.isPlayerAttacker ? battleContext.playerUnits : battleContext.enemyUnits;
    const defenderOrig = battleContext.isPlayerAttacker ? battleContext.enemyUnits : battleContext.playerUnits;
    const attackerAfterRaw = battleContext.isPlayerAttacker ? result.playerUnitsAfter : result.enemyUnitsAfter;
    const defenderAfterRaw = battleContext.isPlayerAttacker ? result.enemyUnitsAfter : result.playerUnitsAfter;

    const attackerSurvivors = mergeSurvivors(attackerOrig, attackerAfterRaw, attackerWon);
    const defenderSurvivors = mergeSurvivors(defenderOrig, defenderAfterRaw, !attackerWon).filter((u) => !u.isGarrison);

    // Remove attacking units from fromProv
    if (fromProv) {
      const marchedUids = new Set(
        pending?.attackingUnitUids || attackerOrig.map((u) => u.uid)
      );
      fromProv.army = fromProv.army.filter((u) => !marchedUids.has(u.uid));
    }

    const attackerClanName = CLANS[battleContext.attackerClan]?.name || battleContext.attackerClan;
    const defenderClanName = CLANS[battleContext.defenderClan]?.name || battleContext.defenderClan;

    if (attackerWon) {
      // Retreat surviving defenders to adjacent friendly province if possible
      if (defenderSurvivors.length > 0) {
        const retreatProv = targetProv.neighbors
          .map((id) => this.provinceMap[id])
          .find((p) => p && p.owner === battleContext.defenderClan && p.army.length < MAX_ARMY_SIZE);
        if (retreatProv) {
          const cap = MAX_ARMY_SIZE - retreatProv.army.length;
          retreatProv.army.push(...defenderSurvivors.slice(0, cap));
        }
      }

      targetProv.owner = battleContext.attackerClan;
      targetProv.army = attackerSurvivors.slice(0, MAX_ARMY_SIZE);
      targetProv.recruitQueue = [];
      targetProv.buildingQueue = null;
      targetProv.publicOrder = 65;
      targetProv.movedThisTurn = true;

      if (result.playerWon) this.battlesWon += 1;
      if (battleContext.isPlayerAttacker) this.selectedProvinceId = targetProv.id;

      this._log(
        `【${attackerClanName}】於「${targetProv.name}」${result.victoryType || '戰勝'}【${defenderClanName}】，成功奪取該國！`,
        'war'
      );
    } else {
      // Attacker repelled -> survivors retreat to fromProv
      targetProv.army = defenderSurvivors.slice(0, MAX_ARMY_SIZE);
      if (fromProv && fromProv.owner === battleContext.attackerClan) {
        const cap = MAX_ARMY_SIZE - fromProv.army.length;
        fromProv.army.push(...attackerSurvivors.slice(0, cap));
        fromProv.movedThisTurn = fromProv.army.every((u) => u.moved);
      }

      if (result.playerWon) this.battlesWon += 1;
      this._log(
        `【${defenderClanName}】成功守住「${targetProv.name}」，擊退【${attackerClanName}】進犯！`,
        'war'
      );
    }

    this._checkEliminatedClans();
    this._updateFameAndEvents();
    this._emitUIUpdate();

    if (wasMidAITurn && !this.gameOver) {
      this._processNextAITurn();
    }
  }

  _checkEliminatedClans() {
    for (const [clanId, rel] of Object.entries(this.relations)) {
      const count = this._getOwnedProvinces(clanId).length;
      if (count === 0 && (rel.status === 'war' || rel.trade)) {
        rel.status = 'peace';
        rel.trade = false;
        this._log(`【${CLANS[clanId]?.name || clanId}】已全土淪陷，大名家業滅亡！`, 'diplomacy');
      }
    }
  }

  _updateFameAndEvents() {
    const ownedCount = this._getOwnedProvinces(this.playerClanId).length;
    const hasKyoto = this.provinceMap['kyoto']?.owner === this.playerClanId;
    this.fame = Math.min(100, ownedCount * 11 + this.battlesWon * 3);

    // Realm Divide (幕府包圍網)
    if (!this.realmDivideTriggered && (this.fame >= 85 || hasKyoto)) {
      this.realmDivideTriggered = true;
      for (const [clanId, rel] of Object.entries(this.relations)) {
        if (this._getOwnedProvinces(clanId).length > 0) {
          rel.status = 'war';
          rel.trade = false;
          rel.opinion = -100;
        }
      }
      audio.playHoragai();
      audio.playWarCry();
      this._log('威名震動天下！足利幕府下達討伐令，【幕府包圍網】正式發動，諸侯全面宣戰！', 'war');
      this.callbacks.onMajorEvent?.(
        '幕府包圍網發動！',
        `<p><strong>${CLANS[this.playerClanId].fullName}</strong> 威名赫赫、兵鋒直指天下中樞，足利將軍家深感恐懼，已密詔天下諸大名共組「<strong>幕府包圍網</strong>」！</p>
         <p>所有現存大名已向本家正式宣戰，所有通商協定即刻中止！唯有一舉攻克 <strong>山城・京都</strong> 並掌控至少 <strong>${VICTORY_TARGET} 國</strong>，方能平定亂世！</p>`
      );
    }

    // Campaign Victory / Defeat
    if (!this.gameOver && hasKyoto && ownedCount >= VICTORY_TARGET) {
      this.gameOver = {
        won: true,
        reason: `於${getJapaneseEra(this.year)}佔領京都並平定 ${ownedCount} 國，就任征夷大將軍！`
      };
      audio.playHoragai();
      this._log('天下布武大業告成！本家就任征夷大將軍，開啟和平盛世！', 'season');
      this.callbacks.onMajorEvent?.(
        '天下統一・就任征夷大將軍！',
        `<p>賀喜主公 <strong>${CLANS[this.playerClanId].fullName}</strong>！</p>
         <p>本家軍勢已入主<strong>山城・京都</strong>並掌握日本 <strong>${ownedCount} 國</strong>江山，朝廷正式冊封主公為<strong>征夷大將軍</strong>！歷時 ${this.turn} 季的戰國群雄割據至此一統天下！</p>`
      );
    } else if (!this.gameOver && ownedCount === 0) {
      this.gameOver = {
        won: false,
        reason: '本家所有領國皆已淪陷，大名家業斷絕。'
      };
      audio.playTaiko(1.0, 52);
      this._log('本家最後城池陷落，家族滅亡……', 'war');
      this.callbacks.onMajorEvent?.(
        '家族滅亡・霸業夢碎',
        `<p>諸行無常，盛者必衰……</p>
         <p><strong>${CLANS[this.playerClanId].name}</strong> 所轄領土已全數喪失，大名家督壯烈殉國，天下霸業止步於${getJapaneseEra(this.year)}。</p>`
      );
    }
  }

  // ==================== TURN PROGRESSION & SMART AI ====================

  endTurn() {
    if (this.gameOver || this.pendingBattle) return false;

    const season = SEASONS[this.seasonIndex];
    const econ = this._calculateClanEconomy(this.playerClanId);
    this.koku = Math.max(-500, this.koku + econ.netIncome);

    // Food surplus growth or famine attrition
    const playerProvs = this._getOwnedProvinces(this.playerClanId);
    const taxCfg = TAX_RATES[this.taxRate] || TAX_RATES.normal;
    const hasZen = this.unlockedArts.has('chi_zen');

    for (const prov of playerProvs) {
      // Wealth growth from food surplus & spring bonus
      if (econ.foodSurplus > 0) {
        const springBoost = season.id === 'spring' ? 1.1 : 1.0;
        prov.baseWealth = Math.min(2400, Math.round(prov.baseWealth + econ.foodSurplus * 8 * springBoost));
      }

      // Public order update
      let orderDelta = taxCfg.orderDelta + (hasZen ? 3 : 0);
      if (prov.buildings.includes('temple')) orderDelta += 4;
      if (econ.foodSurplus < 0) orderDelta -= 6;
      if (prov.publicOrder < 80 && orderDelta >= 0) orderDelta += 3;
      prov.publicOrder = Math.max(15, Math.min(100, prov.publicOrder + orderDelta));

      // Starvation attrition
      if (econ.foodSurplus < 0) {
        const starvRate = Math.min(0.25, Math.abs(econ.foodSurplus) * 0.08);
        this._applyProvinceAttrition(prov, starvRate);
      }

      // Winter attrition on campaigning / unstable hostile frontier armies
      if (season.id === 'winter' && (prov.movedThisTurn || prov.publicOrder < 68)) {
        this._applyProvinceAttrition(prov, season.enemyAttrition * 0.65);
      }

      // Complete building / castle queue
      if (prov.buildingQueue) {
        prov.buildingQueue.turnsLeft -= 1;
        if (prov.buildingQueue.turnsLeft <= 0) {
          const done = prov.buildingQueue;
          prov.buildingQueue = null;
          if (done.type === 'castle') {
            prov.castleLevel = done.targetLevel;
            this._log(`「${prov.name}」${done.name}竣工，城郭防禦與建築欄位提升！`, 'economy');
          } else {
            if (!prov.buildings.includes(done.id)) prov.buildings.push(done.id);
            this._log(`「${prov.name}」的【${done.name}】已落成啟用！`, 'economy');
          }
        }
      }

      // Complete recruitment queue
      if (prov.recruitQueue.length > 0) {
        const remaining = [];
        for (const item of prov.recruitQueue) {
          item.turnsLeft -= 1;
          if (item.turnsLeft <= 0 && prov.army.length < MAX_ARMY_SIZE) {
            const def = UNIT_TYPES[item.typeId];
            const bonusExp = (def?.category === 'infantry_spear' && prov.buildings.includes('yari_dojo')) ? 1 : 0;
            const unit = createUnitInstance(item.typeId, this.playerClanId, bonusExp);
            unit.moved = false;
            prov.army.push(unit);
            this._log(`「${prov.name}」新募【${item.name}】編制完成！`, 'war');
          } else if (item.turnsLeft > 0) {
            remaining.push(item);
          }
        }
        prov.recruitQueue = remaining;
      }

      // Replenish wounded soldiers in friendly castle
      const replenishPct = 0.15 + (prov.castleLevel - 1) * 0.05;
      for (const u of prov.army) {
        if (u.soldiers < u.maxSoldiers) {
          const add = Math.max(2, Math.round(u.maxSoldiers * replenishPct));
          u.soldiers = Math.min(u.maxSoldiers, u.soldiers + add);
        }
      }
    }

    if (econ.foodSurplus < 0) {
      this._log(`全國糧食短缺（${econ.foodSurplus}），領地治安下滑且部隊遭受飢荒減員！`, 'economy');
    } else if (season.id === 'winter') {
      this._log('寒冬降臨，出征行軍或治安未穩之軍勢遭遇風雪凍餒損耗！', 'season');
    }

    // Advance Art research
    if (this.currentArt) {
      this.currentArt.progress += 1;
      this.artProgressMap[this.currentArt.id] = this.currentArt.progress;
      if (this.currentArt.progress >= this.currentArt.total) {
        const art = ARTS.find((a) => a.id === this.currentArt.id);
        this.unlockedArts.add(this.currentArt.id);
        this.currentArt = null;
        this._log(`奧義【${art?.name || '藝道'}】研習完成！全軍獲得永久強化。`, 'art');
      }
    }

    this._log(
      `第 ${this.turn} 季結算：淨收支 ${econ.netIncome >= 0 ? '+' : ''}${econ.netIncome} 石（國庫 ${Math.round(this.koku)} 石）。`,
      'economy'
    );

    // Queue AI clan turns
    this.aiTurnQueue = Object.keys(CLANS).filter(
      (id) => id !== this.playerClanId && this._getOwnedProvinces(id).length > 0
    );

    this._processNextAITurn();
    return true;
  }

  _applyProvinceAttrition(prov, rate) {
    for (const u of prov.army) {
      if (u.soldiers <= 1) continue;
      const loss = Math.max(1, Math.round(u.soldiers * rate));
      u.soldiers = Math.max(1, u.soldiers - loss);
    }
  }

  _processNextAITurn() {
    while (this.aiTurnQueue.length > 0) {
      if (this.gameOver) {
        this.aiTurnQueue = [];
        break;
      }

      const aiClanId = this.aiTurnQueue.shift();
      const aiProvs = this._getOwnedProvinces(aiClanId);
      if (aiProvs.length === 0) continue;

      const econ = this._calculateClanEconomy(aiClanId);
      this.aiTreasury[aiClanId] = Math.max(200, (this.aiTreasury[aiClanId] || 1500) + Math.max(180, econ.netIncome));

      // AI construction & recruitment
      for (const prov of aiProvs) {
        // Replenish AI units
        for (const u of prov.army) {
          if (u.soldiers < u.maxSoldiers) {
            u.soldiers = Math.min(u.maxSoldiers, u.soldiers + Math.max(2, Math.round(u.maxSoldiers * 0.14)));
          }
          u.moved = false;
        }

        // Upgrade or build if rich
        if (this.aiTreasury[aiClanId] >= 1200 && prov.buildings.length < prov.castleLevel + 1) {
          const candidate = !prov.buildings.includes('farm')
            ? 'farm'
            : !prov.buildings.includes('sword_dojo')
              ? 'sword_dojo'
              : null;
          if (candidate && BUILDINGS[candidate]) {
            this.aiTreasury[aiClanId] -= BUILDINGS[candidate].cost;
            prov.buildings.push(candidate);
          }
        }

        // Recruit up to 1 unit per turn if army < 8
        if (prov.army.length < 8 && this.aiTreasury[aiClanId] >= 480) {
          const unitChoice = this._pickAIRecruitType(aiClanId, prov);
          const cost = getUnitRecruitCost(unitChoice, aiClanId);
          if (this.aiTreasury[aiClanId] >= cost) {
            this.aiTreasury[aiClanId] -= cost;
            const unit = createUnitInstance(unitChoice, aiClanId, 0);
            unit.moved = false;
            prov.army.push(unit);
          }
        }
      }

      // AI military action (at most 1 offensive move per AI clan per turn for balanced pacing)
      const triggeredPlayerBattle = this._runAIOffensive(aiClanId, aiProvs);
      if (triggeredPlayerBattle) {
        // Pause AI queue until player completes tactical battle!
        return;
      }
    }

    this._finalizeNewTurn();
  }

  _pickAIRecruitType(clanId, prov) {
    const pool = ['yari_ashigaru', 'bow_ashigaru'];
    if (clanId === 'oda' && prov.buildings.includes('yari_dojo')) pool.push('oda_long_yari', 'oda_long_yari');
    if (clanId === 'takeda' && prov.buildings.includes('stables')) pool.push('takeda_fire_cavalry', 'yari_cavalry');
    if (clanId === 'shimazu' && prov.buildings.includes('sword_dojo')) pool.push('shimazu_katana', 'nodachi_samurai');
    if (clanId === 'uesugi' && prov.buildings.includes('temple')) pool.push('naginata_monks', 'bow_monks');
    if (prov.buildings.includes('sword_dojo')) pool.push('katana_samurai');
    if (prov.buildings.includes('teppo_range')) pool.push('matchlock_ashigaru');
    if (prov.buildings.includes('stables')) pool.push('yari_cavalry');
    if (prov.buildings.includes('temple')) pool.push('naginata_monks');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  _runAIOffensive(aiClanId, aiProvs) {
    // Ashikaga defends Kyoto cautiously unless attacked or Realm Divide
    if (aiClanId === 'ashikaga' && !this.realmDivideTriggered) return false;

    for (const fromProv of aiProvs) {
      if (fromProv.army.length < 4) continue;

      // Leave 1 unit behind when marching so capital isn't totally empty
      const attackers = fromProv.army.slice(0, Math.max(3, fromProv.army.length - 1));
      const atkPower = this._evaluateArmyPower(attackers, aiClanId, 1, false);

      let bestTarget = null;
      let bestRatio = 0;

      for (const nId of fromProv.neighbors) {
        const targetProv = this.provinceMap[nId];
        if (!targetProv || targetProv.owner === aiClanId) continue;

        const isTargetPlayer = targetProv.owner === this.playerClanId;
        if (isTargetPlayer) {
          const rel = this.relations[aiClanId];
          if (!rel || (rel.status !== 'war' && !this.realmDivideTriggered)) continue;
        } else {
          // Only major war-prone or opportunistic attacks against other AI
          if (Math.random() > 0.35) continue;
        }

        const defUnits = this._getDefenderBattleUnits(targetProv);
        const defPower = this._evaluateArmyPower(defUnits, targetProv.owner, targetProv.castleLevel, true);
        const ratio = atkPower / Math.max(1, defPower);
        const threshold = isTargetPlayer ? 1.18 : 1.25;

        if (ratio >= threshold && ratio > bestRatio) {
          bestRatio = ratio;
          bestTarget = targetProv;
        }
      }

      if (!bestTarget) continue;

      if (bestTarget.owner === this.playerClanId) {
        // Trigger real battle against player!
        const defUnits = this._getDefenderBattleUnits(bestTarget);
        const battleContext = {
          id: `battle_ai_${this.turn}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          isPlayerAttacker: false,
          attackerClan: aiClanId,
          defenderClan: this.playerClanId,
          fromProvinceId: fromProv.id,
          targetProvinceId: bestTarget.id,
          provinceName: bestTarget.name,
          isSiege: (bestTarget.castleLevel || 1) >= 2 || bestTarget.army.length > 0,
          castleLevel: bestTarget.castleLevel || 1,
          season: SEASONS[this.seasonIndex].id,
          playerClan: this.playerClanId,
          enemyClan: aiClanId,
          playerUnits: defUnits,
          enemyUnits: attackers.map((u) => this._cloneUnit(u))
        };

        this.pendingBattle = {
          context: battleContext,
          attackingUnitUids: attackers.map((u) => u.uid),
          fromProvId: fromProv.id,
          toProvId: bestTarget.id,
          resumeAI: true
        };

        audio.playHoragai();
        this._log(`敵軍警訊！【${CLANS[aiClanId].name}】大軍自「${fromProv.name}」進犯「${bestTarget.name}」！`, 'war');

        if (this.callbacks.onBattleTriggered) {
          this.callbacks.onBattleTriggered(battleContext);
          return true;
        } else {
          const autoRes = this.resolveAutoBattle(battleContext);
          this.applyBattleResult(battleContext, autoRes);
          return true;
        }
      } else {
        // AI vs AI auto-resolve
        const defUnits = this._getDefenderBattleUnits(bestTarget);
        const ctx = {
          isPlayerAttacker: false,
          attackerClan: aiClanId,
          defenderClan: bestTarget.owner,
          fromProvinceId: fromProv.id,
          targetProvinceId: bestTarget.id,
          provinceName: bestTarget.name,
          castleLevel: bestTarget.castleLevel || 1,
          playerClan: bestTarget.owner,
          enemyClan: aiClanId,
          playerUnits: defUnits,
          enemyUnits: attackers.map((u) => this._cloneUnit(u))
        };
        const res = this.resolveAutoBattle(ctx);
        this.pendingBattle = {
          context: ctx,
          attackingUnitUids: attackers.map((u) => u.uid),
          fromProvId: fromProv.id,
          toProvId: bestTarget.id,
          resumeAI: false
        };
        this.applyBattleResult(ctx, res);
        return false;
      }
    }
    return false;
  }

  _finalizeNewTurn() {
    this.turn += 1;
    this.seasonIndex = (this.seasonIndex + 1) % SEASONS.length;
    if (this.seasonIndex === 0) {
      this.year += 1;
    }

    for (const prov of this.provinces) {
      prov.movedThisTurn = false;
      prov.recruitedThisTurn = 0;
      for (const u of prov.army) {
        u.moved = false;
      }
    }

    const newSeason = SEASONS[this.seasonIndex];
    this._initParticles();
    this._log(`${getJapaneseEra(this.year)}・${newSeason.name}（${newSeason.desc}）`, 'season');
    this._updateFameAndEvents();
    this._emitUIUpdate();
  }

  // ==================== CAMERA, CONTROLS & LIFECYCLE ====================

  zoom(factor) {
    this.camera.targetZoom = Math.min(2.2, Math.max(0.65, this.camera.targetZoom * factor));
    this.camera.zoom = this.camera.targetZoom;
  }

  centerOnProvince(provId) {
    const prov = this.provinceMap[provId];
    if (!prov) return;
    this.camera.x = prov.x;
    this.camera.y = prov.y;
  }

  centerOnCapital() {
    const capitalId = CLANS[this.playerClanId]?.capital || 'owari';
    this.centerOnProvince(capitalId);
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || this.canvas.clientWidth || 1000);
    const h = Math.max(240, rect.height || this.canvas.clientHeight || 640);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    this.viewSize = { width: w, height: h, dpr };
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  destroy() {
    this.destroyed = true;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this._unbindCanvasEvents();
  }

  _bindCanvasEvents() {
    if (!this.canvas) return;

    this._onMouseDown = (e) => {
      if (e.button === 0) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStart = {
          x: e.clientX,
          y: e.clientY,
          camX: this.camera.x,
          camY: this.camera.y
        };
      }
    };

    this._onMouseMove = (e) => {
      const { cx, cy, wx, wy } = this._eventToCoords(e);
      if (this.isDragging) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          this.dragMoved = true;
          this.camera.x = Math.min(920, Math.max(80, this.dragStart.camX - dx / this.camera.zoom));
          this.camera.y = Math.min(590, Math.max(50, this.dragStart.camY - dy / this.camera.zoom));
        }
        return;
      }

      const badge = this._hitTestBadge(cx, cy);
      this.hoveredBadgeProvId = badge ? badge.provId : null;
      const prov = this._hitTestProvince(wx, wy);
      this.hoveredProvinceId = prov ? prov.id : null;
      this.canvas.style.cursor = badge || prov ? 'pointer' : 'grab';
    };

    this._onMouseUp = (e) => {
      if (e.button !== 0) return;
      const wasDrag = this.dragMoved;
      this.isDragging = false;
      if (wasDrag) return;

      const { cx, cy, wx, wy } = this._eventToCoords(e);
      const badge = this._hitTestBadge(cx, cy);
      if (badge && this.selectedProvinceId) {
        this.moveOrAttackProvince(this.selectedProvinceId, badge.provId);
        return;
      }

      const clickedProv = this._hitTestProvince(wx, wy);
      if (!clickedProv) return;

      const sel = this.selectedProvinceId ? this.provinceMap[this.selectedProvinceId] : null;
      const hasReadyArmy = sel && sel.owner === this.playerClanId && sel.army.some((u) => !u.moved);
      const isNeighbor = sel && sel.neighbors.includes(clickedProv.id);

      if (hasReadyArmy && isNeighbor) {
        if (clickedProv.owner !== this.playerClanId || e.shiftKey) {
          this.moveOrAttackProvince(sel.id, clickedProv.id);
          return;
        }
      }

      this.selectProvince(clickedProv.id);
    };

    this._onContextMenu = (e) => {
      e.preventDefault();
      const { wx, wy } = this._eventToCoords(e);
      const targetProv = this._hitTestProvince(wx, wy);
      const sel = this.selectedProvinceId ? this.provinceMap[this.selectedProvinceId] : null;
      if (targetProv && sel && sel.owner === this.playerClanId && sel.neighbors.includes(targetProv.id)) {
        this.moveOrAttackProvince(sel.id, targetProv.id);
      }
    };

    this._onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoom(factor);
    };

    this._onResize = () => this.resize();

    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('resize', this._onResize);
  }

  _unbindCanvasEvents() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    this.canvas.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('resize', this._onResize);
  }

  _eventToCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const wx = (cx - this.viewSize.width / 2) / this.camera.zoom + this.camera.x;
    const wy = (cy - this.viewSize.height / 2) / this.camera.zoom + this.camera.y;
    return { cx, cy, wx, wy };
  }

  _hitTestProvince(wx, wy) {
    let best = null;
    let bestDist = 30;
    for (const prov of this.provinces) {
      const d = Math.hypot(wx - prov.x, wy - prov.y);
      if (d <= bestDist) {
        bestDist = d;
        best = prov;
      }
    }
    return best;
  }

  _hitTestBadge(cx, cy) {
    for (const b of this.actionBadges) {
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  // ==================== WASHI MAP RENDERER ====================

  _startRenderLoop() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    this.lastFrameTime = performance.now();

    const frame = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this._updateParticles(dt);
      this._render(now / 1000);
      this.animFrameId = requestAnimationFrame(frame);
    };
    this.animFrameId = requestAnimationFrame(frame);
  }

  _ensureWashiBase() {
    if (this.washiPatternCanvas) return;
    const c = document.createElement('canvas');
    c.width = 1000;
    c.height = 640;
    const g = c.getContext('2d');

    // Warm antique Washi parchment gradient
    const bg = g.createRadialGradient(500, 320, 90, 500, 320, 650);
    bg.addColorStop(0, '#f3e8ce');
    bg.addColorStop(0.65, '#e7d6b1');
    bg.addColorStop(1, '#d3be92');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1000, 640);

    // Subtle paper fiber texture
    for (let i = 0; i < 2400; i++) {
      const px = Math.random() * 1000;
      const py = Math.random() * 640;
      g.fillStyle = i % 2 === 0 ? 'rgba(110, 82, 46, 0.045)' : 'rgba(255, 250, 235, 0.06)';
      g.fillRect(px, py, 1 + Math.random() * 2.5, 1);
    }

    // Traditional cartography rhumb lines & subtle latitude grid
    g.strokeStyle = 'rgba(120, 90, 52, 0.1)';
    g.lineWidth = 0.8;
    for (let x = 80; x < 1000; x += 120) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 640);
      g.stroke();
    }
    for (let y = 80; y < 640; y += 120) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1000, y);
      g.stroke();
    }

    this.washiPatternCanvas = c;
  }

  _initParticles() {
    const seasonId = SEASONS[this.seasonIndex]?.id || 'spring';
    const count = seasonId === 'winter' ? 56 : 42;
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.viewSize.width,
        y: Math.random() * this.viewSize.height,
        vx: (seasonId === 'summer' ? (Math.random() - 0.5) * 14 : 12 + Math.random() * 22),
        vy: seasonId === 'summer' ? (Math.random() - 0.5) * 12 : 16 + Math.random() * 28,
        size: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  _updateParticles(dt) {
    const { width, height } = this.viewSize;
    const seasonId = SEASONS[this.seasonIndex]?.id || 'spring';

    for (const p of this.particles) {
      p.phase += dt * 2.1;
      p.x += (p.vx + Math.sin(p.phase) * 10) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      if (p.x > width + 20) p.x = -20;
      if (p.x < -20) p.x = width + 20;
      if (p.y > height + 20) {
        p.y = -15;
        p.x = Math.random() * width;
      }
      if (seasonId === 'summer' && p.y < -20) p.y = height + 15;
    }
  }

  _render(timeSec) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const { width, height, dpr } = this.viewSize;
    this._ensureWashiBase();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Base sea parchment backdrop
    ctx.fillStyle = '#d8c59e';
    ctx.fillRect(0, 0, width, height);

    // World space transform
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Washi ocean & watermarks
    ctx.drawImage(this.washiPatternCanvas, 0, 0);
    this._drawOceanDetails(ctx);

    // 2. Japanese islands (Kyushu, Shikoku, Awaji, Sado, Honshu)
    this._drawAllLandmasses(ctx);

    // 3. Clan territory colored auras clipped/blended over landmasses
    this._drawTerritoryAuras(ctx);

    // 4. Sumi-e mountains, Lake Biwa & Mt. Fuji
    this._drawTerrainLandmarks(ctx);

    // 5. Stone highways & dashed sea lanes
    this._drawRoadsAndSeaLanes(ctx);

    // 6. Selected province tactical rings & province nodes
    const screenBadges = this._drawProvincesAndHighlights(ctx, timeSec);

    ctx.restore();

    // 7. Screen-space floating clickable action badges (for trackpad/left-click play)
    this._drawActionBadges(ctx, screenBadges);

    // 8. Map border, decorative calligraphy title & compass rose
    this._drawMapCartouche(ctx, width, height);

    // 9. Animated seasonal particles
    this._drawSeasonalParticles(ctx, timeSec);
  }

  _drawOceanDetails(ctx) {
    // Traditional wave ripples in surrounding seas
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 96, 74, 0.16)';
    ctx.lineWidth = 1.1;
    const waveSpots = [
      [150, 220], [320, 190], [450, 150], [890, 260], [880, 440], [460, 560], [720, 520]
    ];
    for (const [wx, wy] of waveSpots) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(wx + i * 16, wy, 9, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }

    // Calligraphy sea labels
    ctx.fillStyle = 'rgba(92, 68, 42, 0.34)';
    ctx.font = 'bold 22px "Noto Serif TC", "PMingLiU", serif';
    ctx.textAlign = 'center';
    ctx.fillText('日 本 海', 390, 195);
    ctx.fillText('東 海 ・ 太 平 洋', 760, 515);
    ctx.font = 'bold 14px "Noto Serif TC", serif';
    ctx.fillText('瀨 戶 內 海', 310, 426);
    ctx.restore();
  }

  _tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  }

  _drawAllLandmasses(ctx) {
    const polys = [KYUSHU_POLY, SHIKOKU_POLY, AWAJI_POLY, SADO_POLY, HONSHU_POLY];

    // Coastal ink aura / water shadow
    ctx.save();
    for (const poly of polys) {
      this._tracePoly(ctx, poly);
      ctx.shadowColor = 'rgba(84, 68, 48, 0.28)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#efe2c2';
      ctx.fill();
    }
    ctx.restore();

    // Sumi-e ink coastline borders
    ctx.save();
    for (const poly of polys) {
      this._tracePoly(ctx, poly);
      ctx.strokeStyle = '#4a3723';
      ctx.lineWidth = 2.1;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTerritoryAuras(ctx) {
    const polys = [KYUSHU_POLY, SHIKOKU_POLY, AWAJI_POLY, SADO_POLY, HONSHU_POLY];
    ctx.save();
    ctx.beginPath();
    for (const poly of polys) {
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
    }
    ctx.clip();

    for (const prov of this.provinces) {
      const color = CLANS[prov.owner]?.color || '#78716c';
      const grad = ctx.createRadialGradient(prov.x, prov.y, 8, prov.x, prov.y, 58);
      grad.addColorStop(0, this._hexToRgba(color, 0.36));
      grad.addColorStop(0.65, this._hexToRgba(color, 0.16));
      grad.addColorStop(1, this._hexToRgba(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(prov.x, prov.y, 58, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawTerrainLandmarks(ctx) {
    ctx.save();
    // Lake Biwa (琵琶湖) near Omi & Kyoto
    ctx.beginPath();
    ctx.ellipse(481, 351, 9, 15, 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#b9ceb9';
    ctx.fill();
    ctx.strokeStyle = '#5b523e';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Sumi-e mountain peaks along central spine
    for (const [mx, my, scale] of MOUNTAIN_RANGES) {
      const w = 13 * scale;
      const h = 11 * scale;
      ctx.beginPath();
      ctx.moveTo(mx - w, my + h * 0.5);
      ctx.lineTo(mx, my - h * 0.65);
      ctx.lineTo(mx + w, my + h * 0.5);
      ctx.strokeStyle = 'rgba(78, 59, 38, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(mx, my - h * 0.65);
      ctx.lineTo(mx + w * 0.35, my + h * 0.4);
      ctx.strokeStyle = 'rgba(78, 59, 38, 0.25)';
      ctx.stroke();
    }

    // Snow-capped Mt. Fuji (富士山) between Suruga & Kai
    const fx = 626;
    const fy = 387;
    ctx.beginPath();
    ctx.moveTo(fx - 20, fy + 10);
    ctx.quadraticCurveTo(fx - 8, fy + 2, fx - 5, fy - 11);
    ctx.lineTo(fx + 5, fy - 11);
    ctx.quadraticCurveTo(fx + 8, fy + 2, fx + 20, fy + 10);
    ctx.closePath();
    ctx.fillStyle = '#7c6a58';
    ctx.fill();
    ctx.strokeStyle = '#3b2c1e';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Fuji snow cap
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy - 11);
    ctx.lineTo(fx + 5, fy - 11);
    ctx.lineTo(fx + 9, fy - 1);
    ctx.lineTo(fx + 3, fy - 4);
    ctx.lineTo(fx, fy);
    ctx.lineTo(fx - 4, fy - 4);
    ctx.lineTo(fx - 9, fy - 1);
    ctx.closePath();
    ctx.fillStyle = '#fdfaf2';
    ctx.fill();

    ctx.fillStyle = 'rgba(60, 42, 24, 0.72)';
    ctx.font = 'bold 9px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('富士山', fx, fy + 20);
    ctx.restore();
  }

  _drawRoadsAndSeaLanes(ctx) {
    const drawn = new Set();
    ctx.save();
    for (const prov of this.provinces) {
      for (const nId of prov.neighbors) {
        const key = pairKey(prov.id, nId);
        if (drawn.has(key)) continue;
        drawn.add(key);

        const target = this.provinceMap[nId];
        if (!target) continue;
        const isSea = SEA_LANES.has(key);

        ctx.beginPath();
        ctx.moveTo(prov.x, prov.y);
        ctx.lineTo(target.x, target.y);

        if (isSea) {
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = 'rgba(42, 86, 118, 0.5)';
          ctx.lineWidth = 1.6;
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(104, 76, 42, 0.45)';
          ctx.lineWidth = 2.0;
        }
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawProvincesAndHighlights(ctx, timeSec) {
    const sel = this.selectedProvinceId ? this.provinceMap[this.selectedProvinceId] : null;
    const hasMovable = sel && sel.owner === this.playerClanId && sel.army.some((u) => !u.moved);
    const reachableSet = new Set(hasMovable ? sel.neighbors : []);
    const screenBadges = [];

    // Highlighted target routes & pulsing rings
    if (hasMovable) {
      for (const nId of sel.neighbors) {
        const target = this.provinceMap[nId];
        if (!target) continue;
        const isFriendly = target.owner === this.playerClanId;
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 4.5);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sel.x, sel.y);
        ctx.lineTo(target.x, target.y);
        ctx.strokeStyle = isFriendly
          ? `rgba(16, 185, 129, ${0.45 + 0.3 * pulse})`
          : `rgba(220, 38, 38, ${0.55 + 0.35 * pulse})`;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Target ring
        ctx.beginPath();
        ctx.arc(target.x, target.y, 26 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = isFriendly
          ? `rgba(16, 185, 129, ${0.7 + 0.25 * pulse})`
          : `rgba(220, 38, 38, ${0.75 + 0.25 * pulse})`;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw each province node
    for (const prov of this.provinces) {
      const isSelected = prov.id === this.selectedProvinceId;
      const isHovered = prov.id === this.hoveredProvinceId;
      const isReachable = reachableSet.has(prov.id);
      const clan = CLANS[prov.owner] || {};
      const color = clan.color || '#78716c';

      // Kyoto Imperial Aura
      if (prov.isKyoto) {
        ctx.save();
        const kGrad = ctx.createRadialGradient(prov.x, prov.y, 6, prov.x, prov.y, 34);
        kGrad.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        kGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = kGrad;
        ctx.beginPath();
        ctx.arc(prov.x, prov.y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Selection or hover halo
      if (isSelected || isHovered) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(prov.x, prov.y, isSelected ? 24 : 21, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#facc15' : 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = isSelected ? 3.2 : 2;
        ctx.stroke();
        ctx.restore();
      }

      // Castle icon
      this._drawCastleIcon(ctx, prov.x, prov.y, prov.castleLevel, !!prov.isKyoto, color);

      // Clan Mon crest
      this._drawMon(ctx, prov.owner, prov.x - 24, prov.y - 6, 12);

      // Province name plate
      ctx.save();
      ctx.font = 'bold 11px "Noto Serif TC", sans-serif';
      const label = prov.name;
      const tw = ctx.measureText(label).width;
      const pw = tw + 14;
      const px = prov.x - pw / 2;
      const py = prov.y + 16;

      ctx.fillStyle = 'rgba(28, 22, 16, 0.86)';
      this._roundRect(ctx, px, py, pw, 17, 4);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = prov.isKyoto ? '#fde047' : '#f5ebd6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, prov.x, py + 8.8);
      ctx.restore();

      // Soldier count banner
      const totalSoldiers = prov.army.reduce((s, u) => s + u.soldiers, 0);
      if (totalSoldiers > 0) {
        const hasReady = prov.owner === this.playerClanId && prov.army.some((u) => !u.moved);
        const bannerText = `${totalSoldiers}人`;
        ctx.save();
        ctx.font = 'bold 10px "Noto Sans TC", "Noto Serif TC", sans-serif';
        const bw = ctx.measureText(bannerText).width + (hasReady ? 18 : 12);
        const bx = prov.x + 12;
        const by = prov.y - 22;

        ctx.fillStyle = color;
        this._roundRect(ctx, bx, by, bw, 15, 3);
        ctx.fill();
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = clan.bannerText || '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(bannerText, bx + 5, by + 7.8);

        if (hasReady) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(bx + bw - 6, by + 7.5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Queue indicator dot
      if (prov.owner === this.playerClanId && (prov.buildingQueue || prov.recruitQueue.length > 0)) {
        ctx.save();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(prov.x - 16, prov.y + 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Register screen-space badge for reachable neighbors
      if (isReachable) {
        const sx = (prov.x - this.camera.x) * this.camera.zoom + this.viewSize.width / 2;
        const sy = (prov.y - 34 - this.camera.y) * this.camera.zoom + this.viewSize.height / 2;
        screenBadges.push({
          provId: prov.id,
          isFriendly: prov.owner === this.playerClanId,
          sx,
          sy
        });
      }
    }

    return screenBadges;
  }

  _drawActionBadges(ctx, screenBadges) {
    this.actionBadges = [];
    for (const b of screenBadges) {
      const label = b.isFriendly ? '🚩 移防' : '⚔️ 進軍';
      ctx.save();
      ctx.font = 'bold 11px "Noto Serif TC", sans-serif';
      const w = ctx.measureText(label).width + 16;
      const h = 21;
      const x = b.sx - w / 2;
      const y = b.sy - h / 2;
      const hovered = this.hoveredBadgeProvId === b.provId;

      ctx.fillStyle = b.isFriendly
        ? (hovered ? '#059669' : 'rgba(6, 95, 70, 0.92)')
        : (hovered ? '#dc2626' : 'rgba(153, 27, 27, 0.92)');
      this._roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = b.isFriendly ? '#6ee7b7' : '#fca5a5';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.sx, b.sy + 0.5);
      ctx.restore();

      this.actionBadges.push({ provId: b.provId, x, y, w, h });
    }
  }

  _drawCastleIcon(ctx, x, y, level, isKyoto, clanColor) {
    ctx.save();
    // Stone foundation
    ctx.fillStyle = '#6b655c';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 10);
    ctx.lineTo(x - 10, y + 2);
    ctx.lineTo(x + 10, y + 2);
    ctx.lineTo(x + 13, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const tiers = Math.min(3, Math.max(1, level || 1));
    for (let t = 0; t < tiers; t++) {
      const tw = 16 - t * 4;
      const th = 5.5;
      const ty = y + 2 - (t + 1) * th;

      ctx.fillStyle = t === 0 && tiers === 1 ? '#b89f7d' : '#f4efe4';
      ctx.fillRect(x - tw / 2, ty, tw, th);
      ctx.strokeRect(x - tw / 2, ty, tw, th);

      // Curved Japanese roof
      ctx.fillStyle = isKyoto ? '#b45309' : t === tiers - 1 ? '#292524' : '#44403c';
      ctx.beginPath();
      ctx.moveTo(x - tw / 2 - 3.5, ty + 1);
      ctx.quadraticCurveTo(x, ty - 4.5, x + tw / 2 + 3.5, ty + 1);
      ctx.lineTo(x + tw / 2 + 1, ty + 2.5);
      ctx.lineTo(x - tw / 2 - 1, ty + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Golden Shachihoko finial on Lv3 or Kyoto
    if (tiers >= 3 || isKyoto) {
      const topY = y + 2 - tiers * 5.5 - 3;
      ctx.fillStyle = isKyoto ? '#facc15' : clanColor;
      ctx.beginPath();
      ctx.arc(x, topY, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMon(ctx, clanId, x, y, radius) {
    if (typeof drawClanMonCanvas === 'function') {
      try {
        drawClanMonCanvas(ctx, clanId, x, y, radius);
        return;
      } catch (_) {
        // Fallback below
      }
    }
    const clan = CLANS[clanId] || {};
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = clan.color || '#57534e';
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = clan.bannerText || '#ffffff';
    ctx.font = `bold ${Math.round(radius * 1.05)}px "Noto Serif TC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clan.monChar || '家', x, y + 0.5);
    ctx.restore();
  }

  _drawMapCartouche(ctx, width, height) {
    ctx.save();
    // Subtle outer sumi-e frame
    ctx.strokeStyle = 'rgba(72, 52, 32, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, width - 16, height - 16);

    // Top-left calligraphy stamp
    ctx.fillStyle = 'rgba(54, 38, 22, 0.78)';
    ctx.font = 'bold 16px "Noto Serif TC", serif';
    ctx.textAlign = 'left';
    ctx.fillText('戰 國 日 本 圖', 22, 34);

    // Red hanko seal
    ctx.fillStyle = 'rgba(185, 28, 28, 0.85)';
    this._roundRect(ctx, 146, 18, 22, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#fef2f2';
    ctx.font = 'bold 9px "Noto Serif TC", "Noto Sans TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('天下', 157, 28);
    ctx.fillText('布武', 157, 37);

    // Bottom-right traditional compass rose
    const rx = width - 48;
    const ry = height - 48;
    ctx.translate(rx, ry);
    ctx.strokeStyle = 'rgba(84, 60, 36, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(4, -5);
      ctx.lineTo(-4, -5);
      ctx.closePath();
      ctx.fillStyle = i === 0 ? 'rgba(185, 28, 28, 0.75)' : 'rgba(84, 60, 36, 0.55)';
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSeasonalParticles(ctx, timeSec) {
    const seasonId = SEASONS[this.seasonIndex]?.id || 'spring';
    ctx.save();
    for (const p of this.particles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (seasonId === 'spring') {
        // Cherry blossom petal
        ctx.fillStyle = 'rgba(249, 168, 212, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.9, p.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (seasonId === 'summer') {
        // Golden firefly glow
        const glow = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 3.5 + p.phase));
        ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (seasonId === 'autumn') {
        // Crimson maple leaf
        ctx.fillStyle = p.size > 5 ? 'rgba(220, 38, 38, 0.7)' : 'rgba(234, 88, 12, 0.7)';
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size * 0.7);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Winter snow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ==================== INTERNAL HELPERS ====================

  _cloneUnit(u) {
    return {
      ...u,
      stats: u.stats ? { ...u.stats } : undefined
    };
  }

  _recalcUnitStats(unit) {
    const fresh = createUnitInstance(unit.typeId, unit.clanId, unit.experience || 0);
    unit.stats = fresh.stats;
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _hexToRgba(hex, alpha) {
    const clean = (hex || '#78716c').replace('#', '');
    if (clean.length !== 6) return `rgba(120, 113, 108, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  _log(message, category = 'season') {
    this.callbacks.onLog?.(message, category);
  }

  _emitUIUpdate() {
    this.callbacks.onUIUpdate?.(this.getState());
  }
}
