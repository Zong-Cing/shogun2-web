// Total War: Shogun 2 Web Edition - Historical Clans, Provinces, Units, Buildings & Arts Data

export const SEASONS = [
  { id: 'spring', name: '春', en: 'Spring', desc: '櫻花盛開・行軍補給順暢，農業成長 +10%', color: '#f9a8d4', enemyAttrition: 0, moveBonus: 1 },
  { id: 'summer', name: '夏', en: 'Summer', desc: '盛夏晴空・士氣昂揚，衝鋒與行軍效率最佳', color: '#86efac', enemyAttrition: 0, moveBonus: 1 },
  { id: 'autumn', name: '秋', en: 'Autumn', desc: '秋收紅葉・年貢石高收入 +15%', color: '#fdba74', enemyAttrition: 0, moveBonus: 1, incomeMult: 1.15 },
  { id: 'winter', name: '冬', en: 'Winter', desc: '嚴冬積雪・滯留敵境的軍勢將遭受冬季凍餒損耗！', color: '#bae6fd', enemyAttrition: 0.12, moveBonus: 0 }
];

export const CLANS = {
  oda: {
    id: 'oda',
    name: '織田家',
    fullName: '織田信長',
    title: '尾張風雲兒・天下布武',
    playable: true,
    monChar: '木',
    monType: 'mokko',
    color: '#eab308',
    secondary: '#1c1917',
    bannerText: '#1c1917',
    capital: 'owari',
    difficulty: '普通',
    summary: '擅長動員龐大足輕軍團與南蠻鐵砲。足輕徵募與維持費大幅降低，且擁有超長距離的「織田長槍足輕」。',
    traits: [
      '所有足輕（槍、長槍、弓、鐵砲）徵募與維持費 -25%',
      '足輕部隊基礎士氣 +8、近戰防禦 +3',
      '專屬兵種：【織田長槍足輕】；開局即可於尾張招募【鐵砲足輕】'
    ],
    bonuses: {
      ashigaruCostMult: 0.75,
      ashigaruMorale: 8,
      ashigaruDefense: 3
    }
  },
  takeda: {
    id: 'takeda',
    name: '武田家',
    fullName: '武田信玄',
    title: '甲斐之虎・風林火山',
    playable: true,
    monChar: '菱',
    monType: 'bishi',
    color: '#dc2626',
    secondary: '#18181b',
    bannerText: '#fef2f2',
    capital: 'kai',
    difficulty: '普通',
    summary: '擁有戰國最強甲斐騎兵團。騎兵移速與衝鋒毀天滅地，擅長於開闊地形側翼包抄一舉擊潰敵軍士氣。',
    traits: [
      '所有騎兵部隊衝鋒加成 +25%、移動速度 +12%',
      '騎兵徵募費 -15%、騎兵基礎士氣 +10',
      '專屬兵種：【武田赤備騎兵】（附帶「風林火山突擊」技能）'
    ],
    bonuses: {
      cavalryCostMult: 0.85,
      cavalryChargeMult: 1.25,
      cavalrySpeedMult: 1.12,
      cavalryMorale: 10
    }
  },
  uesugi: {
    id: 'uesugi',
    name: '上杉家',
    fullName: '上杉謙信',
    title: '越後之龍・毘沙門天化身',
    playable: true,
    monChar: '毘',
    monType: 'bishamon',
    color: '#2563eb',
    secondary: '#f8fafc',
    bannerText: '#ffffff',
    capital: 'echigo',
    difficulty: '困難',
    summary: '篤信毘沙門天的軍神。麾下薙刀僧兵與弓僧兵戰力超群、士氣幾近不屈，並能以「戰吼」震懾敵膽。',
    traits: [
      '僧兵部隊（薙刀僧兵、弓僧兵）徵募費 -20%、士氣 +12',
      '僧兵近戰攻擊 +4、遠程精準與殺傷 +15%',
      '領地商業與貿易石高收入 +15%；開局擁有高階寺院'
    ],
    bonuses: {
      monkCostMult: 0.8,
      monkMorale: 12,
      monkAttack: 4,
      tradeIncomeMult: 1.15
    }
  },
  shimazu: {
    id: 'shimazu',
    name: '島津家',
    fullName: '島津義弘',
    title: '薩摩鬼島津・示現流劍豪',
    playable: true,
    monChar: '十',
    monType: 'shimazu',
    color: '#16a34a',
    secondary: '#141a16',
    bannerText: '#f0fdf4',
    capital: 'satsuma',
    difficulty: '容易',
    summary: '據守九州薩摩，地理位置穩固。麾下太刀武士與野太刀武士劍術冠絕天下，正面白刃戰無人能敵。',
    traits: [
      '太刀與野太刀武士徵募與維持費 -20%',
      '武士刀兵近戰攻擊 +4、護甲 +2、士氣 +6',
      '專屬兵種：【島津重裝太刀武士】；開局坐擁刀劍道場'
    ],
    bonuses: {
      katanaCostMult: 0.8,
      katanaAttack: 4,
      katanaArmor: 2,
      katanaMorale: 6
    }
  },
  ashikaga: {
    id: 'ashikaga',
    name: '足利幕府',
    fullName: '足利義輝',
    title: '室町幕府征夷大將軍',
    playable: false,
    monChar: '桐',
    monType: 'kiri',
    color: '#9333ea',
    secondary: '#faf5ff',
    bannerText: '#ffffff',
    capital: 'kyoto',
    bonuses: {}
  },
  imagawa: {
    id: 'imagawa',
    name: '今川家',
    fullName: '今川義元',
    title: '海道第一弓取',
    playable: false,
    monChar: '引',
    monType: 'circle',
    color: '#db2777',
    secondary: '#1f1218',
    bannerText: '#ffffff',
    capital: 'suruga',
    bonuses: {}
  },
  hojo: {
    id: 'hojo',
    name: '北條家',
    fullName: '北條氏康',
    title: '相模之獅',
    playable: false,
    monChar: '鱗',
    monType: 'triangle',
    color: '#0284c7',
    secondary: '#0f172a',
    bannerText: '#ffffff',
    capital: 'sagami',
    bonuses: {}
  },
  date: {
    id: 'date',
    name: '伊達家',
    fullName: '伊達晴宗',
    title: '奧州霸主',
    playable: false,
    monChar: '竹',
    monType: 'circle',
    color: '#4f46e5',
    secondary: '#0f172a',
    bannerText: '#ffffff',
    capital: 'mutsu',
    bonuses: {}
  },
  mori: {
    id: 'mori',
    name: '毛利家',
    fullName: '毛利元就',
    title: '西國智將・百萬一心',
    playable: false,
    monChar: '一',
    monType: 'circle',
    color: '#d97706',
    secondary: '#1c1917',
    bannerText: '#ffffff',
    capital: 'aki',
    bonuses: {}
  },
  chosokabe: {
    id: 'chosokabe',
    name: '長宗我部',
    fullName: '長宗我部國親',
    title: '四國土佐強弓',
    playable: false,
    monChar: '酢',
    monType: 'mokko',
    color: '#0d9488',
    secondary: '#132a28',
    bannerText: '#ffffff',
    capital: 'tosa',
    bonuses: {}
  },
  otomo: {
    id: 'otomo',
    name: '大友家',
    fullName: '大友宗麟',
    title: '豐後切支丹大名',
    playable: false,
    monChar: '杏',
    monType: 'mokko',
    color: '#ca8a04',
    secondary: '#272011',
    bannerText: '#ffffff',
    capital: 'bungo',
    bonuses: {}
  },
  ikko: {
    id: 'ikko',
    name: '一向一揆',
    fullName: '本願寺顯如',
    title: '加賀百姓王國',
    playable: false,
    monChar: '卍',
    monType: 'circle',
    color: '#78716c',
    secondary: '#1c1917',
    bannerText: '#ffffff',
    capital: 'kaga',
    bonuses: {}
  }
};

