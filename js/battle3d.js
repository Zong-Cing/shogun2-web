// Total War: Shogun 2 Web Edition — Three.js 3D Real-Time Tactical Battle Engine
// Supports 600-1,200+ instanced 3D soldiers with Sashimono back-banners, Right-Click+Drag formation stretching,
// Yari Wall pikes, parabolic Fire Arrows, Matchlock volleys + gunpowder smoke, Cavalry flanking, Forests, Hills, Rivers & Morale Routing!

import * as THREE from 'three';
import { CLANS, UNIT_TYPES } from './data.js';
import { drawClanMonCanvas } from './mon.js';
import { audio } from './audio.js';

const MAP_HALF = 165; // 330m x 330m battlefield
const PLAYER_DEPLOY_Z_MIN = 38;
const PLAYER_DEPLOY_Z_MAX = 142;
const PLAYER_DEPLOY_X_MAX = 135;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a, b, t) {
  return a + angleDiff(b, a) * t;
}

export class Battle3DEngine {
  constructor(containerEl, minimapCanvas, callbacks = {}) {
    this.container = containerEl;
    this.minimap = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.callbacks = callbacks;
    // callbacks: onHUDUpdate(hudState), onAdvisor(msg, tone), onBattleDecision(summary, canChase), onBattleEnded(finalResult)

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.animId = null;
    this.running = false;

    this.phase = 'deployment'; // 'deployment' | 'combat' | 'chasing' | 'ended'
    this.speedMultiplier = 1;
    this.paused = false;
    this.elapsedTime = 0;
    this.hudTimer = 0;
    this.moraleTimer = 0;
    this.aiTimer = 0;
    this.clashSoundCooldown = 0;

    this.season = 'spring';
    this.isSiege = false;
    this.castleLevel = 1;
    this.playerClan = 'oda';
    this.enemyClan = 'takeda';

    this.regiments = [];
    this.selectedIds = new Set();
    this.projectiles = [];
    this.smokePuffs = [];
    this.shockwaves = [];
    this.forests = [];
    this.seasonalParticles = null;

    this.playerGeneralDead = false;
    this.enemyGeneralDead = false;
    this.playerGenRecentPenalty = 0;
    this.enemyGenRecentPenalty = 0;
    this.decisionOffered = false;

    // Camera rig (Total War RTS Orbit/Pan/Zoom + Cinematic Follow)
    this.camTarget = new THREE.Vector3(0, 0, 72);
    this.camYaw = 0; // 0 looks toward -Z (enemy line)
    this.camPitch = 0.68; // radians above horizon
    this.camDist = 96;
    this.cinematicFollow = false;
    this.keys = {};

    // Mouse interaction state
    this.raycaster = new THREE.Raycaster();
    this.pointerDownLeft = null;
    this.pointerDownRight = null;
    this.pointerDownMid = null;
    this.isBoxSelecting = false;
    this.isRightDraggingFormation = false;
    this.rightDragStartWorld = null;
    this.rightDragCurrentWorld = null;

    // Instanced pools & scene helpers
    this.maxSoldiers = 1600;
    this.meshes = {};
    this.formationPreviewGroup = null;
    this.orderLinesGroup = null;
    this.deployZoneMesh = null;

    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundKeyUp = this._onKeyUp.bind(this);
    this._boundResize = this.resize.bind(this);
    this._boundMouseDown = this._onMouseDown.bind(this);
    this._boundMouseMove = this._onMouseMove.bind(this);
    this._boundMouseUp = this._onMouseUp.bind(this);
    this._boundWheel = this._onWheel.bind(this);
    this._boundContext = (e) => e.preventDefault();
  }

  // Deterministic Sengoku battlefield terrain heightmap
  getRiverCenterZ(x) {
    return 10 * Math.sin(x * 0.019) - 4;
  }

  isInRiver(x, z) {
    if (this.isSiege) return false;
    const rz = this.getRiverCenterZ(x);
    return Math.abs(z - rz) < 8.5;
  }

  getTerrainHeight(x, z) {
    // Gentle hills on flanks, elevated defender plateau in siege, shallow river trough in field battles
    let h =
      3.4 * Math.sin(x * 0.024) * Math.cos(z * 0.021) +
      2.2 * Math.cos((x + 40) * 0.038) * Math.sin((z - 25) * 0.031);

    // Flank tactical hills
    const leftHill = Math.exp(-((x + 88) ** 2 + (z - 18) ** 2) / 1850) * 8.5;
    const rightHill = Math.exp(-((x - 92) ** 2 + (z + 16) ** 2) / 1950) * 8.8;
    h += leftHill + rightHill;

    if (this.isSiege) {
      // Elevated castle plateau on north (-Z) side
      const castlePlateau = clamp((-z - 55) / 45, 0, 1) * 7.5;
      h += castlePlateau;
    } else {
      // River valley trough near center
      const rz = this.getRiverCenterZ(x);
      const distR = Math.abs(z - rz);
      if (distR < 18) {
        const t = 1 - distR / 18;
        h = h * (1 - t * 0.8) - t * t * 2.1;
      }
    }
    return h;
  }

  isInForest(x, z) {
    for (let i = 0; i < this.forests.length; i++) {
      const f = this.forests[i];
      const dx = x - f.x;
      const dz = z - f.z;
      if (dx * dx + dz * dz <= f.radius * f.radius) return true;
    }
    return false;
  }

