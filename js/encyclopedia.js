// Total War: Shogun 2 Web Edition - Washi-scroll Encyclopedia (兵法百科全書)
import { CLANS, UNIT_TYPES, BUILDINGS, ARTS, SEASONS } from './data.js';
import { renderClanMonSVG } from './mon.js';

const VALID_TABS = ['controls', 'clans', 'units', 'campaign'];

const PROVINCE_NAMES = {
  owari: '尾張',
  kai: '甲斐',
  echigo: '越後',
  satsuma: '薩摩',
  kyoto: '山城・京都',
  suruga: '駿河',
  sagami: '相模・小田原',
  mutsu: '陸奧',
  aki: '安藝',
  tosa: '土佐',
  bungo: '豐後',
  kaga: '加賀'
};

const CLAN_CHRONICLES = {
  oda: {
    history: '尾張大名織田信長打破門第舊制，以常備「足輕」取代昂貴武士作為軍團骨幹，率先大量列裝南蠻火繩銃，並提出「天下布武」號令群雄。',
    tactics: '前期善用足輕維護費 -25% 迅速暴兵擴張；戰場上以【織田長槍足輕】開啟三間長槍衾組成鋼鐵陣線，後方配置【鐵砲足輕】三段擊齊射，正面即可擊潰武田騎兵與重甲武士。',
    roleLabel: '可選大名・尾張守護代'
  },
  takeda: {
    history: '甲斐名門武田信玄深諳《孫子兵法》，以「疾如風、徐如林、侵略如火、不動如山」為軍旗，坐擁日本戰國最令人生畏的甲斐赤備精銳騎兵團。',
    tactics: '開局便有軍馬牧場可培育騎兵。戰場上先以槍足輕正面牽制敵軍，同時將【武田赤備騎兵】與【槍騎兵】藏於側翼或樹林，待敵陣交鋒後發動【風林火山突擊】背衝，瞬間震潰全線！',
    roleLabel: '可選大名・甲斐之虎'
  },
  uesugi: {
    history: '越後軍神上杉謙信篤信毘沙門天，高舉「毘」字戰旗南征北討，素以「義」自持。春日山城寺社興盛，麾下武裝僧兵團忠誠狂熱、不懼生死。',
    tactics: '前期經濟偏重商業與寺院，須善用貿易 +15% 累積石高。野戰中先以射程全場最遠的【弓僧兵】逼迫敵軍主動進攻，再讓【薙刀僧兵】施放【僧兵戰吼】震懾敵膽並收割戰場。',
    roleLabel: '可選大名・越後之龍'
  },
  shimazu: {
    history: '九州南端薩摩豪門島津家四兄弟同心，精研一擊必殺的「示現流」劍術。據守群山環繞的九州後方，進可圖中原、退可守薩摩天險。',
    tactics: '地理上擁有最安穩的大後方，適合先統一九州再東進近畿。正面會戰以【島津重裝太刀武士】與【野太刀武士】為矛頭，配合【示現流突擊】與【萬歲衝鋒】直接劈開任何步兵防線！',
    roleLabel: '可選大名・薩摩雄藩'
  },
  ashikaga: {
    history: '室町幕府第十三代將軍足利義輝素有「劍豪將軍」之稱，雖權威日漸式微，仍據守天下中樞「山城・京都」，手握大義名分與精銳幕府禁衛軍。',
    tactics: '非玩家可選勢力，乃全戰役的最終考驗。當您威名遠播觸發「幕府包圍網」後，必須備妥至少兩支滿編精銳大軍攻克堅城京都，斬獲征夷大將軍印璽！',
    roleLabel: '幕府霸權・最終目標'
  }
};

const UNIT_FILTERS = [
  { id: 'all', label: '全部兵種' },
  { id: 'spear', label: '長槍與僧兵' },
  { id: 'sword', label: '太刀武士' },
  { id: 'ranged', label: '弓矢與鐵砲' },
  { id: 'cavalry', label: '騎兵與本陣' }
];

let initialized = false;
let activeTab = 'controls';
let activeUnitFilter = 'all';