export const UNIT_TYPES = {
  general: {
    id: 'general',
    name: '大名・大將本陣',
    shortName: '大將本陣',
    category: 'cavalry',
    isGeneral: true,
    size: 24,
    cost: 0,
    upkeep: 100,
    recruitable: false,
    hpPerSoldier: 115,
    attack: 16,
    defense: 14,
    armor: 7,
    charge: 24,
    morale: 85,
    speed: 14.5,
    range: 0,
    ammo: 0,
    antiCav: 4,
    icon: '🏯',
    desc: '全軍指揮核心。周圍 28 公尺內友軍獲得「將領光環」士氣加成；若大將陣亡，全軍士氣將遭受重創！',
    ability: {
      id: 'inspire',
      name: '本陣鼓舞',
      cooldown: 45,
      duration: 16,
      desc: '吹響法螺貝激勵周圍友軍：士氣 +20、近戰攻擊 +4'
    }
  },
  yari_ashigaru: {
    id: 'yari_ashigaru',
    name: '槍足輕',
    shortName: '槍足輕',
    category: 'infantry_spear',
    isAshigaru: true,
    size: 60,
    cost: 350,
    upkeep: 75,
    recruitable: true,
    reqBuilding: null,
    hpPerSoldier: 65,
    attack: 6,
    defense: 10,
    armor: 2,
    charge: 6,
    morale: 48,
    speed: 7.4,
    range: 0,
    ammo: 0,
    antiCav: 20,
    icon: '🔱',
    desc: '戰國軍團基石。平時戰力普通，但開啟【槍衾】密集陣型後正面防禦極強，更是所有騎兵的惡夢。',
    ability: {
      id: 'yari_wall',
      name: '槍衾陣',
      toggle: true,
      desc: '切換密集長槍拒馬陣：正面近戰防禦 +12、反騎兵額外 +15，但無法奔跑且側面脆弱'
    }
  },
  oda_long_yari: {
    id: 'oda_long_yari',
    name: '織田長槍足輕',
    shortName: '長槍足輕',
    category: 'infantry_spear',
    isAshigaru: true,
    clanOnly: 'oda',
    size: 60,
    cost: 480,
    upkeep: 95,
    recruitable: true,
    reqBuilding: 'yari_dojo',
    hpPerSoldier: 72,
    attack: 8,
    defense: 14,
    armor: 3,
    charge: 7,
    morale: 56,
    speed: 7.1,
    range: 0,
    ammo: 0,
    antiCav: 26,
    icon: '⚡',
    desc: '織田信長引以為傲的三間半超長槍部隊！開啟【長槍衾】後連重裝武士都難以突破正面槍林。',
    ability: {
      id: 'yari_wall',
      name: '三間長槍衾',
      toggle: true,
      desc: '超長槍密集方陣：正面防禦 +15、反騎 +20，正面接觸時先手刺擊敵軍'
    }
  },
  bow_ashigaru: {
    id: 'bow_ashigaru',
    name: '弓足輕',
    shortName: '弓足輕',
    category: 'ranged_bow',
    isAshigaru: true,
    size: 48,
    cost: 400,
    upkeep: 85,
    recruitable: true,
    reqBuilding: null,
    hpPerSoldier: 56,
    attack: 4,
    defense: 5,
    armor: 1,
    charge: 3,
    morale: 46,
    speed: 7.8,
    range: 128,
    ammo: 22,
    missileDamage: 16,
    armorPiercing: 0.25,
    reloadSec: 3.4,
    antiCav: 0,
    icon: '🏹',
    desc: '高拋物線曲射弓兵，可部署於槍足輕後方越過友軍頭頂齊射。極度畏懼騎兵近身突襲。',
    ability: {
      id: 'fire_arrows',
      name: '火箭齊射',
      cooldown: 38,
      duration: 14,
      desc: '點燃箭矢進行齊射：遠程傷害提升 55%，並對命中敵軍造成「烈焰驚恐」士氣打擊'
    }
  },
  matchlock_ashigaru: {
    id: 'matchlock_ashigaru',
    name: '鐵砲足輕',
    shortName: '鐵砲足輕',
    category: 'ranged_gun',
    isAshigaru: true,
    size: 48,
    cost: 620,
    upkeep: 120,
    recruitable: true,
    reqBuilding: 'teppo_range',
    hpPerSoldier: 58,
    attack: 5,
    defense: 5,
    armor: 2,
    charge: 3,
    morale: 50,
    speed: 7.5,
    range: 102,
    ammo: 18,
    missileDamage: 34,
    armorPiercing: 0.85,
    reloadSec: 5.2,
    antiCav: 0,
    icon: '💥',
    desc: '裝備南蠻火繩銃的火器部隊。平射彈道需前方視野無遮擋，能直接貫穿重裝武士鎧甲並重創敵軍士氣！',
    ability: {
      id: 'ranked_fire',
      name: '三段擊速射',
      cooldown: 40,
      duration: 15,
      desc: '輪番跪射與裝填：裝填時間縮短 45%、精準度與士氣震懾大幅提高'
    }
  },
  katana_samurai: {
    id: 'katana_samurai',
    name: '太刀武士',
    shortName: '太刀武士',
    category: 'infantry_sword',
    isSamurai: true,
    size: 45,
    cost: 750,
    upkeep: 150,
    recruitable: true,
    reqBuilding: 'sword_dojo',
    hpPerSoldier: 88,
    attack: 15,
    defense: 10,
    armor: 7,
    charge: 13,
    morale: 72,
    speed: 7.5,
    range: 0,
    ammo: 0,
    antiCav: 0,
    icon: '⚔️',
    desc: '身披重甲的世襲武士階級。白刃近戰能力強悍，能迅速斬開敵方足輕與長槍防線。',
    ability: {
      id: 'stand_firm',
      name: '武士氣合',
      cooldown: 42,
      duration: 15,
      desc: '提振武士道精神：近戰攻擊 +5、護甲 +3、恢復疲勞'
    }
  },
  shimazu_katana: {
    id: 'shimazu_katana',
    name: '島津重裝太刀武士',
    shortName: '島津太刀',
    category: 'infantry_sword',
    isSamurai: true,
    clanOnly: 'shimazu',
    size: 45,
    cost: 820,
    upkeep: 155,
    recruitable: true,
    reqBuilding: 'sword_dojo',
    hpPerSoldier: 96,
    attack: 19,
    defense: 12,
    armor: 8,
    charge: 16,
    morale: 78,
    speed: 7.6,
    range: 0,
    ammo: 0,
    antiCav: 2,
    icon: '🗡️',
    desc: '薩摩示現流劍豪組成的精銳太刀隊，「初太刀定生死」，正面砍殺威力冠絕全日本！',
    ability: {
      id: 'banzai',
      name: '示現流突擊',
      cooldown: 42,
      duration: 14,
      desc: '爆發驚人劍氣：移速 +25%、衝鋒與近戰攻擊 +8，期間士氣絕不動搖'
    }
  },
  nodachi_samurai: {
    id: 'nodachi_samurai',
    name: '野太刀武士',
    shortName: '野太刀武士',
    category: 'infantry_sword',
    isSamurai: true,
    size: 45,
    cost: 780,
    upkeep: 155,
    recruitable: true,
    reqBuilding: 'sword_dojo',
    hpPerSoldier: 82,
    attack: 17,
    defense: 6,
    armor: 4,
    charge: 24,
    morale: 74,
    speed: 8.0,
    range: 0,
    ammo: 0,
    antiCav: 3,
    icon: '🩸',
    desc: '揮舞雙手大太刀的狂猛突擊武士。護甲較薄畏懼箭雨，但發動【萬歲衝鋒】撞入敵陣時破壞力驚人！',
    ability: {
      id: 'banzai',
      name: '萬歲衝鋒',
      cooldown: 45,
      duration: 14,
      desc: '無懼生死狂奔突進：移速 +30%、衝鋒加成翻倍、期間免疫士氣潰逃！'
    }
  },
  naginata_monks: {
    id: 'naginata_monks',
    name: '薙刀僧兵',
    shortName: '薙刀僧兵',
    category: 'infantry_monk',
    isMonk: true,
    size: 45,
    cost: 880,
    upkeep: 165,
    recruitable: true,
    reqBuilding: 'temple',
    hpPerSoldier: 86,
    attack: 16,
    defense: 14,
    armor: 4,
    charge: 14,
    morale: 84,
    speed: 7.9,
    range: 0,
    ammo: 0,
    antiCav: 11,
    icon: '📿',
    desc: '手持長柄薙刀的狂熱武裝僧侶。攻守兼備且不畏騎兵，能發出震天【戰吼】令周遭敵軍肝膽俱裂！',
    ability: {
      id: 'war_cry',
      name: '僧兵戰吼',
      cooldown: 45,
      duration: 14,
      desc: '震懾半徑 26 公尺內所有敵軍：令敵方士氣驟降 -18、近戰防禦與移速大幅下降'
    }
  },
  bow_monks: {
    id: 'bow_monks',
    name: '弓僧兵',
    shortName: '弓僧兵',
    category: 'ranged_bow',
    isMonk: true,
    size: 40,
    cost: 900,
    upkeep: 170,
    recruitable: true,
    reqBuilding: 'temple',
    hpPerSoldier: 74,
    attack: 9,
    defense: 9,
    armor: 3,
    charge: 6,
    morale: 80,
    speed: 8.1,
    range: 158,
    ammo: 26,
    missileDamage: 23,
    armorPiercing: 0.42,
    reloadSec: 2.7,
    antiCav: 0,
    icon: '🎯',
    desc: '戰國射程最遠、箭術最精準的神射僧兵。可在敵方弓足輕射程外單方面狙殺敵軍！',
    ability: {
      id: 'fire_arrows',
      name: '破魔火箭',
      cooldown: 36,
      duration: 14,
      desc: '超遠程火箭齊射：遠程殺傷提升 60%，並點燃敵陣重創士氣'
    }
  },
  yari_cavalry: {
    id: 'yari_cavalry',
    name: '槍騎兵',
    shortName: '槍騎兵',
    category: 'cavalry',
    isCavalry: true,
    size: 30,
    cost: 850,
    upkeep: 175,
    recruitable: true,
    reqBuilding: 'stables',
    hpPerSoldier: 95,
    attack: 12,
    defense: 9,
    armor: 5,
    charge: 28,
    morale: 70,
    speed: 14.2,
    range: 0,
    ammo: 0,
    antiCav: 12,
    icon: '🐎',
    desc: '高機動長槍騎兵。切忌正面硬撞槍衾陣，但繞至敵軍側翼或背後發動衝鋒可瞬間瓦解整條戰線！',
    ability: {
      id: 'wedge_charge',
      name: '楔形突擊',
      cooldown: 40,
      duration: 12,
      desc: '排成銳利楔形陣高速衝刺：衝鋒加成 +45%、移速 +20%'
    }
  },
  takeda_fire_cavalry: {
    id: 'takeda_fire_cavalry',
    name: '武田赤備騎兵',
    shortName: '赤備騎兵',
    category: 'cavalry',
    isCavalry: true,
    clanOnly: 'takeda',
    size: 30,
    cost: 960,
    upkeep: 190,
    recruitable: true,
    reqBuilding: 'stables',
    hpPerSoldier: 108,
    attack: 16,
    defense: 12,
    armor: 7,
    charge: 36,
    morale: 84,
    speed: 15.2,
    range: 0,
    ammo: 0,
    antiCav: 14,
    icon: '🔥',
    desc: '全身朱漆鎧甲的甲斐赤備精銳，「侵略如火」！戰國最強騎兵衝鋒，背衝足以瞬間擊潰任何部隊。',
    ability: {
      id: 'wedge_charge',
      name: '風林火山突擊',
      cooldown: 38,
      duration: 14,
      desc: '疾如風、侵略如火：移速 +25%、衝鋒力提升 60%，衝撞時附加震懾士氣效果'
    }
  }
};