  startBattle(config) {
    this.destroy();

    this.season = config.season || 'spring';
    this.isSiege = !!config.isSiege;
    this.castleLevel = config.castleLevel || 2;
    this.playerClan = config.playerClan || 'oda';
    this.enemyClan = config.enemyClan || 'takeda';
    this.battleConfig = config;

    this.phase = 'deployment';
    this.speedMultiplier = 1;
    this.paused = false;
    this.elapsedTime = 0;
    this.playerGeneralDead = false;
    this.enemyGeneralDead = false;
    this.playerGenRecentPenalty = 0;
    this.enemyGenRecentPenalty = 0;
    this.decisionOffered = false;
    this.cinematicFollow = false;

    this.regiments = [];
    this.selectedIds.clear();
    this.projectiles = [];
    this.smokePuffs = [];
    this.shockwaves = [];

    this._initThree();
    this._buildEnvironment();
    this._initInstancedSoldierPools();
    this._spawnArmies(config.playerUnits || [], config.enemyUnits || []);
    this._bindEvents();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (this.running) {
          this.regiments.forEach((r) => this._redrawRegimentBanner(r));
        }
      });
    }

    // Reset camera overlooking player's deployment line toward enemy army
    this.camTarget.set(0, this.getTerrainHeight(0, 70), 68);
    this.camYaw = 0;
    this.camPitch = 0.62;
    this.camDist = 98;
    this._updateCameraTransform();

    // Select general or first regiment by default
    const firstPlayer = this.regiments.find((r) => r.team === 'player');
    if (firstPlayer) this.selectedIds.add(firstPlayer.id);

    this.running = true;
    this.lastFrameTime = performance.now();
    this._notifyAdvisor('戰前佈陣階段：可左鍵框選部隊，並於藍色佈陣區內「按住右鍵拖曳」調整方陣寬度與朝向！', 'info');
    this._emitHUD();
    this._loop();
  }

  _initThree() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    const skyPalettes = {
      spring: { sky: 0xdbeafe, fog: 0xd6e4f0, sun: 0xfff3d6, amb: 0x9aaec4 },
      summer: { sky: 0xbae6fd, fog: 0xc8e3d4, sun: 0xfff8db, amb: 0x8fb39e },
      autumn: { sky: 0xfed7aa, fog: 0xe7c8a9, sun: 0xffcf96, amb: 0xb08b74 },
      winter: { sky: 0xe2e8f0, fog: 0xdbe4ee, sun: 0xf8fafc, amb: 0xa7b6c8 }
    };
    const pal = skyPalettes[this.season] || skyPalettes.spring;
    this.scene.background = new THREE.Color(pal.sky);
    this.scene.fog = new THREE.FogExp2(pal.fog, 0.0022);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 1.0, 900);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(pal.sky, 0x4b5335, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(pal.sun, 1.35);
    sun.position.set(110, 165, 85);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 480;
    const d = 175;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    this.formationPreviewGroup = new THREE.Group();
    this.scene.add(this.formationPreviewGroup);

    this.orderLinesGroup = new THREE.Group();
    this.scene.add(this.orderLinesGroup);

    this.effectsGroup = new THREE.Group();
    this.scene.add(this.effectsGroup);
  }

  _buildEnvironment() {
    // 1. 3D Heightmap Terrain Mesh with seasonal vertex coloring
    const segs = 128;
    const geo = new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const grassBase = {
      spring: new THREE.Color(0x5d823b),
      summer: new THREE.Color(0x4a7a34),
      autumn: new THREE.Color(0x8c7338),
      winter: new THREE.Color(0xdde5ed)
    }[this.season] || new THREE.Color(0x5d823b);

    const highColor = this.season === 'winter' ? new THREE.Color(0xf8fafc) : new THREE.Color(0x7a7459);
    const sandColor = this.season === 'winter' ? new THREE.Color(0x9fb1c4) : new THREE.Color(0x9e8c64);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getTerrainHeight(x, z);
      pos.setY(i, y);

      const c = grassBase.clone();
      const noise = 0.05 * Math.sin(x * 0.13) * Math.cos(z * 0.13);
      if (!this.isSiege && Math.abs(z - this.getRiverCenterZ(x)) < 13) {
        c.lerp(sandColor, 0.72);
      } else if (y > 4.5) {
        c.lerp(highColor, clamp((y - 4.5) / 8, 0, 0.65));
      }
      c.offsetHSL(0, 0, noise);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.terrainMesh = new THREE.Mesh(geo, terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Subtle battlefield border red torii ropes / boundary frame
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(MAP_HALF * 2 - 8, 0.5, MAP_HALF * 2 - 8));
    const borderMat = new THREE.LineBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.45 });
    const borderLines = new THREE.LineSegments(borderGeo, borderMat);
    borderLines.position.y = 3.5;
    this.scene.add(borderLines);

    // 2. Shimmering River & Shallow Stone Ford Markers (Field Battle) or Sengoku Castle Keep (Siege)
    if (!this.isSiege) {
      const riverShapePts = [];
      const steps = 60;
      const riverGeo = new THREE.PlaneGeometry(MAP_HALF * 2, 16.5, steps, 2);
      riverGeo.rotateX(-Math.PI / 2);
      const rPos = riverGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const rx = rPos.getX(i);
        const localZ = rPos.getZ(i);
        const cz = this.getRiverCenterZ(rx);
        rPos.setZ(i, cz + localZ);
        rPos.setY(i, this.getTerrainHeight(rx, cz) + 0.72);
      }
      riverGeo.computeVertexNormals();
      const riverMat = new THREE.MeshPhongMaterial({
        color: this.season === 'winter' ? 0x7dd3fc : 0x2563eb,
        transparent: true,
        opacity: 0.68,
        shininess: 90
      });
      this.riverMesh = new THREE.Mesh(riverGeo, riverMat);
      this.scene.add(this.riverMesh);
    } else {
      this._buildSengokuCastle();
    }

    // 3. Tactical Forests (grant Hidden ambush status + missile cover)
    this.forests = [
      { x: -86, z: 54, radius: 24 },
      { x: 88, z: 58, radius: 23 },
      { x: -94, z: -38, radius: 25 },
      { x: 92, z: -44, radius: 25 },
      { x: -42, z: 22, radius: 17 },
      { x: 46, z: -20, radius: 17 }
    ];
    this._buildForestMeshes();

    // 4. Player Deployment Zone Highlight
    const dzW = PLAYER_DEPLOY_X_MAX * 2;
    const dzD = PLAYER_DEPLOY_Z_MAX - PLAYER_DEPLOY_Z_MIN;
    const dzGeo = new THREE.PlaneGeometry(dzW, dzD, 36, 18);
    dzGeo.rotateX(-Math.PI / 2);
    const dzPos = dzGeo.attributes.position;
    for (let i = 0; i < dzPos.count; i++) {
      const wx = dzPos.getX(i);
      const wz = dzPos.getZ(i) + (PLAYER_DEPLOY_Z_MIN + PLAYER_DEPLOY_Z_MAX) * 0.5;
      dzPos.setZ(i, wz);
      dzPos.setY(i, this.getTerrainHeight(wx, wz) + 0.25);
    }
    const dzMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.deployZoneMesh = new THREE.Mesh(dzGeo, dzMat);
    this.scene.add(this.deployZoneMesh);

    // 5. Distant Sengoku Mountain Silhouette Ring + Seasonal Drifting Petals/Snow
    this._buildDistantMountains();
    this._buildSeasonalParticles();
  }

  _buildSengokuCastle() {
    // Authentic Japanese Tenshu-kaku (石垣 + 白漆喰城郭 + 重簷瓦頂) on the defender's north ridge
    const castleGroup = new THREE.Group();
    const cx = 0;
    const cz = -126;
    const baseY = this.getTerrainHeight(cx, cz);

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x57534e });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f4 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });

    // Stone Ishigaki Foundation
    const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 23, 9, 4), stoneMat);
    base.rotation.y = Math.PI / 4;
    base.position.set(cx, baseY + 4, cz);
    base.castShadow = true;
    castleGroup.add(base);

    // Outer Castle Curtain Walls (塀) with gates leaving openings for defenders
    [-46, 46].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(36, 5.5, 4.5), stoneMat);
      wing.position.set(wx, this.getTerrainHeight(wx, -104) + 2.5, -104);
      wing.castShadow = true;
      castleGroup.add(wing);

      const whiteTop = new THREE.Mesh(new THREE.BoxGeometry(35, 2.6, 2.4), wallMat);
      whiteTop.position.set(wx, this.getTerrainHeight(wx, -104) + 6.4, -104);
      castleGroup.add(whiteTop);
    });

    // Multi-tier Tenshu Keep tiers according to castleLevel
    const tiers = Math.min(3, Math.max(1, this.castleLevel)) + 1;
    let curY = baseY + 8.5;
    for (let t = 0; t < tiers; t++) {
      const w = 18 - t * 3.4;
      const h = 5.2 - t * 0.5;
      const story = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), wallMat);
      story.position.set(cx, curY + h * 0.5, cz);
      story.castShadow = true;
      castleGroup.add(story);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.88, 2.6, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(cx, curY + h + 1.1, cz);
      roof.castShadow = true;
      castleGroup.add(roof);

      curY += h + 1.7;
    }

    // Golden Shachihoko ornament on top roof ridge
    const shachi = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 0.7), goldMat);
    shachi.position.set(cx, curY + 0.9, cz);
    castleGroup.add(shachi);

    this.scene.add(castleGroup);
  }

  _buildForestMeshes() {
    let treePositions = [];
    this.forests.forEach((f) => {
      const count = Math.round(f.radius * 1.45);
      for (let i = 0; i < count; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2); // golden angle distribution
        const rad = Math.sqrt((i + 0.5) / count) * (f.radius - 2);
        const tx = f.x + Math.cos(ang) * rad;
        const tz = f.z + Math.sin(ang) * rad;
        if (!this.isInRiver(tx, tz)) {
          treePositions.push({ x: tx, z: tz, scale: 0.82 + ((i * 17) % 10) * 0.055, blossom: i % 3 === 0 });
        }
      }
    });

    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3525 });
    const canopyGeo = new THREE.ConeGeometry(2.5, 6.2, 7);

    const pineColor =
      this.season === 'winter' ? 0x6b8e78 : this.season === 'autumn' ? 0x4a6b38 : 0x2d5a27;
    const accentColor =
      this.season === 'spring'
        ? 0xf472b6 // Sakura cherry blossoms!
        : this.season === 'autumn'
          ? 0xdc2626 // Momiji red maple!
          : this.season === 'winter'
            ? 0xe2e8f0
            : 0x3f7d32;

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const canopies = new THREE.InstancedMesh(
      canopyGeo,
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      treePositions.length
    );
    canopies.castShadow = true;

    const dummy = new THREE.Object3D();
    const cPine = new THREE.Color(pineColor);
    const cAccent = new THREE.Color(accentColor);

    treePositions.forEach((tp, idx) => {
      const y = this.getTerrainHeight(tp.x, tp.z);
      dummy.position.set(tp.x, y + 1.5 * tp.scale, tp.z);
      dummy.scale.set(tp.scale, tp.scale, tp.scale);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, y + 4.7 * tp.scale, tp.z);
      dummy.updateMatrix();
      canopies.setMatrixAt(idx, dummy.matrix);
      canopies.setColorAt(idx, tp.blossom ? cAccent : cPine);
    });

    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    this.scene.add(trunks);
    this.scene.add(canopies);
  }

  _buildDistantMountains() {
    const mtGroup = new THREE.Group();
    const mtColor = this.season === 'winter' ? 0x94a3b8 : 0x5c6b73;
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const mtMat = new THREE.MeshLambertMaterial({ color: mtColor });

    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const dist = 275 + (i % 3) * 32;
      const h = i === 11 ? 92 : 36 + ((i * 29) % 34); // Iconic Mt. Fuji peak in the distance!
      const r = i === 11 ? 74 : 42 + ((i * 13) % 24);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, i === 11 ? 16 : 7), mtMat);
      cone.position.set(Math.sin(ang) * dist, h * 0.42 - 6, Math.cos(ang) * dist);
      mtGroup.add(cone);

      if (i === 11 || this.season === 'winter') {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.38, i === 11 ? 16 : 7), snowMat);
        cap.position.set(cone.position.x, cone.position.y + h * 0.31, cone.position.z);
        mtGroup.add(cap);
      }
    }
    this.scene.add(mtGroup);
  }

  _buildSeasonalParticles() {
    const count = 260;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 280;
      positions[i * 3 + 1] = Math.random() * 48 + 2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 280;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pColor =
      this.season === 'spring'
        ? 0xfbcfe8
        : this.season === 'autumn'
          ? 0xfb923c
          : this.season === 'winter'
            ? 0xffffff
            : 0xfef08a;
    const mat = new THREE.PointsMaterial({
      color: pColor,
      size: this.season === 'winter' ? 1.15 : 1.35,
      transparent: true,
      opacity: 0.78
    });
    this.seasonalParticles = new THREE.Points(geo, mat);
    this.scene.add(this.seasonalParticles);
  }

  _initInstancedSoldierPools() {
    const N = this.maxSoldiers;
    const whiteMat = () => new THREE.MeshLambertMaterial({ color: 0xffffff });

    // Torso Armor (胴丸)
    this.meshes.torso = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 1.05, 0.46), whiteMat(), N);
    this.meshes.torso.castShadow = true;

    // Head + Jingasa / Kabuto Helmet (陣笠 / 兜)
    const helmGeo = new THREE.ConeGeometry(0.46, 0.36, 6);
    this.meshes.helmet = new THREE.InstancedMesh(helmGeo, whiteMat(), N);

    // Sashimono Back-Banner (指物旗 on every soldier's back!)
    const sashiGeo = new THREE.PlaneGeometry(0.46, 0.92);
    const sashiMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.meshes.sashimono = new THREE.InstancedMesh(sashiGeo, sashiMat, N);

    // Yari Long Spear / Pike (長槍 — 4.2m base, scaled longer for Oda Long Yari!)
    const spearGeo = new THREE.CylinderGeometry(0.045, 0.055, 4.2, 5);
    spearGeo.rotateX(Math.PI / 2); // points along +Z / -Z
    this.meshes.spear = new THREE.InstancedMesh(
      spearGeo,
      new THREE.MeshLambertMaterial({ color: 0xd6c7a9 }),
      N
    );

    // Katana / No-Dachi / Naginata Blade / Bow / Teppo
    const weaponGeo = new THREE.BoxGeometry(0.1, 0.12, 1.45);
    this.meshes.blade = new THREE.InstancedMesh(weaponGeo, whiteMat(), N);

    // Cavalry Warhorse Body (軍馬)
    const horseGeo = new THREE.BoxGeometry(0.88, 1.05, 2.05);
    this.meshes.horse = new THREE.InstancedMesh(horseGeo, whiteMat(), N);
    this.meshes.horse.castShadow = true;

    // Arrows / Musket Tracers Pool (up to 450 active projectiles)
    const projGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.5, 4);
    projGeo.rotateX(Math.PI / 2);
    this.meshes.projectiles = new THREE.InstancedMesh(
      projGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      450
    );

    Object.values(this.meshes).forEach((im) => {
      im.frustumCulled = false;
      this.scene.add(im);
    });
  }

  _spawnArmies(playerUnits, enemyUnits) {
    let regIdx = 0;

    const placeSide = (units, team) => {
      const count = units.length;
      const isPlayer = team === 'player';
      const clanId = isPlayer ? this.playerClan : this.enemyClan;

      // Arrange frontline melee in front rank, ranged & general slightly behind, cavalry on wings!
      const front = [];
      const back = [];
      const leftWing = [];
      const rightWing = [];

      units.forEach((u, idx) => {
        const def = UNIT_TYPES[u.typeId];
        if (!def) return;
        if (def.isGeneral) {
          back.push(u);
        } else if (def.isCavalry) {
          if (leftWing.length <= rightWing.length) leftWing.push(u);
          else rightWing.push(u);
        } else if (def.range > 0) {
          back.push(u);
        } else {
          front.push(u);
        }
      });

      const baseZ = isPlayer ? 82 : -84;
      const backZ = isPlayer ? 100 : -104;
      const facing = isPlayer ? Math.PI : 0; // Player faces -Z (angle PI -> sin(PI)=0, cos(PI)=-1); wait: let's define facing convention clearly!
      // Convention: facing angle theta where forward = (Math.sin(theta), Math.cos(theta)).
      // So facing -Z (north, toward enemy) is theta = Math.PI (sin=0, cos=-1).
      // Enemy facing +Z (south, toward player) is theta = 0 (sin=0, cos=+1).

      const spacing = 22;
      front.forEach((u, i) => {
        const x = (i - (front.length - 1) * 0.5) * spacing;
        this._createRegiment(u, team, clanId, x, baseZ, facing, regIdx++);
      });

      back.forEach((u, i) => {
        const x = (i - (back.length - 1) * 0.5) * spacing;
        this._createRegiment(u, team, clanId, x, backZ, facing, regIdx++);
      });

      const wingEdge = Math.max(2, front.length * 0.5) * spacing + 14;
      leftWing.forEach((u, i) => {
        this._createRegiment(u, team, clanId, -wingEdge - i * 19, baseZ + (isPlayer ? 6 : -6), facing, regIdx++);
      });
      rightWing.forEach((u, i) => {
        this._createRegiment(u, team, clanId, wingEdge + i * 19, baseZ + (isPlayer ? 6 : -6), facing, regIdx++);
      });
    };

    placeSide(playerUnits, 'player');
    placeSide(enemyUnits, 'enemy');
  }

  _createRegiment(unitInst, team, clanId, cx, cz, facing, numId) {
    const def = UNIT_TYPES[unitInst.typeId];
    const clan = CLANS[clanId] || CLANS.oda;
    const totalSoldiers = Math.max(1, unitInst.soldiers || def.size);
    const cols = def.isCavalry || def.isGeneral ? Math.min(10, Math.ceil(totalSoldiers / 3)) : Math.min(15, Math.ceil(totalSoldiers / 4));

    const reg = {
      id: `reg_${numId}_${unitInst.uid || numId}`,
      sourceUid: unitInst.uid,
      team,
      clanId,
      typeId: unitInst.typeId,
      def,
      clan,
      experience: unitInst.experience || 0,
      stats: { ...unitInst.stats },
      initialSoldiers: totalSoldiers,
      maxSoldiers: unitInst.maxSoldiers || def.size,
      aliveCount: totalSoldiers,

      x: cx,
      z: cz,
      facing, // radians: forward = (sin(facing), cos(facing))
      targetX: cx,
      targetZ: cz,
      targetFacing: facing,
      cols,
      spacingX: def.isCavalry || def.isGeneral ? 1.85 : 1.22,
      spacingZ: def.isCavalry || def.isGeneral ? 2.65 : 1.38,

      order: 'hold', // 'hold' | 'move' | 'attack' | 'rout'
      targetEnemyId: null,
      running: !def.isAshigaru || def.isCavalry ? false : false,
      guardMode: false,
      skirmishMode: def.range > 0,

      // Combat & Morale state
      morale: unitInst.stats.morale,
      baseMorale: unitInst.stats.morale,
      moraleState: 'steady', // 'steady' | 'wavering' | 'routing' | 'shattered'
      recentLosses: 0,
      underGunfireTimer: 0,
      underFireArrowTimer: 0,
      warCryDebuffTimer: 0,
      flankedTimer: 0,
      rearAttackedTimer: 0,
      generalInspiredTimer: 0,
      chargeWindowTimer: 0,
      wasCharging: false,

      fatigue: 0, // 0..100
      ammo: def.ammo || 0,
      maxAmmo: def.ammo || 0,
      reloadTimer: 0.8 + Math.random() * 1.2,
      hidden: false,
      inForest: false,
      inRiver: false,
      heightBonus: 0,

      // Active Ability State
      yariWall: false,
      abilityActiveTimer: 0,
      abilityCooldownTimer: 0,

      kills: 0,
      soldiers: []
    };

    // Populate individual soldiers in crisp formation slots
    for (let s = 0; s < totalSoldiers; s++) {
      const slot = this._computeFormationSlotOffset(reg, s, totalSoldiers);
      const wx = cx + slot.ox;
      const wz = cz + slot.oz;
      reg.soldiers.push({
        idx: s,
        alive: true,
        hp: def.hpPerSoldier,
        maxHp: def.hpPerSoldier,
        x: wx,
        z: wz,
        facing,
        animSeed: Math.random() * Math.PI * 2,
        swingTimer: 0
      });
    }

    // Create 3D Floating Standard Flag Sprite & Ground Selection Footprint
    this._createRegimentVisualMarkers(reg);

    this.regiments.push(reg);
    return reg;
  }

  _computeFormationSlotOffset(reg, index, aliveTotal) {
    const cols = clamp(reg.cols, 4, Math.max(4, aliveTotal));
    const rows = Math.ceil(aliveTotal / cols);
    const r = Math.floor(index / cols);
    const c = index % cols;
    const colsInThisRow = r === rows - 1 && aliveTotal % cols !== 0 ? aliveTotal % cols : cols;

    const sx = reg.yariWall ? reg.spacingX * 0.72 : reg.spacingX;
    const sz = reg.yariWall ? reg.spacingZ * 0.68 : reg.spacingZ;

    // Wedge formation when wedge_charge is active!
    let localX = (c - (colsInThisRow - 1) * 0.5) * sx;
    let localZ = -r * sz + (rows - 1) * 0.35 * sz;
    if (reg.abilityActiveTimer > 0 && reg.def.ability && reg.def.ability.id === 'wedge_charge') {
      const wedgeRow = Math.floor(Math.sqrt(index));
      const posInWedge = index - wedgeRow * wedgeRow;
      localX = (posInWedge - wedgeRow) * (sx * 0.92);
      localZ = -wedgeRow * (sz * 0.85) + 2.5;
    }

    // Rotate local offset by regiment facing: forward = (sin f, cos f), right = (-cos f, sin f)
    const sinF = Math.sin(reg.facing);
    const cosF = Math.cos(reg.facing);
    const rightX = -cosF;
    const rightZ = sinF;

    return {
      ox: rightX * localX + sinF * localZ,
      oz: rightZ * localX + cosF * localZ
    };
  }

  _createRegimentVisualMarkers(reg) {
    // 1. Floating Clan Banner Sprite above regiment
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 112;
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(11.5, 5.0, 1);
    sprite.renderOrder = 10;
    this.scene.add(sprite);

    reg.bannerCanvas = canvas;
    reg.bannerCtx = canvas.getContext('2d');
    reg.bannerTex = tex;
    reg.bannerSprite = sprite;
    this._redrawRegimentBanner(reg);

    // 2. Ground Selection Ring / Formation Box
    const ringGeo = new THREE.PlaneGeometry(1, 1);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: reg.team === 'player' ? 0xfacc15 : 0xef4444,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    this.scene.add(ring);
    reg.selectionMesh = ring;

    // 3. General's Inspire Aura Ring
    if (reg.def.isGeneral) {
      const auraGeo = new THREE.RingGeometry(33.2, 34.2, 48);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE.MeshBasicMaterial({
        color: reg.team === 'player' ? 0x60a5fa : 0xf87171,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const aura = new THREE.Mesh(auraGeo, auraMat);
      this.scene.add(aura);
      reg.auraMesh = aura;
    }
  }

  _redrawRegimentBanner(reg) {
    const ctx = reg.bannerCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 112);

    if (reg.aliveCount <= 0) {
      reg.bannerTex.needsUpdate = true;
      return;
    }

    const isRouting = reg.moraleState === 'routing' || reg.moraleState === 'shattered';
    const isWavering = reg.moraleState === 'wavering';
    const selected = this.selectedIds.has(reg.id);

    // Lacquer plaque background
    ctx.save();
    ctx.fillStyle = isRouting ? 'rgba(248, 250, 252, 0.94)' : 'rgba(20, 16, 14, 0.88)';
    ctx.strokeStyle = selected
      ? '#fde047'
      : isRouting
        ? '#94a3b8'
        : isWavering
          ? '#fb923c'
          : reg.team === 'player'
            ? reg.clan.color
            : '#ef4444';
    ctx.lineWidth = selected ? 5 : 3;

    // Rounded rect
    const x = 14, y = 12, w = 228, h = 76, r = 10;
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
    ctx.fill();
    ctx.stroke();

    // Clan Mon Crest on left
    if (isRouting) {
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏳️', 44, 50);
    } else {
      drawClanMonCanvas(ctx, reg.clanId, 44, 48, 22);
    }

    // Unit short name + soldier count + status icons
    ctx.fillStyle = isRouting ? '#0f172a' : '#fef3c7';
    ctx.font = 'bold 21px "Noto Serif TC", "Noto Sans TC", serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const badges =
      (reg.yariWall ? '🔱' : '') +
      (reg.abilityActiveTimer > 0 ? '🔥' : '') +
      (reg.hidden ? '👁️' : '');
    ctx.fillText(`${reg.def.shortName} ${badges}`, 74, 34);

    ctx.font = 'bold 18px "Noto Sans TC", "Noto Serif TC", sans-serif';
    ctx.fillStyle = isRouting ? '#dc2626' : '#e2e8f0';
    ctx.fillText(isRouting ? `潰逃中 (${reg.aliveCount})` : `${reg.aliveCount}/${reg.initialSoldiers}`, 74, 58);

    // Health bar & Morale bar at bottom of banner
    const hpRatio = clamp(reg.aliveCount / reg.initialSoldiers, 0, 1);
    ctx.fillStyle = '#334155';
    ctx.fillRect(74, 71, 152, 7);
    ctx.fillStyle = reg.team === 'player' ? '#22c55e' : '#ef4444';
    ctx.fillRect(74, 71, 152 * hpRatio, 7);

    ctx.restore();
    reg.bannerTex.needsUpdate = true;
  }

  // Called when player clicks "吹響法螺貝・開戰！"
  beginCombatPhase() {
    if (this.phase !== 'deployment') return;
    this.phase = 'combat';
    if (this.deployZoneMesh) this.deployZoneMesh.visible = false;
    audio.playHoragai();
    audio.startBgm('battle');
    this._notifyAdvisor('法螺貝響起——全軍開戰！注意保護兩翼與本陣大將！', 'war');
    this._emitHUD();
  }

  setSpeed(mult, paused = false) {
    this.paused = paused;
    if (!paused) this.speedMultiplier = mult;
    this._emitHUD();
  }

  toggleCinematicCamera() {
    this.cinematicFollow = !this.cinematicFollow;
    if (this.cinematicFollow) {
      this._notifyAdvisor('已切換至將士跟隨視角（按 WASD 或再次點擊按鈕可返回自由戰術鏡頭）', 'info');
    }
    this._emitHUD();
  }

  selectRegimentById(regId, additive = false, selectSameType = false) {
    const target = this.regiments.find((r) => r.id === regId && r.team === 'player' && r.aliveCount > 0);
    if (!target) return;
    audio.playHyoshigi();

    if (selectSameType) {
      this.selectedIds.clear();
      this.regiments.forEach((r) => {
        if (r.team === 'player' && r.aliveCount > 0 && r.typeId === target.typeId) {
          this.selectedIds.add(r.id);
        }
      });
    } else if (additive) {
      if (this.selectedIds.has(regId)) this.selectedIds.delete(regId);
      else this.selectedIds.add(regId);
    } else {
      this.selectedIds.clear();
      this.selectedIds.add(regId);
    }
    this.regiments.forEach((r) => this._redrawRegimentBanner(r));
    this._emitHUD();
  }

  focusCameraOnRegiment(regId) {
    const r = this.regiments.find((u) => u.id === regId && u.aliveCount > 0);
    if (!r) return;
    this.camTarget.set(r.x, this.getTerrainHeight(r.x, r.z), r.z);
    this._updateCameraTransform();
  }

  // Player Tactical Command Buttons
  toggleSelectedOrder(orderType) {
    const sel = this.getSelectedRegiments();
    if (!sel.length) return;
    audio.playHyoshigi();

    if (orderType === 'run') {
      const next = !sel[0].running;
      sel.forEach((r) => {
        if (!r.yariWall) r.running = next;
      });
    } else if (orderType === 'guard') {
      const next = !sel[0].guardMode;
      sel.forEach((r) => (r.guardMode = next));
    } else if (orderType === 'skirmish') {
      const next = !sel[0].skirmishMode;
      sel.forEach((r) => {
        if (r.def.range > 0) r.skirmishMode = next;
      });
    } else if (orderType === 'halt') {
      sel.forEach((r) => {
        if (r.moraleState !== 'routing' && r.moraleState !== 'shattered') {
          r.order = 'hold';
          r.targetX = r.x;
          r.targetZ = r.z;
          r.targetFacing = r.facing;
          r.targetEnemyId = null;
        }
      });
    } else if (orderType === 'ability') {
      this.activateSelectedAbility();
      return;
    }
    this._emitHUD();
  }

  activateSelectedAbility() {
    const sel = this.getSelectedRegiments();
    if (!sel.length) return;
    let triggeredAny = false;

    sel.forEach((r) => {
      if (r.moraleState === 'routing' || r.moraleState === 'shattered' || r.aliveCount <= 0) return;
      const ab = r.def.ability;
      if (!ab) return;

      if (ab.toggle && ab.id === 'yari_wall') {
        r.yariWall = !r.yariWall;
        if (r.yariWall) r.running = false;
        this._redrawRegimentBanner(r);
        triggeredAny = true;
      } else if (r.abilityCooldownTimer <= 0 && r.abilityActiveTimer <= 0) {
        r.abilityActiveTimer = ab.duration || 14;
        r.abilityCooldownTimer = ab.cooldown || 40;
        triggeredAny = true;

        if (ab.id === 'inspire') {
          audio.playHoragai();
          this._spawnShockwave(r.x, r.z, 34, 0x60a5fa);
          this._applyInspireAura(r);
          this._notifyAdvisor('大將吹響法螺貝——本陣周圍友軍士氣與戰意暴漲！', 'good');
        } else if (ab.id === 'war_cry') {
          audio.playWarCry();
          this._spawnShockwave(r.x, r.z, 27, 0xf97316);
          this._applyWarCryShock(r);
          this._notifyAdvisor('僧兵發出震天【戰吼】！周圍敵軍膽寒動搖！', 'good');
        } else if (ab.id === 'banzai') {
          audio.playWarCry();
          r.running = true;
          this._spawnShockwave(r.x, r.z, 14, 0xef4444);
        } else if (ab.id === 'wedge_charge') {
          audio.playTaiko(0.9, 84);
          r.running = true;
        } else {
          audio.playHyoshigi();
        }
        this._redrawRegimentBanner(r);
      }
    });

    if (triggeredAny) {
      audio.playTaiko(0.55, 76);
      this._emitHUD();
    }
  }

  _applyInspireAura(genReg) {
    this.regiments.forEach((ally) => {
      if (ally.team === genReg.team && ally.aliveCount > 0) {
        const d = Math.hypot(ally.x - genReg.x, ally.z - genReg.z);
        if (d <= 36) {
          ally.generalInspiredTimer = 16;
          if (ally.moraleState === 'routing') {
            // Rally routing troops near general!
            ally.moraleState = 'wavering';
            ally.morale = 20;
            ally.order = 'hold';
            this._redrawRegimentBanner(ally);
          }
        }
      }
    });
  }

  _applyWarCryShock(monkReg) {
    this.regiments.forEach((foe) => {
      if (foe.team !== monkReg.team && foe.aliveCount > 0) {
        const d = Math.hypot(foe.x - monkReg.x, foe.z - monkReg.z);
        if (d <= 27) {
          foe.warCryDebuffTimer = 14;
        }
      }
    });
  }

  _spawnShockwave(x, z, maxRadius, colorHex) {
    const geo = new THREE.RingGeometry(0.8, 2.2, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, this.getTerrainHeight(x, z) + 0.7, z);
    this.effectsGroup.add(mesh);
    this.shockwaves.push({ mesh, age: 0, duration: 0.85, maxScale: maxRadius / 2.2 });
  }

  getSelectedRegiments() {
    return this.regiments.filter(
      (r) =>
        this.selectedIds.has(r.id) &&
        r.team === 'player' &&
        r.aliveCount > 0 &&
        r.moraleState !== 'routing' &&
        r.moraleState !== 'shattered'
    );
  }

  // Main Simulation & Render Loop
  _loop() {
    if (!this.running) return;
    this.animId = requestAnimationFrame(() => this._loop());

    const now = performance.now();
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    this._updateCameraControls(rawDt);

    const simDt = this.paused ? 0 : rawDt * (this.phase === 'deployment' ? 1 : this.speedMultiplier);
    if (simDt > 0) {
      this.elapsedTime += simDt;
      if (this.clashSoundCooldown > 0) this.clashSoundCooldown -= simDt;

      if (this.phase === 'combat' || this.phase === 'chasing') {
        this._updateAI(simDt);
        this._updateRegiments(simDt);
        this._updateProjectiles(simDt);

        this.moraleTimer += simDt;
        if (this.moraleTimer >= 0.42) {
          this._updateMoraleAndVictory(this.moraleTimer);
          this.moraleTimer = 0;
        }
      } else if (this.phase === 'deployment') {
        // Keep soldiers snapped cleanly to deployment formations
        this._updateDeploymentSoldiers(simDt);
      }

      this._updateVisualEffects(simDt);
    }

    this._syncInstancedMeshes();
    this._updateOrderLines();
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.22) {
      this.hudTimer = 0;
      this._renderMinimap();
      this._emitHUD();
    }
  }

  _updateDeploymentSoldiers(dt) {
    this.regiments.forEach((reg) => {
      if (reg.aliveCount <= 0) return;
      let aliveIdx = 0;
      reg.soldiers.forEach((s) => {
        if (!s.alive) return;
        const slot = this._computeFormationSlotOffset(reg, aliveIdx++, reg.aliveCount);
        s.x += (reg.x + slot.ox - s.x) * Math.min(1, dt * 14);
        s.z += (reg.z + slot.oz - s.z) * Math.min(1, dt * 14);
        s.facing = reg.facing;
      });
      this._updateRegimentMarkerPositions(reg);
    });
  }

  // Tactical Battle AI (Frontline infantry + Ranged support + Wide Flanking Cavalry!)
  _updateAI(dt) {
    this.aiTimer += dt;
    if (this.aiTimer < 0.75) return;
    this.aiTimer = 0;

    const enemies = this.regiments.filter(
      (r) => r.team === 'enemy' && r.aliveCount > 0 && r.moraleState !== 'routing' && r.moraleState !== 'shattered'
    );
    const players = this.regiments.filter(
      (r) => r.team === 'player' && r.aliveCount > 0 && r.moraleState !== 'shattered'
    );
    if (!enemies.length || !players.length) return;

    const visiblePlayers = players.filter((p) => !p.hidden);
    const targetPool = visiblePlayers.length ? visiblePlayers : players;

    // Center of player army
    let px = 0, pz = 0;
    targetPool.forEach((p) => {
      px += p.x;
      pz += p.z;
    });
    px /= targetPool.length;
    pz /= targetPool.length;

    let cavIndex = 0;
    enemies.forEach((ai) => {
      const def = ai.def;

      // Nearest visible player regiment
      let nearest = null;
      let nearestDist = Infinity;
      let bestRangedTarget = null;
      let bestRangedDist = Infinity;

      targetPool.forEach((p) => {
        const d = Math.hypot(p.x - ai.x, p.z - ai.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = p;
        }
        if ((p.def.range > 0 || p.def.isGeneral) && p.moraleState !== 'routing' && d < bestRangedDist) {
          bestRangedDist = d;
          bestRangedTarget = p;
        }
      });

      if (!nearest) return;

      // AI Ability usage
      if (def.ability) {
        if (def.ability.id === 'yari_wall') {
          // Activate Yari Wall when player cavalry is within 48m or melee imminent!
          const cavThreat = targetPool.some(
            (p) => (p.def.isCavalry || p.def.isGeneral) && Math.hypot(p.x - ai.x, p.z - ai.z) < 46
          );
          ai.yariWall = cavThreat || (nearestDist < 22 && nearestDist > 7);
        } else if (ai.abilityCooldownTimer <= 0 && ai.abilityActiveTimer <= 0) {
          if (def.ability.id === 'war_cry' && nearestDist < 22) {
            ai.abilityActiveTimer = 14;
            ai.abilityCooldownTimer = 45;
            this._spawnShockwave(ai.x, ai.z, 27, 0xef4444);
            this._applyWarCryShock(ai);
          } else if (def.ability.id === 'banzai' && nearestDist < 34) {
            ai.abilityActiveTimer = 14;
            ai.abilityCooldownTimer = 45;
            ai.running = true;
          } else if (def.ability.id === 'wedge_charge' && nearestDist < 55 && nearestDist > 16) {
            ai.abilityActiveTimer = 12;
            ai.abilityCooldownTimer = 40;
            ai.running = true;
          } else if ((def.ability.id === 'fire_arrows' || def.ability.id === 'ranked_fire') && nearestDist <= def.range) {
            ai.abilityActiveTimer = 14;
            ai.abilityCooldownTimer = 38;
          } else if (def.ability.id === 'inspire' && nearestDist < 55) {
            ai.abilityActiveTimer = 16;
            ai.abilityCooldownTimer = 45;
            this._applyInspireAura(ai);
          }
        }
      }

      if (def.isGeneral) {
        // Stay 18m behind AI main infantry line to buff morale unless last unit standing
        const infantryAllies = enemies.filter((e) => !e.def.isGeneral && !e.def.isCavalry);
        if (infantryAllies.length > 0 && nearestDist > 18) {
          let ax = 0, az = 0;
          infantryAllies.forEach((a) => {
            ax += a.x;
            az += a.z;
          });
          ax /= infantryAllies.length;
          az /= infantryAllies.length;
          ai.order = 'move';
          ai.targetX = ax;
          ai.targetZ = clamp(az - 18, -MAP_HALF + 16, MAP_HALF - 16);
          ai.targetFacing = Math.atan2(px - ai.x, pz - ai.z);
          ai.running = false;
        } else {
          ai.order = 'attack';
          ai.targetEnemyId = nearest.id;
          ai.running = true;
        }
      } else if (def.isCavalry) {
        // Swing wide around flanks to hit archers/general or rear of infantry!
        const sideSign = cavIndex % 2 === 0 ? -1 : 1;
        cavIndex++;
        const prey = bestRangedTarget || nearest;
        const dzToPrey = prey.z - ai.z;
        if (dzToPrey > 32 && Math.abs(ai.x - px) < 58) {
          // Flanking waypoint first!
          ai.order = 'move';
          ai.targetX = clamp(px + sideSign * 76, -MAP_HALF + 18, MAP_HALF - 18);
          ai.targetZ = clamp(prey.z - 8, -MAP_HALF + 18, MAP_HALF - 18);
          ai.targetFacing = Math.atan2(ai.targetX - ai.x, ai.targetZ - ai.z);
          ai.running = true;
        } else {
          ai.order = 'attack';
          ai.targetEnemyId = prey.id;
          ai.running = true;
        }
      } else if (def.range > 0) {
        // Ranged: advance into 86% max range, or skirmish back if threatened
        if (nearestDist < 24 && ai.skirmishMode) {
          const fleeAng = Math.atan2(ai.x - nearest.x, ai.z - nearest.z);
          ai.order = 'move';
          ai.targetX = clamp(ai.x + Math.sin(fleeAng) * 26, -MAP_HALF + 15, MAP_HALF - 15);
          ai.targetZ = clamp(ai.z + Math.cos(fleeAng) * 26, -MAP_HALF + 15, MAP_HALF - 15);
          ai.targetFacing = Math.atan2(nearest.x - ai.x, nearest.z - ai.z);
          ai.running = true;
        } else if (nearestDist > def.range * 0.88) {
          if (this.isSiege && this.elapsedTime < 25) {
            // Hold defensive castle hill initially in siege
            ai.order = 'hold';
          } else {
            ai.order = 'move';
            ai.targetX = ai.x + (nearest.x - ai.x) * 0.25;
            ai.targetZ = ai.z + (nearest.z - ai.z) * 0.25;
            ai.targetFacing = Math.atan2(nearest.x - ai.x, nearest.z - ai.z);
            ai.running = false;
          }
        } else {
          ai.order = 'hold';
          ai.targetEnemyId = nearest.id;
          ai.targetFacing = Math.atan2(nearest.x - ai.x, nearest.z - ai.z);
        }
      } else {
        // Melee frontline infantry
        if (this.isSiege && nearestDist > 75) {
          // Defenders hold castle approaches until attacker crosses river/midfield
          ai.order = 'hold';
          ai.targetFacing = Math.atan2(px - ai.x, pz - ai.z);
        } else {
          ai.order = 'attack';
          ai.targetEnemyId = nearest.id;
          ai.running = nearestDist < 36 && !ai.yariWall;
        }
      }
    });
  }

  _updateRegiments(dt) {
    // Decay global recent general death shock
    if (this.playerGenRecentPenalty > 0) this.playerGenRecentPenalty = Math.max(0, this.playerGenRecentPenalty - dt * 0.6);
    if (this.enemyGenRecentPenalty > 0) this.enemyGenRecentPenalty = Math.max(0, this.enemyGenRecentPenalty - dt * 0.6);

    for (let i = 0; i < this.regiments.length; i++) {
      const reg = this.regiments[i];
      if (reg.aliveCount <= 0) continue;

      // Cooldown & buff timers
      if (reg.abilityActiveTimer > 0) {
        reg.abilityActiveTimer = Math.max(0, reg.abilityActiveTimer - dt);
        if (reg.abilityActiveTimer === 0) this._redrawRegimentBanner(reg);
      }
      if (reg.abilityCooldownTimer > 0) reg.abilityCooldownTimer = Math.max(0, reg.abilityCooldownTimer - dt);
      if (reg.underGunfireTimer > 0) reg.underGunfireTimer = Math.max(0, reg.underGunfireTimer - dt);
      if (reg.underFireArrowTimer > 0) reg.underFireArrowTimer = Math.max(0, reg.underFireArrowTimer - dt);
      if (reg.warCryDebuffTimer > 0) reg.warCryDebuffTimer = Math.max(0, reg.warCryDebuffTimer - dt);
      if (reg.flankedTimer > 0) reg.flankedTimer = Math.max(0, reg.flankedTimer - dt);
      if (reg.rearAttackedTimer > 0) reg.rearAttackedTimer = Math.max(0, reg.rearAttackedTimer - dt);
      if (reg.generalInspiredTimer > 0) reg.generalInspiredTimer = Math.max(0, reg.generalInspiredTimer - dt);
      if (reg.chargeWindowTimer > 0) reg.chargeWindowTimer = Math.max(0, reg.chargeWindowTimer - dt);
      reg.recentLosses = Math.max(0, reg.recentLosses - dt * 0.55);

      // Terrain & Stealth check
      reg.inForest = this.isInForest(reg.x, reg.z);
      reg.inRiver = this.isInRiver(reg.x, reg.z);
      const regElevation = this.getTerrainHeight(reg.x, reg.z);
      reg.elevation = regElevation;

      let enemyNear = false;
      for (let j = 0; j < this.regiments.length; j++) {
        const other = this.regiments[j];
        if (other.team !== reg.team && other.aliveCount > 0) {
          if (Math.hypot(other.x - reg.x, other.z - reg.z) < 46) {
            enemyNear = true;
            break;
          }
        }
      }
      const wasHidden = reg.hidden;
      reg.hidden = reg.inForest && !reg.running && !enemyNear && reg.moraleState !== 'routing';
      if (wasHidden !== reg.hidden) this._redrawRegimentBanner(reg);

      // Routing movement: flee straight toward friendly map edge!
      if (reg.moraleState === 'routing' || reg.moraleState === 'shattered') {
        const exitZ = reg.team === 'player' ? MAP_HALF + 12 : -MAP_HALF - 12;
        reg.targetX = clamp(reg.x, -MAP_HALF + 10, MAP_HALF - 10);
        reg.targetZ = exitZ;
        reg.targetFacing = Math.atan2(reg.targetX - reg.x, reg.targetZ - reg.z);
        reg.running = true;
        reg.yariWall = false;

        // If fled off battlefield edge while shattered/routing, disperse!
        if (Math.abs(reg.z) >= MAP_HALF - 3) {
          reg.soldiers.forEach((s) => (s.alive = false));
          reg.aliveCount = 0;
          if (reg.bannerSprite) reg.bannerSprite.visible = false;
          if (reg.selectionMesh) reg.selectionMesh.visible = false;
          if (reg.auraMesh) reg.auraMesh.visible = false;
          continue;
        }
      } else {
        // Skirmish auto-evade for ranged units when not engaged in melee
        if (reg.skirmishMode && reg.def.range > 0 && reg.order === 'hold') {
          const threat = this._findNearestEnemy(reg, 26);
          if (threat && Math.hypot(threat.x - reg.x, threat.z - reg.z) > 8) {
            const away = Math.atan2(reg.x - threat.x, reg.z - threat.z);
            reg.targetX = clamp(reg.x + Math.sin(away) * 20, -MAP_HALF + 14, MAP_HALF - 14);
            reg.targetZ = clamp(reg.z + Math.cos(away) * 20, -MAP_HALF + 14, MAP_HALF - 14);
            reg.order = 'move';
            reg.running = true;
          }
        }

        // Attack order tracking
        if (reg.order === 'attack' && reg.targetEnemyId) {
          const foe = this.regiments.find((f) => f.id === reg.targetEnemyId && f.aliveCount > 0);
          if (!foe || (foe.moraleState === 'routing' && reg.guardMode)) {
            reg.order = 'hold';
            reg.targetEnemyId = null;
          } else {
            const dist = Math.hypot(foe.x - reg.x, foe.z - reg.z);
            const effRange = this._getEffectiveRange(reg);
            if (effRange > 0 && dist <= effRange * 0.94) {
              // Ranged unit in range: stop & aim at target!
              reg.targetX = reg.x;
              reg.targetZ = reg.z;
              reg.targetFacing = Math.atan2(foe.x - reg.x, foe.z - reg.z);
            } else {
              reg.targetX = foe.x;
              reg.targetZ = foe.z;
              reg.targetFacing = Math.atan2(foe.x - reg.x, foe.z - reg.z);
              if (dist < 26 && dist > 7 && !reg.yariWall) {
                reg.running = true;
                reg.wasCharging = true;
                reg.chargeWindowTimer = 3.2;
              }
            }
          }
        }
      }

      // Move regiment center toward targetX, targetZ
      const dx = reg.targetX - reg.x;
      const dz = reg.targetZ - reg.z;
      const distToGoal = Math.hypot(dx, dz);

      let moveSpeed = reg.stats.speed;
      if (reg.yariWall) moveSpeed *= 0.48;
      else if (reg.running) moveSpeed *= 1.38;
      if (reg.inRiver) moveSpeed *= 0.66;
      if (reg.warCryDebuffTimer > 0) moveSpeed *= 0.82;
      if (reg.abilityActiveTimer > 0 && reg.def.ability) {
        if (reg.def.ability.id === 'banzai') moveSpeed *= 1.28;
        if (reg.def.ability.id === 'wedge_charge') moveSpeed *= 1.24;
      }
      if (reg.fatigue > 65) moveSpeed *= 0.84;

      if (distToGoal > 0.45) {
        const moveAng = Math.atan2(dx, dz);
        const step = Math.min(distToGoal, moveSpeed * dt);
        reg.x = clamp(reg.x + Math.sin(moveAng) * step, -MAP_HALF + 8, MAP_HALF - 8);
        reg.z = clamp(reg.z + Math.cos(moveAng) * step, -MAP_HALF + 8, MAP_HALF - 8);

        if (distToGoal > 3.5) {
          reg.facing = lerpAngle(reg.facing, moveAng, Math.min(1, dt * 4.5));
        } else {
          reg.facing = lerpAngle(reg.facing, reg.targetFacing, Math.min(1, dt * 5.2));
        }
        if (distToGoal <= step + 0.2 && reg.order === 'move') {
          reg.order = 'hold';
        }
        // Fatigue buildup when running
        reg.fatigue = clamp(reg.fatigue + (reg.running ? 2.4 : 0.6) * dt, 0, 100);
      } else {
        reg.facing = lerpAngle(reg.facing, reg.targetFacing, Math.min(1, dt * 5.5));
        reg.fatigue = clamp(reg.fatigue - 2.2 * dt, 0, 100);
      }

      // Check melee engagement with nearby enemy regiments
      const engagedEnemy = this._resolveRegimentMelee(reg, dt);

      // Ranged Volley Firing if not locked in melee & not routing
      if (
        !engagedEnemy &&
        reg.def.range > 0 &&
        reg.ammo > 0 &&
        reg.moraleState !== 'routing' &&
        reg.moraleState !== 'shattered'
      ) {
        this._updateRegimentRangedFire(reg, dt);
      }

      // Update individual soldier positions & animations
      let aliveIdx = 0;
      const moving = distToGoal > 0.6;
      reg.soldiers.forEach((s) => {
        if (!s.alive) return;
        const slot = this._computeFormationSlotOffset(reg, aliveIdx++, reg.aliveCount);
        let goalX = reg.x + slot.ox;
        let goalZ = reg.z + slot.oz;

        if (engagedEnemy && reg.moraleState !== 'routing') {
          // Slight melee push & organic skirmish jitter along contact line
          goalX += Math.sin(this.elapsedTime * 3.8 + s.animSeed) * 0.35;
          goalZ += Math.cos(this.elapsedTime * 3.5 + s.animSeed) * 0.35;
        } else if (reg.moraleState === 'routing' || reg.moraleState === 'shattered') {
          // Scattered panic run!
          goalX += Math.sin(s.animSeed * 5) * 2.6;
          goalZ += Math.cos(s.animSeed * 3) * 2.6;
        }

        const followRate = moving || engagedEnemy ? 5.5 : 4.2;
        s.x += (goalX - s.x) * Math.min(1, dt * followRate);
        s.z += (goalZ - s.z) * Math.min(1, dt * followRate);
        s.facing = reg.facing;
        if (s.swingTimer > 0) s.swingTimer = Math.max(0, s.swingTimer - dt);
      });

      this._updateRegimentMarkerPositions(reg);
    }
  }

  _resolveRegimentMelee(reg, dt) {
    if (reg.moraleState === 'shattered') return null;

    let closestFoe = null;
    let minCenterDist = Infinity;

    for (let j = 0; j < this.regiments.length; j++) {
      const foe = this.regiments[j];
      if (foe.team === reg.team || foe.aliveCount <= 0) continue;
      const d = Math.hypot(foe.x - reg.x, foe.z - reg.z);
      const contactRadius = 9.5 + (reg.cols + foe.cols) * 0.36;
      if (d < contactRadius && d < minCenterDist) {
        minCenterDist = d;
        closestFoe = foe;
      }
    }

    if (!closestFoe) return null;

    // Routing troops getting ridden down by non-routing pursuers take heavy chase casualties!
    if (reg.moraleState === 'routing') {
      return closestFoe;
    }

    // Face toward melee opponent if not locked elsewhere
    const angleToFoe = Math.atan2(closestFoe.x - reg.x, closestFoe.z - reg.z);
    if (Math.abs(angleDiff(reg.facing, angleToFoe)) < 1.15) {
      reg.targetFacing = angleToFoe;
    }

    // Determine if our attack hits foe's FRONT, FLANK, or REAR!
    // Vector from foe to us:
    const vecFromFoeToUs = Math.atan2(reg.x - closestFoe.x, reg.z - closestFoe.z);
    const hitAngleOnFoe = Math.abs(angleDiff(vecFromFoeToUs, closestFoe.facing));
    // hitAngleOnFoe ~ 0 means we are directly in front of foe; > 1.25 rad (~72 deg) = FLANK; > 2.18 rad (~125 deg) = REAR!
    const isRearHit = hitAngleOnFoe > 2.18;
    const isFlankHit = !isRearHit && hitAngleOnFoe > 1.22;

    if (isRearHit && closestFoe.moraleState !== 'routing') {
      closestFoe.rearAttackedTimer = 3.0;
    } else if (isFlankHit && closestFoe.moraleState !== 'routing') {
      closestFoe.flankedTimer = 3.0;
    }

    // Calculate melee DPS per second from reg onto closestFoe
    let atk = reg.stats.attack;
    if (reg.generalInspiredTimer > 0) atk += 4;
    if (reg.abilityActiveTimer > 0 && reg.def.ability) {
      if (reg.def.ability.id === 'banzai') atk += 8;
      if (reg.def.ability.id === 'stand_firm') atk += 5;
    }
    if (reg.fatigue > 70) atk *= 0.82;

    // Anti-Cavalry bonus (Yari / Long Yari / Naginata vs Cavalry!)
    if (closestFoe.def.isCavalry || closestFoe.def.isGeneral) {
      atk += reg.def.antiCav || 0;
      if (reg.yariWall && hitAngleOnFoe < 1.1) {
        atk += reg.typeId === 'oda_long_yari' ? 20 : 15;
      }
    }

    // Charge impact bonus!
    if (reg.chargeWindowTimer > 0 && reg.wasCharging) {
      let chargeBonus = reg.stats.charge;
      if (reg.def.isCavalry && reg.inForest) chargeBonus *= 0.6;
      if (reg.abilityActiveTimer > 0 && reg.def.ability) {
        if (reg.def.ability.id === 'banzai') chargeBonus *= 1.8;
        if (reg.def.ability.id === 'wedge_charge') chargeBonus *= 1.55;
      }
      // Charging frontally into an active Yari Wall gets negated and punished!
      if (closestFoe.yariWall && hitAngleOnFoe < 1.05) {
        chargeBonus = 0;
      }
      atk += chargeBonus * 0.75;
    }

    // Uphill / High-ground melee advantage
    const heightDelta = (reg.elevation || 0) - (closestFoe.elevation || 0);
    const heightMult = clamp(1 + heightDelta * 0.045, 0.82, 1.28);
    atk *= heightMult;

    // Defender's effective melee defense & armor
    let foeDef = closestFoe.stats.defense;
    if (closestFoe.yariWall && hitAngleOnFoe < 1.05) {
      foeDef += closestFoe.typeId === 'oda_long_yari' ? 16 : 12;
    }
    if (closestFoe.inRiver) foeDef = Math.max(1, foeDef - 4);
    if (closestFoe.warCryDebuffTimer > 0) foeDef *= 0.65;
    if (isRearHit) foeDef *= 0.22;
    else if (isFlankHit) foeDef *= 0.52;
    if (closestFoe.moraleState === 'routing') foeDef = 1; // Free ride-down on fleeing units!

    const engagedSoldiers = Math.min(reg.aliveCount, Math.max(8, reg.cols * 2));
    const hitProb = clamp(0.36 + (atk - foeDef) * 0.022, 0.11, 0.88);
    const armorMitigation = clamp(1 - closestFoe.stats.armor * 0.055, 0.35, 1.0);
    const rawDamage = engagedSoldiers * hitProb * (14 + atk * 0.65) * armorMitigation * dt;

    this._applyDamageToRegiment(closestFoe, rawDamage, reg, false);

    // Trigger weapon swing animations & occasional steel clash SFX
    if (Math.random() < 0.35) {
      const aliveList = reg.soldiers.filter((s) => s.alive);
      if (aliveList.length) {
        aliveList[Math.floor(Math.random() * aliveList.length)].swingTimer = 0.32;
      }
    }
    if (this.clashSoundCooldown <= 0 && Math.random() < 0.25) {
      const camD = this.camera.position.distanceTo(new THREE.Vector3(reg.x, reg.elevation || 0, reg.z));
      if (camD < 165) {
        audio.playSwordClash();
        this.clashSoundCooldown = 0.38;
      }
    }

    return closestFoe;
  }

  _getEffectiveRange(reg) {
    if (!reg.def.range) return 0;
    const heightBonus = clamp((reg.elevation || 0) * 1.35, -6, 18);
    return reg.def.range + heightBonus;
  }

  _updateRegimentRangedFire(reg, dt) {
    let reloadSpeedMult = 1;
    if (reg.abilityActiveTimer > 0 && reg.def.ability && reg.def.ability.id === 'ranked_fire') {
      reloadSpeedMult = 1.85;
    }
    if (reg.fatigue > 70) reloadSpeedMult *= 0.85;

    reg.reloadTimer -= dt * reloadSpeedMult;
    if (reg.reloadTimer > 0) return;

    const effRange = this._getEffectiveRange(reg);
    let target = null;

    if (reg.targetEnemyId) {
      const candidate = this.regiments.find(
        (f) => f.id === reg.targetEnemyId && f.aliveCount > 0 && !f.hidden
      );
      if (candidate && Math.hypot(candidate.x - reg.x, candidate.z - reg.z) <= effRange) {
        target = candidate;
      }
    }
    if (!target) {
      target = this._findNearestEnemy(reg, effRange, true);
    }
    if (!target) {
      reg.reloadTimer = 0.45;
      return;
    }

    // Matchlock direct line-of-sight check: cannot fire flat through friendly unit standing directly in front at same elevation!
    const isGun = reg.def.category === 'ranged_gun';
    if (isGun) {
      const blocked = this._isGunLineBlockedByAlly(reg, target);
      if (blocked) {
        reg.reloadTimer = 0.65;
        return;
      }
    }

    // Turn slightly toward target & unleash volley!
    const aimAngle = Math.atan2(target.x - reg.x, target.z - reg.z);
    if (Math.abs(angleDiff(reg.facing, aimAngle)) > 0.72) {
      reg.targetFacing = aimAngle;
      reg.reloadTimer = 0.35;
      return;
    }

    reg.ammo = Math.max(0, reg.ammo - 1);
    reg.reloadTimer = reg.def.reloadSec || 3.5;
    reg.hidden = false; // Firing reveals hidden units!

    const isFireArrows =
      !isGun && reg.abilityActiveTimer > 0 && reg.def.ability && reg.def.ability.id === 'fire_arrows';

    if (isGun) {
      audio.playMatchlock();
      this._spawnGunpowderSmoke(reg);
    } else {
      audio.playBowVolley(isFireArrows);
    }

    // Spawn 12-22 visual 3D projectiles from living shooters toward enemy soldiers
    const aliveShooters = reg.soldiers.filter((s) => s.alive);
    const targetSoldiers = target.soldiers.filter((s) => s.alive);
    if (!aliveShooters.length || !targetSoldiers.length) return;

    const volleyCount = Math.min(20, aliveShooters.length);
    const totalMissileDmg =
      aliveShooters.length *
      (reg.def.missileDamage || 16) *
      (isFireArrows ? 1.55 : 1.0) *
      (target.inForest ? 0.65 : 1.0) *
      0.34;
    const dmgPerVisualProj = totalMissileDmg / volleyCount;

    for (let v = 0; v < volleyCount; v++) {
      if (this.projectiles.length >= 440) break;
      const shooter = aliveShooters[Math.floor((v / volleyCount) * aliveShooters.length)];
      const victim = targetSoldiers[Math.floor(Math.random() * targetSoldiers.length)];

      const sx = shooter.x;
      const sz = shooter.z;
      const sy = this.getTerrainHeight(sx, sz) + 1.45;

      const scatter = isGun ? 2.4 : 3.2;
      const tx = victim.x + (Math.random() - 0.5) * scatter;
      const tz = victim.z + (Math.random() - 0.5) * scatter;
      const ty = this.getTerrainHeight(tx, tz) + 1.0;

      const dist = Math.max(6, Math.hypot(tx - sx, tz - sz));
      const speed = isGun ? 115 : 44;
      const flightTime = dist / speed;
      const arcHeight = isGun ? 0.25 : clamp(dist * 0.21, 4, 28);

      this.projectiles.push({
        isGun,
        isFire: isFireArrows,
        sx,
        sy,
        sz,
        tx,
        ty,
        tz,
        age: 0,
        flightTime,
        arcHeight,
        damage: dmgPerVisualProj,
        armorPiercing: reg.def.armorPiercing || 0.25,
        shooterReg: reg,
        targetReg: target
      });
    }
  }

  _isGunLineBlockedByAlly(gunReg, targetReg) {
    const dx = targetReg.x - gunReg.x;
    const dz = targetReg.z - gunReg.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) return false;
    const ux = dx / len;
    const uz = dz / len;
    const gunH = gunReg.elevation || 0;

    for (let i = 0; i < this.regiments.length; i++) {
      const ally = this.regiments[i];
      if (ally.id === gunReg.id || ally.team !== gunReg.team || ally.aliveCount <= 0) continue;
      // If gunners are at least 3.2m higher on a hill, they can shoot right over friendly infantry!
      if (gunH - (ally.elevation || 0) >= 3.2) continue;

      const ax = ally.x - gunReg.x;
      const az = ally.z - gunReg.z;
      const proj = ax * ux + az * uz;
      if (proj > 4 && proj < len - 6) {
        const perp = Math.abs(ax * uz - az * ux);
        if (perp < 7.5) return true;
      }
    }
    return false;
  }

  _spawnGunpowderSmoke(reg) {
    const sinF = Math.sin(reg.facing);
    const cosF = Math.cos(reg.facing);
    for (let i = 0; i < 6; i++) {
      const spread = (i - 2.5) * 2.6;
      const px = reg.x - cosF * spread + sinF * 1.8;
      const pz = reg.z + sinF * spread + cosF * 1.8;
      const py = this.getTerrainHeight(px, pz) + 1.5;

      const geo = new THREE.DodecahedronGeometry(1.15, 0);
      const mat = new THREE.MeshLambertMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.78
      });
      const puff = new THREE.Mesh(geo, mat);
      puff.position.set(px, py, pz);
      this.effectsGroup.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        vx: sinF * 2.2 + (Math.random() - 0.5) * 1.2,
        vy: 1.4 + Math.random() * 0.9,
        vz: cosF * 2.2 + (Math.random() - 0.5) * 1.2,
        age: 0,
        duration: 2.3
      });
    }
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.age >= p.flightTime) {
        // Impact check
        const tgt = p.targetReg;
        if (tgt && tgt.aliveCount > 0) {
          const distCenter = Math.hypot(p.tx - tgt.x, p.tz - tgt.z);
          if (distCenter < 15) {
            const effectiveArmor = tgt.stats.armor * (1 - p.armorPiercing);
            const armorMit = clamp(1 - effectiveArmor * 0.065, 0.25, 1.0);
            this._applyDamageToRegiment(tgt, p.damage * armorMit, p.shooterReg, true);
            if (p.isGun) tgt.underGunfireTimer = 5.5;
            if (p.isFire) tgt.underFireArrowTimer = 5.5;
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  _applyDamageToRegiment(victimReg, damageAmount, attackerReg, isMissile) {
    if (victimReg.aliveCount <= 0 || damageAmount <= 0) return;
    let remaining = damageAmount;

    // Apply damage across living front/random soldiers
    const aliveSoldiers = victimReg.soldiers.filter((s) => s.alive);
    if (!aliveSoldiers.length) return;

    let casualties = 0;
    while (remaining > 0 && aliveSoldiers.length > 0) {
      const idx = isMissile ? Math.floor(Math.random() * aliveSoldiers.length) : 0;
      const soldier = aliveSoldiers[idx];
      if (soldier.hp > remaining) {
        soldier.hp -= remaining;
        remaining = 0;
      } else {
        remaining -= soldier.hp;
        soldier.hp = 0;
        soldier.alive = false;
        aliveSoldiers.splice(idx, 1);
        victimReg.aliveCount--;
        casualties++;
      }
    }

    if (casualties > 0) {
      victimReg.recentLosses += casualties;
      if (attackerReg) attackerReg.kills += casualties;
      this._redrawRegimentBanner(victimReg);

      // Check General slain!
      if (victimReg.aliveCount <= 0 && victimReg.def.isGeneral) {
        if (victimReg.team === 'player' && !this.playerGeneralDead) {
          this.playerGeneralDead = true;
          this.playerGenRecentPenalty = 16;
          audio.playTaiko(1.0, 48);
          this._notifyAdvisor('大凶！我方本陣大將討死！全軍將士士氣劇烈動搖！', 'bad');
        } else if (victimReg.team === 'enemy' && !this.enemyGeneralDead) {
          this.enemyGeneralDead = true;
          this.enemyGenRecentPenalty = 18;
          audio.playHoragai();
          this._notifyAdvisor('敵將討死！！敵方本陣崩潰，全線敵軍士氣大亂！', 'good');
        }
      }

      if (victimReg.aliveCount <= 0) {
        if (victimReg.bannerSprite) victimReg.bannerSprite.visible = false;
        if (victimReg.selectionMesh) victimReg.selectionMesh.visible = false;
        if (victimReg.auraMesh) victimReg.auraMesh.visible = false;
      }
    }
  }

  _updateMoraleAndVictory(dt) {
    const playerGen = this.regiments.find((r) => r.team === 'player' && r.def.isGeneral && r.aliveCount > 0);
    const enemyGen = this.regiments.find((r) => r.team === 'enemy' && r.def.isGeneral && r.aliveCount > 0);

    let playerActive = 0;
    let playerRouting = 0;
    let enemyActive = 0;
    let enemyRouting = 0;

    this.regiments.forEach((reg) => {
      if (reg.aliveCount <= 0) return;

      const lossRatio = 1 - reg.aliveCount / reg.initialSoldiers;
      let m = reg.baseMorale;

      // 1. Casualties & Shock
      m -= lossRatio * 42;
      m -= Math.min(24, (reg.recentLosses / reg.initialSoldiers) * 95);

      // 2. General alive aura vs General killed shock
      const ownGen = reg.team === 'player' ? playerGen : enemyGen;
      if (ownGen) {
        const dGen = Math.hypot(ownGen.x - reg.x, ownGen.z - reg.z);
        if (dGen <= 35) m += 12;
      } else {
        m -= 12;
        m -= reg.team === 'player' ? this.playerGenRecentPenalty : this.enemyGenRecentPenalty;
      }
      if (reg.generalInspiredTimer > 0) m += 18;

      // 3. Siege defender bonus
      if (this.isSiege && reg.team === 'enemy') m += 8;

      // 4. Tactical shocks: Gunfire, Fire Arrows, Monk War Cry, Flanked, Rear-attacked, Fatigue
      if (reg.underGunfireTimer > 0) m -= 14;
      if (reg.underFireArrowTimer > 0) m -= 10;
      if (reg.warCryDebuffTimer > 0) m -= 18;
      if (reg.rearAttackedTimer > 0) m -= 24;
      else if (reg.flankedTimer > 0) m -= 12;
      if (reg.fatigue > 75) m -= 7;

      // 5. Nearby friendly support vs routing contagion
      let allySupport = 0;
      let routingPanic = 0;
      this.regiments.forEach((other) => {
        if (other.id === reg.id || other.team !== reg.team || other.aliveCount <= 0) return;
        const d = Math.hypot(other.x - reg.x, other.z - reg.z);
        if (d < 28) {
          if (other.moraleState === 'routing' || other.moraleState === 'shattered') routingPanic += 6;
          else allySupport += 4;
        }
      });
      m += Math.min(10, allySupport) - Math.min(16, routingPanic);

      // Unbreakable during Banzai!
      if (reg.abilityActiveTimer > 0 && reg.def.ability && reg.def.ability.id === 'banzai') {
        m = Math.max(m, 65);
      }

      reg.morale = Math.round(clamp(m, -10, 120));
      const prevState = reg.moraleState;

      if (prevState === 'shattered') {
        // Never rallies
      } else if (prevState === 'routing') {
        if (reg.aliveCount / reg.initialSoldiers < 0.24) {
          reg.moraleState = 'shattered';
        } else {
          // Can rally if escaped enemies (> 42m away) and morale recovers > 26
          const nearestFoe = this._findNearestEnemy(reg, 42);
          if (!nearestFoe && reg.morale >= 26 && this.phase !== 'chasing') {
            reg.moraleState = 'steady';
            reg.order = 'hold';
            reg.targetX = reg.x;
            reg.targetZ = reg.z;
            this._redrawRegimentBanner(reg);
            if (reg.team === 'player') {
              this._notifyAdvisor(`我軍【${reg.def.shortName}】重整旗鼓，恢復作戰！`, 'good');
            }
          }
        }
      } else {
        if (reg.morale <= 6) {
          reg.moraleState = reg.aliveCount / reg.initialSoldiers < 0.25 ? 'shattered' : 'routing';
          reg.yariWall = false;
          this._redrawRegimentBanner(reg);
          if (reg.team === 'player') {
            audio.playTaiko(0.7, 52);
            this._notifyAdvisor(`恥辱！我軍【${reg.def.shortName}】士氣崩潰，正在舉白旗潰逃！`, 'bad');
          } else {
            this._notifyAdvisor(`敵軍【${reg.def.shortName}】喪膽潰逃！`, 'good');
          }
        } else if (reg.morale <= 20) {
          reg.moraleState = 'wavering';
          if (prevState !== 'wavering') this._redrawRegimentBanner(reg);
        } else {
          reg.moraleState = 'steady';
          if (prevState !== 'steady') this._redrawRegimentBanner(reg);
        }
      }

      if (reg.team === 'player') {
        if (reg.moraleState === 'routing' || reg.moraleState === 'shattered') playerRouting++;
        else playerActive++;
      } else {
        if (reg.moraleState === 'routing' || reg.moraleState === 'shattered') enemyRouting++;
        else enemyActive++;
      }
    });

    // Check Victory / Defeat conditions!
    if (this.phase === 'combat' && !this.decisionOffered) {
      if (enemyActive === 0 && playerActive > 0) {
        this.decisionOffered = true;
        audio.playHoragai();
        const canChase = enemyRouting > 0;
        const summary = this.buildBattleResultSummary(true);
        if (this.callbacks.onBattleDecision) {
          this.paused = true;
          this.callbacks.onBattleDecision(summary, canChase);
        } else {
          this.finishBattle(true);
        }
      } else if (playerActive === 0) {
        this.decisionOffered = true;
        audio.playTaiko(0.95, 45);
        const summary = this.buildBattleResultSummary(false);
        if (this.callbacks.onBattleDecision) {
          this.paused = true;
          this.callbacks.onBattleDecision(summary, false);
        } else {
          this.finishBattle(false);
        }
      }
    } else if (this.phase === 'chasing') {
      // Auto-end chase once all routing enemies are ridden down or fled off map
      if (enemyActive === 0 && enemyRouting === 0) {
        this.finishBattle(true);
      }
    }
  }

  continueChasingRouters() {
    this.phase = 'chasing';
    this.paused = false;
    this._notifyAdvisor('全軍追擊潰兵！派出騎兵斬草除根，減少敵軍殘部逃回戰略地圖！', 'good');
    this._emitHUD();
  }

  finishBattle(forcePlayerWon = null) {
    this.phase = 'ended';
    this.paused = true;
    const playerAliveActive = this.regiments.some(
      (r) => r.team === 'player' && r.aliveCount > 0 && r.moraleState !== 'routing' && r.moraleState !== 'shattered'
    );
    const won = forcePlayerWon !== null ? forcePlayerWon : playerAliveActive;
    const summary = this.buildBattleResultSummary(won);
    if (this.callbacks.onBattleEnded) {
      this.callbacks.onBattleEnded(summary);
    }
    return summary;
  }

  buildBattleResultSummary(playerWon) {
    let playerInitial = 0, playerRemaining = 0, playerKills = 0;
    let enemyInitial = 0, enemyRemaining = 0, enemyKills = 0;

    const playerUnitsAfter = [];
    const enemyUnitsAfter = [];

    this.regiments.forEach((r) => {
      // Shattered units that routed below 20% strength while losing are wiped out
      let survivors = r.aliveCount;
      if (!playerWon && r.team === 'player' && r.moraleState === 'shattered') survivors = 0;
      if (playerWon && r.team === 'enemy' && r.moraleState === 'shattered') survivors = 0;

      const unitData = {
        uid: r.sourceUid || r.id,
        typeId: r.typeId,
        clanId: r.clanId,
        soldiers: survivors,
        maxSoldiers: r.maxSoldiers,
        experience: Math.min(5, r.experience + (r.kills >= 18 ? 1 : 0)),
        stats: { ...r.stats }
      };

      if (r.team === 'player') {
        playerInitial += r.initialSoldiers;
        playerRemaining += survivors;
        playerKills += r.kills;
        if (survivors > 0) playerUnitsAfter.push(unitData);
      } else {
        enemyInitial += r.initialSoldiers;
        enemyRemaining += survivors;
        enemyKills += r.kills;
        if (survivors > 0) enemyUnitsAfter.push(unitData);
      }
    });

    const lossRatio = playerInitial > 0 ? (playerInitial - playerRemaining) / playerInitial : 1;
    let victoryType = playerWon ? '傳奇輝煌大勝！' : '壯烈惜敗';
    if (playerWon) {
      if (lossRatio < 0.18) victoryType = '壓倒性大勝！';
      else if (lossRatio < 0.45) victoryType = '戰術勝利';
      else victoryType = '慘烈險勝';
    } else if (lossRatio > 0.72) {
      victoryType = '全軍潰敗';
    }

    return {
      playerWon,
      victoryType,
      playerInitial,
      playerRemaining,
      playerLost: playerInitial - playerRemaining,
      playerKilled: playerKills,
      enemyInitial,
      enemyRemaining,
      enemyLost: enemyInitial - enemyRemaining,
      enemyKilled: enemyKills,
      playerUnitsAfter,
      enemyUnitsAfter
    };
  }

  _findNearestEnemy(reg, maxDist = Infinity, ignoreHidden = false) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < this.regiments.length; i++) {
      const f = this.regiments[i];
      if (f.team === reg.team || f.aliveCount <= 0) continue;
      if (ignoreHidden && f.hidden) continue;
      const d = Math.hypot(f.x - reg.x, f.z - reg.z);
      if (d <= bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  _updateRegimentMarkerPositions(reg) {
    const y = this.getTerrainHeight(reg.x, reg.z);
    if (reg.bannerSprite) {
      reg.bannerSprite.visible = reg.aliveCount > 0 && !(reg.team === 'enemy' && reg.hidden);
      reg.bannerSprite.position.set(reg.x, y + 6.4, reg.z);
    }
    if (reg.selectionMesh) {
      const selected = this.selectedIds.has(reg.id);
      const rows = Math.ceil(reg.aliveCount / Math.max(1, reg.cols));
      const w = reg.cols * reg.spacingX + 2.4;
      const d = rows * reg.spacingZ + 2.4;
      reg.selectionMesh.visible = reg.aliveCount > 0 && (selected || this.phase === 'deployment');
      reg.selectionMesh.position.set(reg.x, y + 0.32, reg.z);
      reg.selectionMesh.rotation.set(-Math.PI / 2, 0, -reg.facing);
      reg.selectionMesh.scale.set(w, d, 1);
      reg.selectionMesh.material.opacity = selected ? 0.34 : reg.team === 'player' ? 0.12 : 0.0;
    }
    if (reg.auraMesh) {
      reg.auraMesh.visible = reg.aliveCount > 0 && !(reg.team === 'enemy' && reg.hidden);
      reg.auraMesh.position.set(reg.x, y + 0.36, reg.z);
    }
  }

  _updateVisualEffects(dt) {
    // Gunpowder smoke clouds
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.age += dt;
      if (sp.age >= sp.duration) {
        this.effectsGroup.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        sp.mesh.material.dispose();
        this.smokePuffs.splice(i, 1);
      } else {
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        const s = 1 + (sp.age / sp.duration) * 2.4;
        sp.mesh.scale.set(s, s, s);
        sp.mesh.material.opacity = 0.75 * (1 - sp.age / sp.duration);
      }
    }

    // Ability shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.duration) {
        this.effectsGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = sw.age / sw.duration;
        const sc = 1 + t * sw.maxScale;
        sw.mesh.scale.set(sc, 1, sc);
        sw.mesh.material.opacity = 0.85 * (1 - t);
      }
    }

    // Drifting sakura petals / autumn leaves / winter snow
    if (this.seasonalParticles) {
      const arr = this.seasonalParticles.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(this.elapsedTime * 0.6 + i) * 2.2 * dt;
        arr[i + 1] -= 3.2 * dt;
        if (arr[i + 1] < 1) arr[i + 1] = 48;
      }
      this.seasonalParticles.geometry.attributes.position.needsUpdate = true;
    }
  }

  _syncInstancedMeshes() {
    const dummy = new THREE.Object3D();
    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

    const cPrimary = new THREE.Color();
    const cSecondary = new THREE.Color();
    const cSashi = new THREE.Color();
    const cHorse = new THREE.Color();
    const cBlade = new THREE.Color();

    let sCount = 0;
    let spearCount = 0;
    let bladeCount = 0;
    let horseCount = 0;

    for (let r = 0; r < this.regiments.length; r++) {
      const reg = this.regiments[r];
      if (reg.aliveCount <= 0) continue;
      if (reg.team === 'enemy' && reg.hidden) continue; // Hidden enemy ambushers in forest are invisible!

      const isMounted = reg.def.isCavalry || reg.def.isGeneral;
      const isSpear = reg.def.category === 'infantry_spear' || reg.def.isCavalry;
      const isLongYari = reg.typeId === 'oda_long_yari';
      const isRouting = reg.moraleState === 'routing' || reg.moraleState === 'shattered';

      cPrimary.set(reg.clan.color);
      cSecondary.set(reg.def.isMonk ? '#f8fafc' : reg.clan.secondary || '#1c1917');
      if (isRouting) {
        // Flashing white flag sashimono!
        const flash = Math.sin(this.elapsedTime * 11) > 0 ? '#ffffff' : '#cbd5e1';
        cSashi.set(flash);
      } else {
        cSashi.set(reg.clan.color);
      }
      cHorse.set(reg.typeId === 'takeda_fire_cavalry' ? '#451a14' : reg.def.isGeneral ? '#e7e5e4' : '#5c4033');
      cBlade.set(
        reg.def.category === 'ranged_bow'
          ? '#92400e'
          : reg.def.category === 'ranged_gun'
            ? '#334155'
            : '#e2e8f0'
      );

      for (let i = 0; i < reg.soldiers.length; i++) {
        const s = reg.soldiers[i];
        if (!s.alive || sCount >= this.maxSoldiers) continue;

        const groundY = this.getTerrainHeight(s.x, s.z);
        const bob = Math.abs(Math.sin(this.elapsedTime * (reg.running ? 11 : 6) + s.animSeed)) * 0.11;
        const mountLift = isMounted ? 0.98 : 0;

        // 1. Torso
        dummy.position.set(s.x, groundY + 0.72 + mountLift + bob, s.z);
        dummy.rotation.set(0, s.facing, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        this.meshes.torso.setMatrixAt(sCount, dummy.matrix);
        this.meshes.torso.setColorAt(sCount, reg.def.isSamurai || reg.typeId === 'takeda_fire_cavalry' ? cPrimary : cSecondary);

        // 2. Helmet / Jingasa / Monk Cowl
        dummy.position.set(s.x, groundY + 1.44 + mountLift + bob, s.z);
        dummy.scale.set(reg.def.isAshigaru ? 1.15 : 0.95, 1, reg.def.isAshigaru ? 1.15 : 0.95);
        dummy.updateMatrix();
        this.meshes.helmet.setMatrixAt(sCount, dummy.matrix);
        this.meshes.helmet.setColorAt(sCount, reg.def.isMonk ? new THREE.Color('#f1f5f9') : cPrimary);

        // 3. Sashimono Back-Banner
        const sinF = Math.sin(s.facing);
        const cosF = Math.cos(s.facing);
        dummy.position.set(
          s.x - sinF * 0.34,
          groundY + 1.62 + mountLift + bob,
          s.z - cosF * 0.34
        );
        dummy.rotation.set(0, s.facing, 0);
        dummy.scale.set(reg.def.isGeneral ? 1.45 : 1.0, reg.def.isGeneral ? 1.45 : 1.0, 1);
        dummy.updateMatrix();
        this.meshes.sashimono.setMatrixAt(sCount, dummy.matrix);
        this.meshes.sashimono.setColorAt(sCount, cSashi);

        // 4. Mount (Cavalry / General)
        if (isMounted && horseCount < this.maxSoldiers) {
          dummy.position.set(s.x, groundY + 0.56 + bob * 0.7, s.z);
          dummy.rotation.set(0, s.facing, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          this.meshes.horse.setMatrixAt(horseCount, dummy.matrix);
          this.meshes.horse.setColorAt(horseCount, cHorse);
          horseCount++;
        }

        // 5. Weapons (Bristling Yari Spears vs Katanas / Bows / Matchlocks)
        const swing = s.swingTimer > 0 ? Math.sin(s.swingTimer * 22) * 0.55 : 0;
        if (isSpear && spearCount < this.maxSoldiers) {
          const pikeLenScale = isLongYari ? 1.42 : 1.0;
          const forwardPush = reg.yariWall ? (isLongYari ? 2.15 : 1.65) : 0.9;
          const rightX = -cosF;
          const rightZ = sinF;
          dummy.position.set(
            s.x + rightX * 0.34 + sinF * forwardPush,
            groundY + (reg.yariWall ? 0.92 : 1.25) + mountLift,
            s.z + rightZ * 0.34 + cosF * forwardPush
          );
          // Lower pikes horizontally when Yari Wall is active; hold angled upward otherwise!
          const pitch = reg.yariWall ? 0.04 : -0.82 + swing;
          dummy.rotation.set(0, s.facing, 0);
          dummy.rotateX(pitch);
          dummy.scale.set(1, 1, pikeLenScale);
          dummy.updateMatrix();
          this.meshes.spear.setMatrixAt(spearCount, dummy.matrix);
          spearCount++;
        } else if (!isSpear && bladeCount < this.maxSoldiers) {
          const rightX = -cosF;
          const rightZ = sinF;
          dummy.position.set(
            s.x + rightX * 0.36 + sinF * 0.62,
            groundY + 1.02 + mountLift + bob,
            s.z + rightZ * 0.36 + cosF * 0.62
          );
          dummy.rotation.set(0, s.facing, 0);
          dummy.rotateX(-0.45 + swing);
          const wScale = reg.typeId === 'nodachi_samurai' || reg.typeId === 'naginata_monks' ? 1.38 : 1.0;
          dummy.scale.set(1, 1, wScale);
          dummy.updateMatrix();
          this.meshes.blade.setMatrixAt(bladeCount, dummy.matrix);
          this.meshes.blade.setColorAt(bladeCount, cBlade);
          bladeCount++;
        }

        sCount++;
      }
    }

    this.meshes.torso.count = sCount;
    this.meshes.helmet.count = sCount;
    this.meshes.sashimono.count = sCount;
    this.meshes.spear.count = spearCount;
    this.meshes.blade.count = bladeCount;
    this.meshes.horse.count = horseCount;

    ['torso', 'helmet', 'sashimono', 'spear', 'blade', 'horse'].forEach((k) => {
      const m = this.meshes[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });

    // Sync 3D Projectiles (Parabolic Arrows, Flaming Arrows, Musket Tracers)
    const pCount = Math.min(this.projectiles.length, 450);
    const cArrow = new THREE.Color('#d6c7a9');
    const cFire = new THREE.Color('#fb923c');
    const cBullet = new THREE.Color('#fef08a');

    for (let i = 0; i < pCount; i++) {
      const p = this.projectiles[i];
      const t = clamp(p.age / p.flightTime, 0, 1);
      const x = p.sx + (p.tx - p.sx) * t;
      const z = p.sz + (p.tz - p.sz) * t;
      const y = p.sy + (p.ty - p.sy) * t + 4 * p.arcHeight * t * (1 - t);

      // Derivative for exact arrow pitch tangent!
      const tNext = Math.min(1, t + 0.03);
      const nx = p.sx + (p.tx - p.sx) * tNext;
      const nz = p.sz + (p.tz - p.sz) * tNext;
      const ny = p.sy + (p.ty - p.sy) * tNext + 4 * p.arcHeight * tNext * (1 - tNext);

      dummy.position.set(x, y, z);
      dummy.lookAt(nx, ny, nz);
      dummy.scale.set(p.isFire ? 1.8 : 1.0, p.isFire ? 1.8 : 1.0, p.isGun ? 1.5 : 1.0);
      dummy.updateMatrix();
      this.meshes.projectiles.setMatrixAt(i, dummy.matrix);
      this.meshes.projectiles.setColorAt(i, p.isGun ? cBullet : p.isFire ? cFire : cArrow);
    }
    this.meshes.projectiles.count = pCount;
    this.meshes.projectiles.instanceMatrix.needsUpdate = true;
    if (this.meshes.projectiles.instanceColor) this.meshes.projectiles.instanceColor.needsUpdate = true;
  }

  _updateOrderLines() {
    while (this.orderLinesGroup.children.length > 0) {
      const c = this.orderLinesGroup.children.pop();
      c.geometry.dispose();
      c.material.dispose();
    }

    const sel = this.getSelectedRegiments();
    sel.forEach((reg) => {
      if (reg.order !== 'move' && reg.order !== 'attack') return;
      let gx = reg.targetX;
      let gz = reg.targetZ;
      if (reg.order === 'attack' && reg.targetEnemyId) {
        const foe = this.regiments.find((f) => f.id === reg.targetEnemyId && f.aliveCount > 0);
        if (foe) {
          gx = foe.x;
          gz = foe.z;
        }
      }
      const d = Math.hypot(gx - reg.x, gz - reg.z);
      if (d < 2.2) return;

      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const px = reg.x + (gx - reg.x) * t;
        const pz = reg.z + (gz - reg.z) * t;
        const py = this.getTerrainHeight(px, pz) + 0.55 + Math.sin(t * Math.PI) * 1.4;
        pts.push(new THREE.Vector3(px, py, pz));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: reg.order === 'attack' ? 0xef4444 : 0x38bdf8,
        linewidth: 2
      });
      this.orderLinesGroup.add(new THREE.Line(geo, mat));
    });
  }

  // Right-Click + Drag Live 3D Formation Stretching Preview (Shogun 2 Gold Soldier Markers!)
  _renderFormationDragPreview(pStart, pEnd) {
    this._clearFormationPreview();
    const sel = this.getSelectedRegiments();
    if (!sel.length) return;

    const placements = this._calculateStretchedGroupFormation(sel, pStart, pEnd);
    const dotGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.22, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    placements.forEach((pl) => {
      const reg = pl.reg;
      const tempReg = { ...reg, x: pl.x, z: pl.z, facing: pl.facing, cols: pl.cols };
      const count = Math.min(reg.aliveCount, 60);
      // Sample every 1-2 soldier slots for crisp 60fps gold preview dots
      const step = count > 36 ? 2 : 1;
      for (let i = 0; i < count; i += step) {
        const slot = this._computeFormationSlotOffset(tempReg, i, reg.aliveCount);
        const wx = pl.x + slot.ox;
        const wz = pl.z + slot.oz;
        const wy = this.getTerrainHeight(wx, wz) + 0.35;
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(wx, wy, wz);
        this.formationPreviewGroup.add(dot);
      }

      // Facing direction arrow cone in front of each regiment
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 4), arrowMat);
      const ax = pl.x + Math.sin(pl.facing) * 4.5;
      const az = pl.z + Math.cos(pl.facing) * 4.5;
      arrow.position.set(ax, this.getTerrainHeight(ax, az) + 0.9, az);
      arrow.rotation.set(Math.PI / 2, 0, -pl.facing);
      // Rotate cone along (sin f, 0, cos f)
      arrow.lookAt(ax + Math.sin(pl.facing) * 4, arrow.position.y, az + Math.cos(pl.facing) * 4);
      arrow.rotateX(Math.PI / 2);
      this.formationPreviewGroup.add(arrow);
    });
  }

  _clearFormationPreview() {
    while (this.formationPreviewGroup.children.length > 0) {
      const c = this.formationPreviewGroup.children.pop();
      c.geometry.dispose();
      c.material.dispose();
    }
  }

  _calculateStretchedGroupFormation(regs, pStart, pEnd) {
    let lx = pEnd.x - pStart.x;
    let lz = pEnd.z - pStart.z;
    const lineLen = Math.hypot(lx, lz);

    if (lineLen < 3.2) {
      // Simple point click: preserve current relative offsets centered around pEnd
      let cx = 0, cz = 0;
      regs.forEach((r) => {
        cx += r.x;
        cz += r.z;
      });
      cx /= regs.length;
      cz /= regs.length;
      const moveFacing = Math.atan2(pEnd.x - cx, pEnd.z - cz);

      return regs.map((r) => {
        let tx = pEnd.x + (r.x - cx);
        let tz = pEnd.z + (r.z - cz);
        if (this.phase === 'deployment') {
          tx = clamp(tx, -PLAYER_DEPLOY_X_MAX, PLAYER_DEPLOY_X_MAX);
          tz = clamp(tz, PLAYER_DEPLOY_Z_MIN, PLAYER_DEPLOY_Z_MAX);
        } else {
          tx = clamp(tx, -MAP_HALF + 10, MAP_HALF - 10);
          tz = clamp(tz, -MAP_HALF + 10, MAP_HALF - 10);
        }
        return {
          reg: r,
          x: tx,
          z: tz,
          facing: regs.length === 1 && Math.hypot(tx - r.x, tz - r.z) < 2 ? r.facing : moveFacing,
          cols: r.cols
        };
      });
    }

    // Dragged line from pStart (left of formation) to pEnd (right of formation):
    // Right vector = (ux, uz) = (lx/lineLen, lz/lineLen)
    // In our facing convention: right = (-cos f, sin f), forward = (sin f, cos f)
    // Wait: if user drags left-to-right on screen (say -X to +X, ux=+1, uz=0), they expect soldiers to face NORTH (-Z, forward=(0, -1))!
    // Check: if forward = (uz, -ux) -> for ux=+1, uz=0, forward = (0, -1) = -Z!! YES!
    const ux = lx / lineLen;
    const uz = lz / lineLen;
    const fwdX = uz;
    const fwdZ = -ux;
    const facing = Math.atan2(fwdX, fwdZ);

    const n = regs.length;
    const gap = 3.0;
    const usableWidthPerUnit = Math.max(6, (lineLen - gap * (n - 1)) / n);

    return regs.map((r, idx) => {
      const cols = clamp(
        Math.round(usableWidthPerUnit / r.spacingX),
        5,
        Math.min(24, Math.max(5, r.aliveCount))
      );
      const t = n === 1 ? 0.5 : idx / (n - 1);
      let tx = pStart.x + lx * t;
      let tz = pStart.z + lz * t;
      if (this.phase === 'deployment') {
        tx = clamp(tx, -PLAYER_DEPLOY_X_MAX, PLAYER_DEPLOY_X_MAX);
        tz = clamp(tz, PLAYER_DEPLOY_Z_MIN, PLAYER_DEPLOY_Z_MAX);
      } else {
        tx = clamp(tx, -MAP_HALF + 10, MAP_HALF - 10);
        tz = clamp(tz, -MAP_HALF + 10, MAP_HALF - 10);
      }
      return { reg: r, x: tx, z: tz, facing, cols };
    });
  }

  _applyStretchedFormationOrder(pStart, pEnd, runOrder = false) {
    const sel = this.getSelectedRegiments();
    if (!sel.length) return;
    audio.playHyoshigi();

    const placements = this._calculateStretchedGroupFormation(sel, pStart, pEnd);
    placements.forEach((pl) => {
      const r = pl.reg;
      r.cols = pl.cols;
      if (this.phase === 'deployment') {
        // Instant reposition inside deployment zone!
        r.x = pl.x;
        r.z = pl.z;
        r.facing = pl.facing;
        r.targetX = pl.x;
        r.targetZ = pl.z;
        r.targetFacing = pl.facing;
      } else {
        r.order = 'move';
        r.targetEnemyId = null;
        r.targetX = pl.x;
        r.targetZ = pl.z;
        r.targetFacing = pl.facing;
        if (runOrder && !r.yariWall) r.running = true;
      }
    });
    this._emitHUD();
  }

  // Camera & Input Event Handling
  _bindEvents() {
    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('keyup', this._boundKeyUp);
    window.addEventListener('resize', this._boundResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this._boundMouseDown);
    window.addEventListener('mousemove', this._boundMouseMove);
    window.addEventListener('mouseup', this._boundMouseUp);
    dom.addEventListener('wheel', this._boundWheel, { passive: false });
    dom.addEventListener('contextmenu', this._boundContext);
  }

  _unbindEvents() {
    window.removeEventListener('keydown', this._boundKeyDown);
    window.removeEventListener('keyup', this._boundKeyUp);
    window.removeEventListener('resize', this._boundResize);
    window.removeEventListener('mousemove', this._boundMouseMove);
    window.removeEventListener('mouseup', this._boundMouseUp);

    if (this.renderer && this.renderer.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('mousedown', this._boundMouseDown);
      dom.removeEventListener('wheel', this._boundWheel);
      dom.removeEventListener('contextmenu', this._boundContext);
    }
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    this.keys[k] = true;

    if (k === ' ') {
      e.preventDefault();
      this.setSpeed(this.speedMultiplier, !this.paused);
    } else if (k === 'r') {
      this.toggleSelectedOrder('run');
    } else if (k === 'f') {
      this.activateSelectedAbility();
    } else if (k === 'g') {
      this.toggleSelectedOrder('guard');
    } else if (k === 'backspace') {
      this.toggleSelectedOrder('halt');
    } else if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.cinematicFollow = false;
    }
  }

  _onKeyUp(e) {
    this.keys[e.key.toLowerCase()] = false;
  }

  _updateCameraControls(dt) {
    if (this.cinematicFollow) {
      const focusReg =
        this.getSelectedRegiments()[0] ||
        this.regiments.find((r) => r.team === 'player' && r.def.isGeneral && r.aliveCount > 0) ||
        this.regiments.find((r) => r.team === 'player' && r.aliveCount > 0);
      if (focusReg) {
        const y = this.getTerrainHeight(focusReg.x, focusReg.z);
        this.camTarget.lerp(new THREE.Vector3(focusReg.x, y + 2.2, focusReg.z), Math.min(1, dt * 5));
        this.camDist += (24 - this.camDist) * Math.min(1, dt * 4);
        this.camPitch += (0.34 - this.camPitch) * Math.min(1, dt * 4);
        this._updateCameraTransform();
        return;
      }
    }

    const panSpeed = (45 + this.camDist * 0.65) * dt;
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let moved = false;
    if (this.keys['w'] || this.keys['arrowup']) {
      this.camTarget.x += fwdX * panSpeed;
      this.camTarget.z += fwdZ * panSpeed;
      moved = true;
    }
    if (this.keys['s'] || this.keys['arrowdown']) {
      this.camTarget.x -= fwdX * panSpeed;
      this.camTarget.z -= fwdZ * panSpeed;
      moved = true;
    }
    if (this.keys['d'] || this.keys['arrowright']) {
      this.camTarget.x += rightX * panSpeed;
      this.camTarget.z += rightZ * panSpeed;
      moved = true;
    }
    if (this.keys['a'] || this.keys['arrowleft']) {
      this.camTarget.x -= rightX * panSpeed;
      this.camTarget.z -= rightZ * panSpeed;
      moved = true;
    }
    if (this.keys['q']) {
      this.camYaw += 1.45 * dt;
      moved = true;
    }
    if (this.keys['e']) {
      this.camYaw -= 1.45 * dt;
      moved = true;
    }

    if (moved) {
      this.camTarget.x = clamp(this.camTarget.x, -MAP_HALF, MAP_HALF);
      this.camTarget.z = clamp(this.camTarget.z, -MAP_HALF, MAP_HALF);
      this.camTarget.y = this.getTerrainHeight(this.camTarget.x, this.camTarget.z);
      this._updateCameraTransform();
    }
  }

  _updateCameraTransform() {
    if (!this.camera) return;
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    const cx = this.camTarget.x + Math.sin(this.camYaw) * horiz;
    const cz = this.camTarget.z + Math.cos(this.camYaw) * horiz;
    const minGround = this.getTerrainHeight(clamp(cx, -MAP_HALF, MAP_HALF), clamp(cz, -MAP_HALF, MAP_HALF)) + 4.5;
    const cy = Math.max(minGround, this.camTarget.y + vert);

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y + 1.5, this.camTarget.z);
  }

  _screenToTerrain(clientX, clientY) {
    if (!this.renderer || !this.terrainMesh) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    return hits.length > 0 ? hits[0].point : null;
  }

  _pickRegimentAtScreen(clientX, clientY, teamFilter = null) {
    const pt = this._screenToTerrain(clientX, clientY);
    if (!pt) return null;
    let best = null;
    let bestD = 12.5;
    this.regiments.forEach((r) => {
      if (r.aliveCount <= 0) return;
      if (r.team === 'enemy' && r.hidden) return;
      if (teamFilter && r.team !== teamFilter) return;
      const d = Math.hypot(r.x - pt.x, r.z - pt.z);
      const radius = Math.max(7.5, r.cols * 0.72);
      if (d <= radius && d < bestD) {
        bestD = d;
        best = r;
      }
    });
    return best;
  }

  _onMouseDown(e) {
    audio.init();
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      // Middle-drag or Alt+Left-drag orbits camera!
      this.pointerDownMid = { x: e.clientX, y: e.clientY, yaw: this.camYaw, pitch: this.camPitch };
      return;
    }

    if (e.button === 0) {
      this.pointerDownLeft = { x: e.clientX, y: e.clientY, shift: e.shiftKey, time: performance.now() };
      this.isBoxSelecting = false;
    } else if (e.button === 2) {
      const worldPt = this._screenToTerrain(e.clientX, e.clientY);
      this.pointerDownRight = { x: e.clientX, y: e.clientY, time: performance.now() };
      this.rightDragStartWorld = worldPt;
      this.rightDragCurrentWorld = worldPt;
      this.isRightDraggingFormation = false;
    }
  }

  _onMouseMove(e) {
    if (this.pointerDownMid) {
      const dx = e.clientX - this.pointerDownMid.x;
      const dy = e.clientY - this.pointerDownMid.y;
      this.camYaw = this.pointerDownMid.yaw - dx * 0.0065;
      this.camPitch = clamp(this.pointerDownMid.pitch + dy * 0.005, 0.2, 1.32);
      this._updateCameraTransform();
      return;
    }

    if (this.pointerDownLeft) {
      const dx = e.clientX - this.pointerDownLeft.x;
      const dy = e.clientY - this.pointerDownLeft.y;
      if (Math.hypot(dx, dy) > 8) {
        this.isBoxSelecting = true;
        const boxEl = document.getElementById('battle-select-box');
        if (boxEl) {
          boxEl.classList.remove('hidden');
          const left = Math.min(e.clientX, this.pointerDownLeft.x);
          const top = Math.min(e.clientY, this.pointerDownLeft.y);
          boxEl.style.left = `${left}px`;
          boxEl.style.top = `${top}px`;
          boxEl.style.width = `${Math.abs(dx)}px`;
          boxEl.style.height = `${Math.abs(dy)}px`;
        }
      }
    }

    if (this.pointerDownRight && this.rightDragStartWorld) {
      const curPt = this._screenToTerrain(e.clientX, e.clientY);
      if (curPt) {
        this.rightDragCurrentWorld = curPt;
        if (curPt.distanceTo(this.rightDragStartWorld) > 3.4) {
          this.isRightDraggingFormation = true;
          this._renderFormationDragPreview(this.rightDragStartWorld, curPt);
        }
      }
    }
  }

  _onMouseUp(e) {
    if (e.button === 1 || (e.button === 0 && this.pointerDownMid)) {
      this.pointerDownMid = null;
      return;
    }

    if (e.button === 0 && this.pointerDownLeft) {
      const boxEl = document.getElementById('battle-select-box');
      if (boxEl) boxEl.classList.add('hidden');

      if (this.isBoxSelecting) {
        this._completeMarqueeBoxSelection(
          this.pointerDownLeft.x,
          this.pointerDownLeft.y,
          e.clientX,
          e.clientY,
          this.pointerDownLeft.shift
        );
      } else {
        const picked = this._pickRegimentAtScreen(e.clientX, e.clientY, 'player');
        if (picked) {
          const isDouble = this._lastClickId === picked.id && performance.now() - (this._lastClickTime || 0) < 340;
          this._lastClickId = picked.id;
          this._lastClickTime = performance.now();
          this.selectRegimentById(picked.id, e.shiftKey, isDouble);
        } else if (!e.shiftKey) {
          // Keep current selection if clicked HUD, clear if clicked empty terrain
          const rect = this.renderer.domElement.getBoundingClientRect();
          if (e.clientY < rect.bottom - 140) {
            this.selectedIds.clear();
            this.regiments.forEach((r) => this._redrawRegimentBanner(r));
            this._emitHUD();
          }
        }
      }
      this.pointerDownLeft = null;
      this.isBoxSelecting = false;
    }

    if (e.button === 2 && this.pointerDownRight) {
      this._clearFormationPreview();
      const sel = this.getSelectedRegiments();

      if (sel.length > 0) {
        if (this.isRightDraggingFormation && this.rightDragStartWorld && this.rightDragCurrentWorld) {
          this._applyStretchedFormationOrder(this.rightDragStartWorld, this.rightDragCurrentWorld, false);
        } else {
          // Quick Right-Click: check if right-clicked an enemy unit to attack!
          const clickedEnemy =
            this.phase !== 'deployment' ? this._pickRegimentAtScreen(e.clientX, e.clientY, 'enemy') : null;
          if (clickedEnemy) {
            audio.playTaiko(0.65, 80);
            const isDoubleRight =
              this._lastRightEnemyId === clickedEnemy.id && performance.now() - (this._lastRightTime || 0) < 400;
            this._lastRightEnemyId = clickedEnemy.id;
            this._lastRightTime = performance.now();

            sel.forEach((r) => {
              r.order = 'attack';
              r.targetEnemyId = clickedEnemy.id;
              if ((isDoubleRight || r.def.isCavalry) && !r.yariWall) r.running = true;
            });
            this._emitHUD();
          } else if (this.rightDragCurrentWorld) {
            const isDoubleGround = performance.now() - (this._lastRightGroundTime || 0) < 360;
            this._lastRightGroundTime = performance.now();
            this._applyStretchedFormationOrder(this.rightDragCurrentWorld, this.rightDragCurrentWorld, isDoubleGround);
          }
        }
      }

      this.pointerDownRight = null;
      this.isRightDraggingFormation = false;
      this.rightDragStartWorld = null;
      this.rightDragCurrentWorld = null;
    }
  }

  _completeMarqueeBoxSelection(x1, y1, x2, y2, additive) {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const rect = this.renderer.domElement.getBoundingClientRect();

    if (!additive) this.selectedIds.clear();
    let added = false;

    this.regiments.forEach((r) => {
      if (r.team !== 'player' || r.aliveCount <= 0) return;
      const proj = new THREE.Vector3(r.x, this.getTerrainHeight(r.x, r.z) + 1.5, r.z).project(this.camera);
      if (proj.z > 1) return;
      const sx = ((proj.x + 1) * 0.5) * rect.width + rect.left;
      const sy = ((-proj.y + 1) * 0.5) * rect.height + rect.top;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        this.selectedIds.add(r.id);
        added = true;
      }
    });

    if (added) audio.playHyoshigi();
    this.regiments.forEach((r) => this._redrawRegimentBanner(r));
    this._emitHUD();
  }

  _onWheel(e) {
    e.preventDefault();
    this.cinematicFollow = false;
    this.camDist = clamp(this.camDist + e.deltaY * 0.085, 16, 205);
    this._updateCameraTransform();
  }

  // 2D Tactical Minimap Renderer
  _renderMinimap() {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const W = this.minimap.width;
    const H = this.minimap.height;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = this.season === 'winter' ? '#cbd5e1' : this.season === 'autumn' ? '#5c4d32' : '#3b5230';
    ctx.fillRect(0, 0, W, H);

    const toMapX = (wx) => ((wx + MAP_HALF) / (MAP_HALF * 2)) * W;
    const toMapY = (wz) => ((wz + MAP_HALF) / (MAP_HALF * 2)) * H;

    // River or Castle on minimap
    if (!this.isSiege) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let s = -MAP_HALF; s <= MAP_HALF; s += 12) {
        const mx = toMapX(s);
        const my = toMapY(this.getRiverCenterZ(s));
        if (s === -MAP_HALF) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(toMapX(-24), toMapY(-142), (48 / (MAP_HALF * 2)) * W, (32 / (MAP_HALF * 2)) * H);
    }

    // Forest patches
    ctx.fillStyle = 'rgba(20, 83, 45, 0.58)';
    this.forests.forEach((f) => {
      ctx.beginPath();
      ctx.arc(toMapX(f.x), toMapY(f.z), (f.radius / (MAP_HALF * 2)) * W, 0, Math.PI * 2);
      ctx.fill();
    });

    // Deployment box
    if (this.phase === 'deployment') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        toMapX(-PLAYER_DEPLOY_X_MAX),
        toMapY(PLAYER_DEPLOY_Z_MIN),
        ((PLAYER_DEPLOY_X_MAX * 2) / (MAP_HALF * 2)) * W,
        ((PLAYER_DEPLOY_Z_MAX - PLAYER_DEPLOY_Z_MIN) / (MAP_HALF * 2)) * H
      );
    }

    // Regiment blocks
    this.regiments.forEach((r) => {
      if (r.aliveCount <= 0) return;
      if (r.team === 'enemy' && r.hidden) return;
      const mx = toMapX(r.x);
      const my = toMapY(r.z);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(-r.facing);
      const routing = r.moraleState === 'routing' || r.moraleState === 'shattered';
      ctx.fillStyle = routing
        ? '#f8fafc'
        : this.selectedIds.has(r.id)
          ? '#fde047'
          : r.team === 'player'
            ? '#38bdf8'
            : '#ef4444';
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.restore();
    });

    // Camera target reticle
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(toMapX(this.camTarget.x) - 10, toMapY(this.camTarget.z) - 8, 20, 16);
  }

  _notifyAdvisor(msg, tone = 'info') {
    if (this.callbacks.onAdvisor) {
      this.callbacks.onAdvisor(msg, tone);
    }
  }

  _emitHUD() {
    if (!this.callbacks.onHUDUpdate) return;
    let pAlive = 0, eAlive = 0, pPower = 0, ePower = 0;

    const playerCards = [];
    this.regiments.forEach((r) => {
      const routing = r.moraleState === 'routing' || r.moraleState === 'shattered';
      const weight = r.aliveCount * (1 + r.stats.attack * 0.05 + r.stats.armor * 0.04) * (routing ? 0.15 : 1);
      if (r.team === 'player') {
        pAlive += r.aliveCount;
        pPower += weight;
        playerCards.push({
          id: r.id,
          typeId: r.typeId,
          name: r.def.name,
          shortName: r.def.shortName,
          icon: r.def.icon,
          alive: r.aliveCount,
          initial: r.initialSoldiers,
          morale: r.morale,
          moraleState: r.moraleState,
          fatigue: r.fatigue,
          ammo: r.ammo,
          maxAmmo: r.maxAmmo,
          selected: this.selectedIds.has(r.id),
          running: r.running,
          guardMode: r.guardMode,
          skirmishMode: r.skirmishMode,
          yariWall: r.yariWall,
          hidden: r.hidden,
          inForest: r.inForest,
          inRiver: r.inRiver,
          elevation: r.elevation || 0,
          kills: r.kills,
          stats: r.stats,
          ability: r.def.ability,
          abilityActiveTimer: r.abilityActiveTimer,
          abilityCooldownTimer: r.abilityCooldownTimer
        });
      } else {
        eAlive += r.aliveCount;
        ePower += weight;
      }
    });

    const totalPower = Math.max(1, pPower + ePower);
    this.callbacks.onHUDUpdate({
      phase: this.phase,
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      cinematicFollow: this.cinematicFollow,
      playerClan: this.playerClan,
      enemyClan: this.enemyClan,
      playerSoldiers: pAlive,
      enemySoldiers: eAlive,
      playerPowerRatio: clamp(pPower / totalPower, 0.04, 0.96),
      playerCards
    });
  }

  resize() {
    if (!this.renderer || !this.camera || !this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  destroy() {
    this.running = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this._unbindEvents();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.container) {
      this.container.innerHTML = '';
    }
    this.scene = null;
    this.camera = null;
  }
}