function injectEncyclopediaStyles() {
  if (document.getElementById('encyclopedia-styles')) return;
  const style = document.createElement('style');
  style.id = 'encyclopedia-styles';
  style.textContent = `
    #encyclopedia-modal {
      position: fixed;
      inset: 0;
      z-index: 9500;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: radial-gradient(circle at center, rgba(16, 12, 8, 0.78), rgba(8, 6, 4, 0.92));
      backdrop-filter: blur(4px);
    }
    #encyclopedia-modal.hidden {
      display: none !important;
    }
    .ency-scroll-shell {
      position: relative;
      width: min(1080px, 96vw);
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      background:
        linear-gradient(180deg, rgba(255, 249, 235, 0.96) 0%, rgba(240, 224, 190, 0.98) 100%);
      color: #241911;
      border: 3px solid #5c3d1e;
      border-radius: 6px;
      box-shadow:
        0 24px 64px rgba(0, 0, 0, 0.75),
        inset 0 0 0 2px #c89d47,
        inset 0 0 42px rgba(139, 94, 43, 0.18);
      overflow: hidden;
      font-family: "Noto Serif TC", "PingFang TC", "Microsoft JhengHei", Georgia, serif;
    }
    .ency-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 14px 22px;
      background: linear-gradient(180deg, #2b1d12 0%, #1c130c 100%);
      color: #f6e7c6;
      border-bottom: 3px solid #c89d47;
    }
    .ency-title-wrap {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .ency-hanko {
      width: 42px;
      height: 42px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      background: #9e1b1b;
      color: #fef3c7;
      border: 2px solid #f59e0b;
      border-radius: 4px;
      font-weight: 800;
      font-size: 16px;
      line-height: 1.05;
      letter-spacing: 1px;
      box-shadow: inset 0 0 8px rgba(0, 0, 0, 0.45);
    }
    .ency-title-wrap h2 {
      margin: 0;
      font-size: 22px;
      letter-spacing: 3px;
      color: #f5d78e;
    }
    .ency-subtitle {
      margin: 2px 0 0;
      font-size: 12px;
      color: #cbb893;
      letter-spacing: 1px;
    }
    .ency-close-btn {
      appearance: none;
      background: rgba(180, 42, 42, 0.22);
      color: #fde68a;
      border: 1.5px solid #c89d47;
      border-radius: 4px;
      padding: 6px 14px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.18s ease, transform 0.12s ease;
    }
    .ency-close-btn:hover {
      background: #991b1b;
      color: #ffffff;
    }
    .ency-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 10px 22px 0;
      background: #e5d2ab;
      border-bottom: 2px solid #8c6230;
    }
    .ency-tab-btn {
      appearance: none;
      border: 1.5px solid #8c6230;
      border-bottom: none;
      border-radius: 6px 6px 0 0;
      padding: 9px 18px;
      background: #d6be8f;
      color: #3e2918;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 1px;
      cursor: pointer;
      transition: background 0.18s ease, color 0.18s ease;
    }
    .ency-tab-btn:hover {
      background: #ebd8b3;
    }
    .ency-tab-btn.active {
      background: #faf1dc;
      color: #7f1d1d;
      border-color: #7f1d1d;
      box-shadow: inset 0 3px 0 #b91c1c;
    }
    .ency-body {
      flex: 1;
      overflow-y: auto;
      padding: 20px 24px 28px;
      line-height: 1.65;
    }
    .ency-body::-webkit-scrollbar {
      width: 9px;
    }
    .ency-body::-webkit-scrollbar-thumb {
      background: #9a7441;
      border-radius: 4px;
    }
    .ency-section-title {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0 0 12px;
      padding-bottom: 6px;
      border-bottom: 2px solid rgba(120, 79, 34, 0.35);
      font-size: 18px;
      color: #5c1914;
      letter-spacing: 1.5px;
    }
    .ency-lead {
      margin: 0 0 16px;
      padding: 12px 15px;
      background: rgba(180, 134, 65, 0.13);
      border-left: 4px solid #991b1b;
      border-radius: 0 4px 4px 0;
      font-size: 14px;
      color: #322214;
    }
    .ency-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .ency-grid-3 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    .ency-card {
      background: rgba(255, 252, 244, 0.78);
      border: 1.5px solid #b89456;
      border-radius: 5px;
      padding: 14px 16px;
      box-shadow: 0 2px 8px rgba(68, 45, 20, 0.08);
    }
    .ency-card h4 {
      margin: 0 0 8px;
      font-size: 15.5px;
      color: #7c2d12;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ency-card p, .ency-card li {
      margin: 0;
      font-size: 13.5px;
      color: #2f2217;
    }
    .ency-list {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 6px;
    }
    .ency-kbd {
      display: inline-block;
      padding: 1px 7px;
      margin: 0 2px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      font-weight: 700;
      color: #fef3c7;
      background: #2b1d12;
      border: 1px solid #b48a3e;
      border-radius: 3px;
    }
    .ency-highlight-box {
      padding: 13px 16px;
      margin-bottom: 18px;
      background: linear-gradient(135deg, rgba(153, 27, 27, 0.1), rgba(202, 138, 4, 0.12));
      border: 1.5px solid #991b1b;
      border-radius: 5px;
    }
    .ency-highlight-box strong {
      color: #7f1d1d;
    }
    /* Clan Cards */
    .ency-clan-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: rgba(255, 251, 240, 0.85);
      border: 1.5px solid #a88244;
      border-radius: 6px;
      padding: 15px;
      box-shadow: 0 3px 10px rgba(60, 38, 16, 0.1);
    }
    .ency-clan-head {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 10px;
      border-bottom: 1px dashed rgba(120, 82, 38, 0.35);
    }
    .ency-clan-meta h4 {
      margin: 0;
      font-size: 17px;
      color: #1c1917;
    }
    .ency-clan-sub {
      font-size: 12.5px;
      color: #6b4423;
      margin-top: 2px;
    }
    .ency-badge {
      display: inline-block;
      padding: 2px 8px;
      font-size: 11.5px;
      font-weight: 700;
      border-radius: 999px;
      background: #2b1d12;
      color: #f5d78e;
      margin-top: 4px;
    }
    .ency-badge.crimson {
      background: #991b1b;
      color: #fef2f2;
    }
    .ency-clan-block {
      font-size: 13px;
      color: #2b2016;
    }
    .ency-clan-block strong {
      color: #7f1d1d;
    }
    .ency-minor-clans {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
      gap: 10px;
    }
    .ency-minor-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      background: rgba(255, 250, 238, 0.72);
      border: 1px solid #c2a062;
      border-radius: 5px;
      font-size: 12.5px;
    }
    /* Units & Stat Bars */
    .ency-filter-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .ency-filter-btn {
      appearance: none;
      padding: 5px 12px;
      border: 1.5px solid #9a7441;
      border-radius: 999px;
      background: #efe0bf;
      color: #3a2717;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .ency-filter-btn.active {
      background: #7f1d1d;
      border-color: #7f1d1d;
      color: #fef3c7;
    }
    .ency-unit-card {
      background: rgba(255, 252, 244, 0.85);
      border: 1.5px solid #b58d4d;
      border-radius: 6px;
      padding: 13px 15px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .ency-unit-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }
    .ency-unit-name {
      font-size: 15.5px;
      font-weight: 800;
      color: #1c1917;
    }
    .ency-unit-cost {
      font-size: 12px;
      color: #6b4423;
      text-align: right;
      white-space: nowrap;
    }
    .ency-stats-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px 12px;
      padding: 8px 10px;
      background: rgba(226, 206, 166, 0.35);
      border-radius: 4px;
    }
    .ency-stat-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }
    .ency-stat-label {
      width: 32px;
      font-weight: 700;
      color: #4a311c;
    }
    .ency-stat-track {
      flex: 1;
      height: 7px;
      background: rgba(74, 49, 28, 0.18);
      border-radius: 999px;
      overflow: hidden;
    }
    .ency-stat-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #991b1b, #d97706);
    }
    .ency-stat-val {
      width: 32px;
      text-align: right;
      font-weight: 700;
      color: #291c12;
      font-variant-numeric: tabular-nums;
    }
    .ency-ability-box {
      padding: 7px 10px;
      background: rgba(180, 134, 65, 0.15);
      border-left: 3px solid #b45309;
      border-radius: 0 4px 4px 0;
      font-size: 12.5px;
    }
    .ency-ability-box strong {
      color: #92400e;
    }
    .ency-season-dot {
      display: inline-block;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      border: 1px solid #3f2a17;
    }
    @media (max-width: 640px) {
      .ency-body { padding: 14px; }
      .ency-tab-btn { padding: 7px 11px; font-size: 12.5px; }
      .ency-stats-grid { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

function renderControlsTab() {
  return `
    <p class="ency-lead">
      戰場勝負往往取決於「陣形朝向」、「地形高低」與「士氣打擊」。善用暫停鍵微調部隊部署，方能以少勝多、粉碎強敵。
    </p>

    <h3 class="ency-section-title">🎯 3D 合戰操作總覽</h3>
    <div class="ency-highlight-box">
      <strong>核心秘技 — 右鍵按住拖曳拉陣（Formation Drag）：</strong>
      選取一支或多支部隊後，於戰場地面<strong>按住滑鼠右鍵並向側面拖曳</strong>，即可即時預覽並調整方陣的<strong>寬度排數</strong>與<strong>迎敵朝向</strong>！鬆開右鍵後部隊將整齊列陣進駐指定方位（槍兵迎敵務必先拉好正面朝向）。
    </div>

    <div class="ency-grid-2">
      <div class="ency-card">
        <h4>🖱️ 部隊選取與指揮</h4>
        <ul class="ency-list">
          <li><strong>左鍵點擊 / 左鍵拖曳框選：</strong>點選單一部隊，或在地面拉出矩形選框同時指揮多支軍勢。</li>
          <li><strong>右鍵點擊地面：</strong>命令選取部隊移動至目標地點並保持原朝向。</li>
          <li><strong>右鍵按住拖曳：</strong>精準拉出陣線寬度、縱深排數與正面朝向。</li>
          <li><strong>右鍵點擊敵軍：</strong>近戰部隊發起突擊；弓兵與鐵砲部隊自動進入射程開火。</li>
        </ul>
      </div>
      <div class="ency-card">
        <h4>🎥 戰場鏡頭與時間控制</h4>
        <ul class="ency-list">
          <li><span class="ency-kbd">W</span><span class="ency-kbd">A</span><span class="ency-kbd">S</span><span class="ency-kbd">D</span>：前後左右平移戰場鏡頭。</li>
          <li><span class="ency-kbd">Q</span> / <span class="ency-kbd">E</span>：左右旋轉戰術視角，觀察高地與樹林遮蔽。</li>
          <li><strong>滑鼠滾輪：</strong>自由拉近欣賞武士鎧甲白刃交鋒，或拉遠俯瞰全局態勢。</li>
          <li><span class="ency-kbd">Space</span> <strong>空白鍵暫停：</strong>隨時凍結戰局思考戰術、調整方陣朝向與施放部隊武技。</li>
        </ul>
      </div>
    </div>

    <h3 class="ency-section-title">⛰️ 戰國合戰六大戰術鐵則</h3>
    <div class="ency-grid-3">
      <div class="ency-card">
        <h4>⛰️ 高地優勢</h4>
        <p>佔據山丘高坡居高臨下作戰，不僅能提高弓箭與鐵砲射界、增強我軍衝鋒慣性與近戰優勢，還能持續壓制仰攻敵軍的士氣。</p>
      </div>
      <div class="ency-card">
        <h4>🌲 森林潛伏隱蔽</h4>
        <p>步兵進入森林後可獲得隱蔽效果並大幅減免敵方遠程箭矢傷害，極適合埋伏奇兵；惟<strong>騎兵</strong>入林將大幅減速並削弱衝鋒威力。</p>
      </div>
      <div class="ency-card">
        <h4>🌊 渡河減速懲罰</h4>
        <p>部隊涉水渡過河川淺灘時移動速度與作戰陣型會受到明顯懲罰。切忌在河道中央與敵軍交鋒，應於河岸高地設伏迎擊半渡之敵。</p>
      </div>
      <div class="ency-card">
        <h4>🐎 側翼與背衝士氣打擊</h4>
        <p>部隊正面雖能苦撐，一旦側面或後方遭到夾擊或騎兵衝鋒，將承受劇烈的<strong>士氣暴跌懲罰</strong>。以足輕正面吸怪、騎兵繞背突擊乃致勝王道。</p>
      </div>
      <div class="ency-card">
        <h4>💨 疲勞度管理</h4>
        <p>長途奔襲與持續白刃肉搏會累積疲勞，使移動速度、近戰攻防與士氣下降。非必要接戰前勿長時間狂奔，保留體力於決戰時刻。</p>
      </div>
      <div class="ency-card">
        <h4>🏳️ 白旗潰逃與追擊</h4>
        <p>士氣崩潰的部隊會升起白旗四散逃竄（若大將陣亡將重創全軍士氣）。此時應立即派遣高機動騎兵追擊潰兵，防止敵軍重整旗鼓並擴大戰果！</p>
      </div>
    </div>
  `;
}

function renderClansTab() {
  const featuredIds = ['oda', 'takeda', 'uesugi', 'shimazu', 'ashikaga'];
  const featuredCards = featuredIds.map(id => {
    const clan = CLANS[id];
    const info = CLAN_CHRONICLES[id];
    const capitalName = PROVINCE_NAMES[clan.capital] || clan.capital;
    const isShogunate = id === 'ashikaga';
    const traitsHTML = clan.traits && clan.traits.length
      ? `<ul class="ency-list">${clan.traits.map(t => `<li>${t}</li>`).join('')}</ul>`
      : `<ul class="ency-list">
          <li>鎮守天下中樞「山城・京都」，坐擁三級堅城與雄厚石高稅收</li>
          <li>麾下配備精銳武士與僧兵衛隊，乃統一天下必經之最終決戰</li>
        </ul>`;

    return `
      <article class="ency-clan-card">
        <div class="ency-clan-head">
          ${renderClanMonSVG(clan.id, 58)}
          <div class="ency-clan-meta">
            <h4>${clan.name} — ${clan.fullName}</h4>
            <div class="ency-clan-sub">${clan.title} ｜ 本據地：${capitalName}</div>
            <span class="ency-badge ${isShogunate ? 'crimson' : ''}">
              ${info.roleLabel}${clan.difficulty ? `・難度：${clan.difficulty}` : ''}
            </span>
          </div>
        </div>
        <div class="ency-clan-block"><strong>【戰國史略】</strong>${info.history}</div>
        <div class="ency-clan-block"><strong>【家門特性】</strong>${traitsHTML}</div>
        <div class="ency-clan-block"><strong>【用兵策論】</strong>${info.tactics}</div>
      </article>
    `;
  }).join('');

  const minorClans = Object.values(CLANS).filter(c => !featuredIds.includes(c.id));
  const minorHTML = minorClans.map(c => `
    <div class="ency-minor-chip">
      ${renderClanMonSVG(c.id, 36)}
      <div>
        <div style="font-weight:800;color:#1c1917;">${c.name}</div>
        <div style="font-size:11.5px;color:#5c4028;">${c.fullName}・${PROVINCE_NAMES[c.capital] || c.capital}</div>
      </div>
    </div>
  `).join('');

  return `
    <p class="ency-lead">
      應仁之亂後群雄並起，各大名皆以獨特的「家紋（Kamon）」作為旗印號令三軍。知己知彼，方能於外交與會戰中掌握先機。
    </p>
    <h3 class="ency-section-title">🏯 四大名門與室町幕府</h3>
    <div class="ency-grid-2">${featuredCards}</div>

    <h3 class="ency-section-title">🚩 戰國群雄家紋一覽</h3>
    <div class="ency-minor-clans">${minorHTML}</div>
  `;
}

function matchesUnitFilter(unit, filterId) {
  if (filterId === 'all') return true;
  if (filterId === 'spear') return unit.category === 'infantry_spear' || unit.category === 'infantry_monk';
  if (filterId === 'sword') return unit.category === 'infantry_sword';
  if (filterId === 'ranged') return unit.category === 'ranged_bow' || unit.category === 'ranged_gun';
  if (filterId === 'cavalry') return unit.category === 'cavalry';
  return true;
}

function statRowHTML(label, value, maxValue, displayText = null) {
  const pct = Math.max(0, Math.min(100, Math.round((value / maxValue) * 100)));
  return `
    <div class="ency-stat-row">
      <span class="ency-stat-label">${label}</span>
      <div class="ency-stat-track"><div class="ency-stat-fill" style="width:${pct}%"></div></div>
      <span class="ency-stat-val">${displayText ?? value}</span>
    </div>
  `;
}

function renderUnitsTab() {
  const units = Object.values(UNIT_TYPES).filter(u => matchesUnitFilter(u, activeUnitFilter));

  const filterButtons = UNIT_FILTERS.map(f => `
    <button type="button" class="ency-filter-btn ${activeUnitFilter === f.id ? 'active' : ''}" data-unit-filter="${f.id}">
      ${f.label}
    </button>
  `).join('');

  const unitCards = units.map(u => {
    const reqName = u.reqBuilding && BUILDINGS[u.reqBuilding] ? BUILDINGS[u.reqBuilding].name : '無需特殊建築';
    const clanBadge = u.clanOnly && CLANS[u.clanOnly]
      ? `<span class="ency-badge crimson">${CLANS[u.clanOnly].name}專屬</span>`
      : (u.isGeneral ? '<span class="ency-badge">全軍統帥</span>' : '');
    const costLine = u.recruitable
      ? `編制 ${u.size} 人 ｜ 徵募 ${u.cost} 石 ｜ 維持 ${u.upkeep}/季`
      : `本陣護衛 ${u.size} 騎 ｜ 維持 ${u.upkeep}/季`;

    return `
      <article class="ency-unit-card">
        <div class="ency-unit-top">
          <div>
            <div class="ency-unit-name">${u.icon} ${u.name} ${clanBadge}</div>
            <div style="font-size:12px;color:#6b4423;">前置：${reqName}</div>
          </div>
          <div class="ency-unit-cost">${costLine}</div>
        </div>
        <div class="ency-stats-grid">
          ${statRowHTML('攻擊', u.attack, 22)}
          ${statRowHTML('防禦', u.defense, 18)}
          ${statRowHTML('護甲', u.armor, 10)}
          ${statRowHTML('衝鋒', u.charge, 38)}
          ${statRowHTML('士氣', u.morale, 90)}
          ${statRowHTML('射程', u.range, 165, u.range > 0 ? `${u.range}m` : '近戰')}
        </div>
        <p style="margin:0;font-size:13px;color:#2c2015;">${u.desc}</p>
        ${u.ability ? `
          <div class="ency-ability-box">
            <strong>【${u.ability.name}】</strong>${u.ability.desc}
          </div>
        ` : ''}
      </article>
    `;
  }).join('');

  return `
    <p class="ency-lead">
      戰國軍陣如五指相剋，沒有無敵的單一兵種。唯有結合長槍堅陣、弓銃火力、武士白刃與騎兵奇襲，方能組成不敗之師。
    </p>

    <h3 class="ency-section-title">⚖️ 兵種相剋鐵則</h3>
    <div class="ency-grid-3">
      <div class="ency-card">
        <h4>🔱 槍衾剋騎兵</h4>
        <p><strong>槍足輕、織田長槍足輕</strong>開啟槍衾陣後反騎極高，正面迎擊可令高速衝鋒的騎兵瞬間慘遭刺穿。</p>
      </div>
      <div class="ency-card">
        <h4>⚔️ 太刀破槍陣</h4>
        <p><strong>太刀武士、島津太刀、野太刀</strong>憑藉高白刃攻防與精良重甲，能在正面近戰中穩步斬潰足輕長槍防線。</p>
      </div>
      <div class="ency-card">
        <h4>🐎 騎兵踏弓銃</h4>
        <p><strong>槍騎兵、武田赤備騎兵</strong>機動性冠絕全場，切忌正面撞槍，應高速繞至敵後踏平脆弱的弓兵與鐵砲陣地。</p>
      </div>
      <div class="ency-card">
        <h4>💥 鐵砲貫重甲</h4>
        <p><strong>鐵砲足輕</strong>雖需開闊平射視野，但其火繩銃擁有高達 85% 破甲能力，是重裝武士與將領本陣的剋星。</p>
      </div>
      <div class="ency-card">
        <h4>🏹 弓兵曲射支援</h4>
        <p><strong>弓足輕、弓僧兵</strong>可越過前排友軍頭頂進行高拋物線齊射，專門壓制無甲弓銃與低護甲突擊單位。</p>
      </div>
      <div class="ency-card">
        <h4>✨ 六大戰場武技奧義</h4>
        <p>善用 <strong>槍衾陣</strong>（反騎防禦）、<strong>三段擊速射</strong>（火槍連發）、<strong>火箭齊射</strong>（焚燒士氣）、<strong>萬歲衝鋒</strong>（狂暴突擊）、<strong>僧兵戰吼</strong>（範圍恐嚇）與 <strong>風林火山突擊</strong>（赤備毀滅衝鋒）主宰戰局！</p>
      </div>
    </div>

    <h3 class="ency-section-title">📋 全軍兵種詳解 (${units.length})</h3>
    <div class="ency-filter-bar">${filterButtons}</div>
    <div class="ency-grid-2">${unitCards}</div>
  `;
}

function renderCampaignTab() {
  const seasonsHTML = SEASONS.map(s => `
    <div class="ency-card">
      <h4><span class="ency-season-dot" style="background:${s.color};"></span> ${s.name}季（${s.en}）</h4>
      <p>${s.desc}</p>
    </div>
  `).join('');

  const buildingsHTML = Object.values(BUILDINGS).map(b => `
    <div class="ency-card">
      <h4>${b.icon} ${b.name}</h4>
      <div style="font-size:12px;color:#6b4423;margin-bottom:6px;">
        造價 ${b.cost} 石 ｜ 工期 ${b.turns} 季${b.income ? ` ｜ 稅收 +${b.income}` : ''}${b.food ? ` ｜ 糧食 ${b.food > 0 ? `+${b.food}` : b.food}` : ''}
      </div>
      <p>${b.desc}</p>
    </div>
  `).join('');

  const artsHTML = ARTS.map(a => `
    <div class="ency-card">
      <h4>${a.icon} ${a.name} <span class="ency-badge ${a.branch === 'bushido' ? 'crimson' : ''}">${a.branch === 'bushido' ? '武士道' : '氣之道'}</span></h4>
      <div style="font-size:12px;color:#6b4423;margin-bottom:6px;">
        研究 ${a.turns} 季${a.req ? ` ｜ 需前置藝道` : ' ｜ 基礎藝道'}
      </div>
      <p>${a.desc}</p>
    </div>
  `).join('');

  return `
    <p class="ency-lead">
      「先為不可勝，以待敵之可勝。」內政石高、糧食平衡與外交時機，決定您能否撐過幕府包圍網並奪取京都！
    </p>

    <h3 class="ency-section-title">🌸 四季更迭與嚴冬損耗</h3>
    <div class="ency-grid-2">${seasonsHTML}</div>

    <h3 class="ency-section-title">🌾 石高經濟、糧食盈餘與城池道場</h3>
    <div class="ency-grid-2">
      <div class="ency-card">
        <h4>💰 石高稅收與軍費維持</h4>
        <p>所有徵兵與城池擴建皆需消耗<strong>石高（Koku）</strong>，每季部隊亦會扣除維持費。建議先以<strong>梯田農地</strong>與<strong>城下町市集</strong>鞏固稅收，秋季更可享年貢 +15% 豐收加成。</p>
      </div>
      <div class="ency-card">
        <h4>🍚 糧食盈餘與築城等級</h4>
        <p>擴建<strong>城池等級</strong>（解鎖更多建築欄與強大守軍）及興建<strong>城下町市集</strong>皆會消耗糧食；務必維持全國<strong>糧食盈餘為正值</strong>，方能維持治安與促進領地長期成長。</p>
      </div>
    </div>
    <div class="ency-grid-3">${buildingsHTML}</div>

    <h3 class="ency-section-title">📜 藝道研習：武士道與氣之道</h3>
    <div class="ency-grid-3">${artsHTML}</div>

    <h3 class="ency-section-title">🔥 幕府包圍網與征夷大將軍就任</h3>
    <div class="ency-highlight-box">
      <p style="margin:0 0 8px;">
        <strong>一、幕府包圍網：</strong>當您擴張領地、威名震動天下時，室町幕府將對您下達討伐令！屆時各地尚存大名將放下成見聯手對抗您。觸發包圍網前務必儲備充裕石高、整編主力軍團並穩固後方防線。
      </p>
      <p style="margin:0;">
        <strong>二、奪取山城・京都就任征夷大將軍：</strong>進軍近畿攻克足利幕府鎮守的天下中樞<strong>山城・京都</strong>，並達成統一領地目標，即可受封<strong>征夷大將軍</strong>，結束戰國亂世、完成天下布武！
      </p>
    </div>
  `;
}

function renderActiveTabContent(modal) {
  const body = modal.querySelector('#ency-body');
  if (!body) return;

  modal.querySelectorAll('[data-ency-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.encyTab === activeTab);
  });

  if (activeTab === 'controls') {
    body.innerHTML = renderControlsTab();
  } else if (activeTab === 'clans') {
    body.innerHTML = renderClansTab();
  } else if (activeTab === 'units') {
    body.innerHTML = renderUnitsTab();
  } else if (activeTab === 'campaign') {
    body.innerHTML = renderCampaignTab();
  }
  body.scrollTop = 0;
}

function buildModalDOM(modal) {
  modal.innerHTML = `
    <div class="ency-scroll-shell" role="dialog" aria-modal="true" aria-labelledby="ency-modal-title">
      <header class="ency-header">
        <div class="ency-title-wrap">
          <div class="ency-hanko" aria-hidden="true">兵法<br/>全書</div>
          <div>
            <h2 id="ency-modal-title">兵法百科全書</h2>
            <p class="ency-subtitle">全軍破敵：幕府將軍貳 — 戰國合戰・兵種・大戰略秘典</p>
          </div>
        </div>
        <button type="button" id="ency-close-btn" class="ency-close-btn" aria-label="關閉兵法百科全書">✕ 關閉卷軸</button>
      </header>
      <nav class="ency-tabs" role="tablist" aria-label="百科章節">
        <button type="button" class="ency-tab-btn active" role="tab" data-ency-tab="controls">⚔️ 全軍破敵戰術指南</button>
        <button type="button" class="ency-tab-btn" role="tab" data-ency-tab="clans">🏯 戰國大名家傳</button>
        <button type="button" class="ency-tab-btn" role="tab" data-ency-tab="units">🛡️ 兵種圖鑑與相剋</button>
        <button type="button" class="ency-tab-btn" role="tab" data-ency-tab="campaign">🗾 天下布武大戰略</button>
      </nav>
      <main id="ency-body" class="ency-body"></main>
    </div>
  `;
}

/**
 * Initialize the Washi-scroll Encyclopedia modal and event listeners.
 * Idempotent: safe to call multiple times.
 */
export function initEncyclopedia() {
  const modal = document.getElementById('encyclopedia-modal');
  if (!modal) return;

  injectEncyclopediaStyles();

  if (!modal.querySelector('.ency-scroll-shell')) {
    buildModalDOM(modal);
  }

  if (!initialized) {
    initialized = true;

    modal.addEventListener('click', event => {
      if (event.target === modal) {
        closeEncyclopedia();
        return;
      }

      const closeBtn = event.target.closest('#ency-close-btn');
      if (closeBtn) {
        closeEncyclopedia();
        return;
      }

      const tabBtn = event.target.closest('[data-ency-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.dataset.encyTab;
        if (VALID_TABS.includes(nextTab) && nextTab !== activeTab) {
          activeTab = nextTab;
          renderActiveTabContent(modal);
        }
        return;
      }

      const filterBtn = event.target.closest('[data-unit-filter]');
      if (filterBtn) {
        activeUnitFilter = filterBtn.dataset.unitFilter || 'all';
        renderActiveTabContent(modal);
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeEncyclopedia();
      }
    });
  }

  renderActiveTabContent(modal);
}

/**
 * Open the Encyclopedia modal on a specific tab.
 * @param {'controls'|'clans'|'units'|'campaign'} [initialTab='controls']
 */
export function openEncyclopedia(initialTab = 'controls') {
  const modal = document.getElementById('encyclopedia-modal');
  if (!modal) return;

  activeTab = VALID_TABS.includes(initialTab) ? initialTab : 'controls';

  if (!initialized || !modal.querySelector('.ency-scroll-shell')) {
    initEncyclopedia();
  } else {
    renderActiveTabContent(modal);
  }

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

/**
 * Close the Encyclopedia modal.
 */
export function closeEncyclopedia() {
  const modal = document.getElementById('encyclopedia-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
}