export const BUILDINGS = {
  farm: {
    id: 'farm',
    name: '梯田農地',
    icon: '🌾',
    cost: 600,
    turns: 1,
    income: 320,
    food: 2,
    desc: '開墾肥沃水田：每季產出 +320 石高，並提供 +2 糧食盈餘促進全領地成長。'
  },
  market: {
    id: 'market',
    name: '城下町市集',
    icon: '🏮',
    cost: 750,
    turns: 1,
    income: 560,
    food: -1,
    desc: '繁榮商業米市：每季產出 +560 石高（消耗 1 糧食）。'
  },
  sword_dojo: {
    id: 'sword_dojo',
    name: '刀劍道場',
    icon: '⚔️',
    cost: 850,
    turns: 1,
    income: 0,
    food: 0,
    desc: '解鎖招募【太刀武士】、【野太刀武士】（島津家可招募【島津重裝太刀武士】）。'
  },
  yari_dojo: {
    id: 'yari_dojo',
    name: '槍術道場',
    icon: '🔱',
    cost: 700,
    turns: 1,
    income: 0,
    food: 0,
    desc: '強化長槍訓練（新募槍兵經驗提升；織田家解鎖【織田長槍足輕】）。'
  },
  teppo_range: {
    id: 'teppo_range',
    name: '鐵砲鍛冶場',
    icon: '💥',
    cost: 1050,
    turns: 2,
    income: 120,
    food: 0,
    desc: '引進南蠻火繩槍工藝：解鎖招募破甲利器【鐵砲足輕】。'
  },
  stables: {
    id: 'stables',
    name: '軍馬牧場',
    icon: '🐎',
    cost: 950,
    turns: 1,
    income: 80,
    food: 0,
    desc: '培育甲斐與奧州名馬：解鎖招募【槍騎兵】（武田家解鎖【武田赤備騎兵】）。'
  },
  temple: {
    id: 'temple',
    name: '寺院僧坊',
    icon: '⛩️',
    cost: 950,
    turns: 1,
    income: 100,
    food: 0,
    order: 4,
    desc: '安定民心（治安 +4），並解鎖招募強悍的【薙刀僧兵】與超遠程【弓僧兵】。'
  }
};

export const ARTS = [
  {
    id: 'bushido_way',
    branch: 'bushido',
    name: '武士道總論',
    turns: 2,
    icon: '🗡️',
    desc: '全軍近戰部隊士氣 +6、衝鋒加成 +10%'
  },
  {
    id: 'spear_mastery',
    branch: 'bushido',
    name: '槍術極意',
    turns: 3,
    icon: '🔱',
    req: 'bushido_way',
    desc: '所有足輕與長槍部隊近戰防禦 +3、徵募費用 -10%'
  },
  {
    id: 'gunpowder_mastery',
    branch: 'bushido',
    name: '火藥與射術',
    turns: 3,
    icon: '💥',
    req: 'bushido_way',
    desc: '所有弓兵與鐵砲部隊遠程傷害 +15%、彈藥攜帶量 +4'
  },
  {
    id: 'chi_zen',
    branch: 'chi',
    name: '禪宗之心',
    turns: 2,
    icon: '☯️',
    desc: '所有領地治安 +3，藝道研究與寺院收益提升，全領地稅收 +8%'
  },
  {
    id: 'equal_fields',
    branch: 'chi',
    name: '檢地與農政',
    turns: 3,
    icon: '🌾',
    req: 'chi_zen',
    desc: '全領地農業石高收入 +18%，並額外提供 +2 全國糧食盈餘'
  },
  {
    id: 'todofuken_trade',
    branch: 'chi',
    name: '樂市樂座',
    turns: 3,
    icon: '🏮',
    req: 'chi_zen',
    desc: '全領地市集與商業石高收入 +22%，部隊每季維持費 -10%'
  }
];

// 18 Historical Sengoku Provinces positioned across Kyushu, Shikoku, and Honshu (normalized 0..1000 x 0..640 canvas space)
export const INITIAL_PROVINCES = [
  {
    id: 'satsuma',
    name: '薩摩',
    region: '九州',
    x: 132,
    y: 545,
    owner: 'shimazu',
    baseWealth: 950,
    castleLevel: 2,
    specialty: '劍豪之鄉',
    buildings: ['farm', 'sword_dojo'],
    neighbors: ['hizen', 'bungo']
  },
  {
    id: 'hizen',
    name: '肥前',
    region: '九州',
    x: 112,
    y: 468,
    owner: 'otomo',
    baseWealth: 850,
    castleLevel: 1,
    specialty: '南蠻商港',
    buildings: ['market'],
    neighbors: ['satsuma', 'bungo']
  },
  {
    id: 'bungo',
    name: '豐後',
    region: '九州',
    x: 192,
    y: 472,
    owner: 'otomo',
    baseWealth: 900,
    castleLevel: 2,
    specialty: '南蠻鐵砲',
    buildings: ['farm', 'teppo_range'],
    neighbors: ['satsuma', 'hizen', 'aki', 'tosa']
  },
  {
    id: 'tosa',
    name: '土佐',
    region: '四國',
    x: 298,
    y: 492,
    owner: 'chosokabe',
    baseWealth: 820,
    castleLevel: 2,
    specialty: '良材強弓',
    buildings: ['farm'],
    neighbors: ['bungo', 'sanuki']
  },
  {
    id: 'sanuki',
    name: '讚岐',
    region: '四國',
    x: 346,
    y: 438,
    owner: 'chosokabe',
    baseWealth: 840,
    castleLevel: 1,
    specialty: '瀨戶海運',
    buildings: ['market'],
    neighbors: ['tosa', 'aki', 'bizen', 'settsu']
  },
  {
    id: 'aki',
    name: '安藝',
    region: '中國',
    x: 256,
    y: 404,
    owner: 'mori',
    baseWealth: 920,
    castleLevel: 2,
    specialty: '嚴島水軍',
    buildings: ['farm', 'yari_dojo'],
    neighbors: ['bungo', 'bizen', 'sanuki']
  },
  {
    id: 'bizen',
    name: '備前',
    region: '中國',
    x: 338,
    y: 382,
    owner: 'mori',
    baseWealth: 940,
    castleLevel: 1,
    specialty: '備前長船刀',
    buildings: ['sword_dojo'],
    neighbors: ['aki', 'sanuki', 'settsu', 'kyoto']
  },
  {
    id: 'settsu',
    name: '攝津・大坂',
    region: '畿內',
    x: 418,
    y: 412,
    owner: 'ikko',
    baseWealth: 1200,
    castleLevel: 2,
    specialty: '石山本願寺',
    buildings: ['market', 'temple'],
    neighbors: ['sanuki', 'bizen', 'kyoto', 'owari']
  },
  {
    id: 'kyoto',
    name: '山城・京都',
    region: '畿內',
    x: 446,
    y: 362,
    owner: 'ashikaga',
    isKyoto: true,
    baseWealth: 1650,
    castleLevel: 3,
    specialty: '將軍御所（天下中樞）',
    buildings: ['market', 'sword_dojo', 'temple'],
    neighbors: ['bizen', 'settsu', 'omi', 'kaga']
  },
  {
    id: 'omi',
    name: '近江',
    region: '畿內',
    x: 492,
    y: 368,
    owner: 'ikko',
    baseWealth: 1000,
    castleLevel: 1,
    specialty: '琵琶湖商路',
    buildings: ['farm', 'teppo_range'],
    neighbors: ['kyoto', 'kaga', 'owari']
  },
  {
    id: 'owari',
    name: '尾張',
    region: '東海',
    x: 536,
    y: 396,
    owner: 'oda',
    baseWealth: 1120,
    castleLevel: 2,
    specialty: '濃尾肥沃平原',
    buildings: ['farm', 'yari_dojo', 'teppo_range'],
    neighbors: ['settsu', 'omi', 'suruga', 'shinano']
  },
  {
    id: 'suruga',
    name: '駿河',
    region: '東海',
    x: 604,
    y: 408,
    owner: 'imagawa',
    baseWealth: 980,
    castleLevel: 2,
    specialty: '東海道關口',
    buildings: ['farm', 'market'],
    neighbors: ['owari', 'kai', 'sagami']
  },
  {
    id: 'kaga',
    name: '加賀',
    region: '北陸',
    x: 518,
    y: 298,
    owner: 'ikko',
    baseWealth: 960,
    castleLevel: 2,
    specialty: '靈場寺院',
    buildings: ['farm', 'temple'],
    neighbors: ['kyoto', 'omi', 'shinano', 'echigo']
  },
  {
    id: 'shinano',
    name: '信濃',
    region: '東山',
    x: 586,
    y: 326,
    owner: 'imagawa',
    baseWealth: 860,
    castleLevel: 1,
    specialty: '川中島要衝',
    buildings: ['farm'],
    neighbors: ['owari', 'kaga', 'echigo', 'kai', 'musashi']
  },
  {
    id: 'kai',
    name: '甲斐',
    region: '東山',
    x: 632,
    y: 364,
    owner: 'takeda',
    baseWealth: 960,
    castleLevel: 2,
    specialty: '甲斐名馬與金山',
    buildings: ['farm', 'stables'],
    neighbors: ['suruga', 'shinano', 'musashi', 'sagami']
  },
  {
    id: 'echigo',
    name: '越後',
    region: '北陸',
    x: 636,
    y: 248,
    owner: 'uesugi',
    baseWealth: 1020,
    castleLevel: 2,
    specialty: '春日山靈場・越後上布',
    buildings: ['market', 'temple'],
    neighbors: ['kaga', 'shinano', 'musashi', 'mutsu']
  },
  {
    id: 'sagami',
    name: '相模・小田原',
    region: '關東',
    x: 688,
    y: 398,
    owner: 'hojo',
    baseWealth: 1080,
    castleLevel: 2,
    specialty: '難攻不落堅城',
    buildings: ['farm', 'sword_dojo'],
    neighbors: ['suruga', 'kai', 'musashi']
  },
  {
    id: 'musashi',
    name: '武藏・江戶',
    region: '關東',
    x: 706,
    y: 342,
    owner: 'hojo',
    baseWealth: 1100,
    castleLevel: 1,
    specialty: '關東大平原',
    buildings: ['farm'],
    neighbors: ['shinano', 'kai', 'echigo', 'sagami', 'mutsu']
  },
  {
    id: 'mutsu',
    name: '陸奧',
    region: '東北',
    x: 766,
    y: 196,
    owner: 'date',
    baseWealth: 980,
    castleLevel: 2,
    specialty: '奧州良馬與砂鐵',
    buildings: ['stables', 'teppo_range'],
    neighbors: ['echigo', 'musashi']
  }
];

export const HISTORICAL_BATTLES = [
  {
    id: 'nagashino',
    name: '長篠・設樂原合戰',
    subtitle: '織田鐵砲長槍防線 對決 武田赤備騎兵突擊',
    season: 'summer',
    playerClan: 'oda',
    enemyClan: 'takeda',
    desc: '武田家引以為傲的赤備騎兵團正準備發動總攻！善用織田長槍足輕的【槍衾陣】護住兩翼，讓【鐵砲足輕】以三段擊粉碎敵軍衝鋒！',
    playerUnits: [
      'general',
      'oda_long_yari',
      'oda_long_yari',
      'yari_ashigaru',
      'matchlock_ashigaru',
      'matchlock_ashigaru',
      'bow_ashigaru',
      'katana_samurai'
    ],
    enemyUnits: [
      'general',
      'takeda_fire_cavalry',
      'takeda_fire_cavalry',
      'yari_cavalry',
      'katana_samurai',
      'yari_ashigaru',
      'yari_ashigaru',
      'bow_ashigaru'
    ]
  },
  {
    id: 'kawanakajima',
    name: '川中島・八幡原決戰',
    subtitle: '越後之龍・上杉謙信僧兵團 對決 甲斐之虎・武田信玄',
    season: 'autumn',
    playerClan: 'uesugi',
    enemyClan: 'takeda',
    desc: '秋霧散去，兩大軍神正面對決！以超遠程【弓僧兵】先發制人，再率領狂熱的【薙刀僧兵】發出戰吼斬穿武田本陣！',
    playerUnits: [
      'general',
      'naginata_monks',
      'naginata_monks',
      'yari_ashigaru',
      'yari_ashigaru',
      'bow_monks',
      'bow_monks',
      'yari_cavalry'
    ],
    enemyUnits: [
      'general',
      'takeda_fire_cavalry',
      'yari_cavalry',
      'katana_samurai',
      'katana_samurai',
      'yari_ashigaru',
      'yari_ashigaru',
      'bow_ashigaru'
    ]
  },
  {
    id: 'satsuma_charge',
    name: '薩摩鬼島津・中央突破',
    subtitle: '島津義弘示現流劍豪 對決 足利幕府精銳大軍',
    season: 'spring',
    playerClan: 'shimazu',
    enemyClan: 'ashikaga',
    desc: '面對人數佔優且配有火槍與僧兵的幕府軍，善用森林隱蔽接近敵陣，發動【示現流突擊】與【萬歲衝鋒】一舉斬首敵方大將！',
    playerUnits: [
      'general',
      'shimazu_katana',
      'shimazu_katana',
      'nodachi_samurai',
      'yari_ashigaru',
      'yari_ashigaru',
      'bow_ashigaru',
      'yari_cavalry'
    ],
    enemyUnits: [
      'general',
      'katana_samurai',
      'naginata_monks',
      'yari_ashigaru',
      'yari_ashigaru',
      'matchlock_ashigaru',
      'bow_ashigaru',
      'yari_cavalry'
    ]
  }
];

export function createUnitInstance(typeId, clanId, experience = 0) {
  const def = UNIT_TYPES[typeId];
  const clan = CLANS[clanId] || CLANS.oda;
  const b = clan.bonuses || {};

  let bonusMorale = experience * 3;
  let bonusAttack = experience;
  let bonusDefense = experience;
  let bonusArmor = 0;
  let chargeMult = 1;
  let speedMult = 1;

  if (def.isAshigaru) {
    bonusMorale += b.ashigaruMorale || 0;
    bonusDefense += b.ashigaruDefense || 0;
  }
  if (def.isCavalry || def.isGeneral) {
    bonusMorale += b.cavalryMorale || 0;
    chargeMult *= b.cavalryChargeMult || 1;
    speedMult *= b.cavalrySpeedMult || 1;
  }
  if (def.isMonk) {
    bonusMorale += b.monkMorale || 0;
    bonusAttack += b.monkAttack || 0;
  }
  if (def.category === 'infantry_sword') {
    bonusMorale += b.katanaMorale || 0;
    bonusAttack += b.katanaAttack || 0;
    bonusArmor += b.katanaArmor || 0;
  }

  return {
    uid: `${typeId}_${Math.random().toString(36).slice(2, 9)}`,
    typeId,
    clanId,
    soldiers: def.size,
    maxSoldiers: def.size,
    experience,
    stats: {
      attack: def.attack + bonusAttack,
      defense: def.defense + bonusDefense,
      armor: def.armor + bonusArmor,
      charge: Math.round(def.charge * chargeMult),
      morale: def.morale + bonusMorale,
      speed: +(def.speed * speedMult).toFixed(2)
    }
  };
}

export function getUnitRecruitCost(typeId, clanId, unlockedArts = new Set()) {
  const def = UNIT_TYPES[typeId];
  const b = (CLANS[clanId] && CLANS[clanId].bonuses) || {};
  let mult = 1;
  if (def.isAshigaru && b.ashigaruCostMult) mult *= b.ashigaruCostMult;
  if (def.isCavalry && b.cavalryCostMult) mult *= b.cavalryCostMult;
  if (def.isMonk && b.monkCostMult) mult *= b.monkCostMult;
  if (def.category === 'infantry_sword' && b.katanaCostMult) mult *= b.katanaCostMult;
  if (unlockedArts.has('spear_mastery') && (def.isAshigaru || def.category === 'infantry_spear')) {
    mult *= 0.9;
  }
  return Math.round(def.cost * mult);
}

export function getUnitUpkeep(typeId, clanId, unlockedArts = new Set()) {
  const def = UNIT_TYPES[typeId];
  const b = (CLANS[clanId] && CLANS[clanId].bonuses) || {};
  let mult = 1;
  if (def.isAshigaru && b.ashigaruCostMult) mult *= b.ashigaruCostMult;
  if (def.category === 'infantry_sword' && b.katanaCostMult) mult *= b.katanaCostMult;
  if (unlockedArts.has('todofuken_trade')) mult *= 0.9;
  return Math.round(def.upkeep * mult);
}
