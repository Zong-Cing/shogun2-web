// Authentic Geometric Japanese Clan Kamon (家紋) Renderers for Total War: Shogun 2 Web Edition
import { CLANS } from './data.js';

const DEFAULT_CLAN = CLANS.oda;

/**
 * Resolve high-contrast palette for a clan's circular kamon badge.
 * Uses CLANS[clanId] colors while guaranteeing legibility at 14px..64px.
 */
function getClanPalette(clanId) {
  const clan = CLANS[clanId] || DEFAULT_CLAN;
  const brightPrimary = new Set(['oda', 'mori', 'otomo']);
  const isBrightBg = brightPrimary.has(clan.id);

  return {
    bg: clan.color,
    fg: isBrightBg ? '#1c1917' : '#fafaf9',
    accent: isBrightBg ? '#fef3c7' : '#fde68a',
    rimOuter: '#1c1917',
    rimInner: isBrightBg ? '#1c1917' : '#d4af37',
    darkInk: '#1c1917'
  };
}

/**
 * Compute 5-lobed Oda Mokko (織田木瓜) petal lobe centers around (50, 50).
 */
function getMokkoLobes(centerR = 17.5, count = 5) {
  const lobes = [];
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
    lobes.push({
      angle,
      cx: 50 + Math.cos(angle) * centerR,
      cy: 50 + Math.sin(angle) * centerR
    });
  }
  return lobes;
}

/**
 * Compute vertices of an upright equilateral-like triangle for Hojo Mitsu-uroko.
 */
function getTrianglePoints(cx, topY, width, height) {
  return [
    [cx, topY],
    [cx + width / 2, topY + height],
    [cx - width / 2, topY + height]
  ];
}

/**
 * Compute 4 vertices of a diamond lozenge centered at (cx, cy).
 */
function getDiamondPoints(cx, cy, halfW, halfH) {
  return [
    [cx, cy - halfH],
    [cx + halfW, cy],
    [cx, cy + halfH],
    [cx - halfW, cy]
  ];
}

function pointsToAttr(pts) {
  return pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function buildKatabamiLeafSVG(angleDeg, fg) {
  // Heart-shaped wood sorrel (酢漿草) leaf pointing outward along -Y before rotation
  return `<path d="M0,-6 C-6,-14 -17,-18 -15,-28 C-14,-35 -5,-36 0,-29 C5,-36 14,-35 15,-28 C17,-18 6,-14 0,-6 Z" fill="${fg}" transform="translate(50,50) rotate(${angleDeg})"/>`;
}

function buildCrestSVG(clanId, p) {
  switch (clanId) {
    case 'oda': {
      // 織田木瓜: 5-lobed flower ring with hollowed inner petal & central 5-petal karahana
      const outerCircles = getMokkoLobes(17.5, 5)
        .map(l => `<circle cx="${l.cx.toFixed(2)}" cy="${l.cy.toFixed(2)}" r="15" fill="${p.fg}"/>`)
        .join('');
      const innerCutouts = getMokkoLobes(11, 5)
        .map(l => `<circle cx="${l.cx.toFixed(2)}" cy="${l.cy.toFixed(2)}" r="9.5" fill="${p.bg}"/>`)
        .join('');
      const innerPetals = getMokkoLobes(7.5, 5)
        .map(l => `<circle cx="${l.cx.toFixed(2)}" cy="${l.cy.toFixed(2)}" r="3.8" fill="${p.fg}"/>`)
        .join('');
      return `
        ${outerCircles}
        <circle cx="50" cy="50" r="20" fill="${p.fg}"/>
        ${innerCutouts}
        <circle cx="50" cy="50" r="14" fill="${p.bg}"/>
        ${innerPetals}
        <circle cx="50" cy="50" r="4.2" fill="${p.bg}"/>
        <circle cx="50" cy="50" r="2.2" fill="${p.fg}"/>
      `;
    }

    case 'takeda': {
      // 武田菱: 4 diamond lozenges arranged in a larger diamond
      const diamonds = [
        [50, 34.5],
        [68, 50],
        [50, 65.5],
        [32, 50]
      ];
      return diamonds
        .map(([cx, cy]) =>
          `<polygon points="${pointsToAttr(getDiamondPoints(cx, cy, 14.2, 12.2))}" fill="${p.fg}" stroke="${p.darkInk}" stroke-width="1.6" stroke-linejoin="round"/>`
        )
        .join('');
    }

    case 'uesugi': {
      // 丸に毘 (Uesugi Maru-ni-Bi): bold sacred ring + crisp geometric 「毘」 symbol
      return `
        <circle cx="50" cy="50" r="35" fill="none" stroke="${p.fg}" stroke-width="5.8"/>
        <rect x="33" y="25" width="34" height="15" rx="1.5" fill="none" stroke="${p.fg}" stroke-width="4.2"/>
        <line x1="50" y1="25" x2="50" y2="40" stroke="${p.fg}" stroke-width="3.6"/>
        <line x1="33" y1="32.5" x2="67" y2="32.5" stroke="${p.fg}" stroke-width="3.4"/>
        <line x1="27" y1="47" x2="73" y2="47" stroke="${p.fg}" stroke-width="4.6" stroke-linecap="round"/>
        <path d="M35,51 L35,73 L46,68 M35,60 L46,57" fill="none" stroke="${p.fg}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M54,51 L54,71 C54,73.5 56,74.5 60,74.5 L68,74.5 M54,60 L67,56" fill="none" stroke="${p.fg}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }

    case 'shimazu': {
      // 丸に十の字: bold circle with crisp cross spanning edge-to-edge
      return `
        <circle cx="50" cy="50" r="34" fill="none" stroke="${p.fg}" stroke-width="8.5"/>
        <rect x="44.5" y="16" width="11" height="68" fill="${p.fg}"/>
        <rect x="16" y="44.5" width="68" height="11" fill="${p.fg}"/>
      `;
    }

    case 'ashikaga': {
      // 足利二引両: Shogunate circle with two bold horizontal bars
      return `
        <circle cx="50" cy="50" r="34" fill="none" stroke="${p.fg}" stroke-width="7"/>
        <rect x="18" y="34" width="64" height="10.5" fill="${p.fg}"/>
        <rect x="18" y="55.5" width="64" height="10.5" fill="${p.fg}"/>
      `;
    }

    case 'imagawa': {
      // 今川竪二引両: circle with two bold vertical bars + inner accent frame
      return `
        <circle cx="50" cy="50" r="34" fill="none" stroke="${p.fg}" stroke-width="6.5"/>
        <rect x="34" y="18" width="10.5" height="64" fill="${p.fg}"/>
        <rect x="55.5" y="18" width="10.5" height="64" fill="${p.fg}"/>
        <circle cx="50" cy="50" r="38.5" fill="none" stroke="${p.accent}" stroke-width="1.5" opacity="0.65"/>
      `;
    }

    case 'hojo': {
      // 北條三つ鱗: three dragon-scale triangles in pyramid
      const tris = [
        getTrianglePoints(50, 17, 31, 28),
        getTrianglePoints(33, 50, 31, 28),
        getTrianglePoints(67, 50, 31, 28)
      ];
      return tris
        .map(pts => `<polygon points="${pointsToAttr(pts)}" fill="${p.fg}" stroke="${p.darkInk}" stroke-width="1.4" stroke-linejoin="round"/>`)
        .join('');
    }

    case 'date': {
      // 伊達竹に雀: segmented bamboo wreath + geometric sparrow silhouette
      return `
        <path d="M44,82 C23,78 14,62 15,44 C16,28 28,18 42,16" fill="none" stroke="${p.fg}" stroke-width="5" stroke-linecap="round"/>
        <path d="M56,82 C77,78 86,62 85,44 C84,28 72,18 58,16" fill="none" stroke="${p.fg}" stroke-width="5" stroke-linecap="round"/>
        <line x1="12" y1="53" x2="21" y2="51" stroke="${p.bg}" stroke-width="2.4"/>
        <line x1="16" y1="33" x2="24" y2="37" stroke="${p.bg}" stroke-width="2.4"/>
        <line x1="88" y1="53" x2="79" y2="51" stroke="${p.bg}" stroke-width="2.4"/>
        <line x1="84" y1="33" x2="76" y2="37" stroke="${p.bg}" stroke-width="2.4"/>
        <path d="M42,16 L31,24 L40,24 Z M58,16 L69,24 L60,24 Z" fill="${p.fg}"/>
        <path d="M50,30 L56,42 L73,37 L61,51 L65,64 L50,57 L35,64 L39,51 L27,37 L44,42 Z" fill="${p.fg}"/>
        <circle cx="50" cy="46" r="4" fill="${p.bg}"/>
      `;
    }

    case 'mori': {
      // 一文字三星: one horizontal bar above three stars
      return `
        <circle cx="50" cy="50" r="36" fill="none" stroke="${p.fg}" stroke-width="5"/>
        <rect x="24" y="30" width="52" height="10" rx="2" fill="${p.fg}"/>
        <circle cx="50" cy="54" r="6.8" fill="${p.fg}"/>
        <circle cx="34" cy="69" r="6.8" fill="${p.fg}"/>
        <circle cx="66" cy="69" r="6.8" fill="${p.fg}"/>
      `;
    }

    case 'chosokabe': {
      // 丸に剣片喰 (酢漿草 clover): three heart-shaped clover leaves + three pointed blades
      const blades = [-30, 90, 210]
        .map(deg => `<polygon points="50,24 53.5,42 46.5,42" fill="${p.fg}" transform="rotate(${deg} 50 50)"/>`)
        .join('');
      const leaves = [0, 120, 240].map(deg => buildKatabamiLeafSVG(deg, p.fg)).join('');
      return `
        <circle cx="50" cy="50" r="36" fill="none" stroke="${p.fg}" stroke-width="5"/>
        ${blades}
        ${leaves}
        <circle cx="50" cy="50" r="5" fill="${p.bg}"/>
        <circle cx="50" cy="50" r="2.6" fill="${p.fg}"/>
      `;
    }

    case 'otomo': {
      // 大友抱き杏葉: twin embracing curved apricot/ginkgo leaves + central cross emblem
      return `
        <circle cx="50" cy="50" r="36" fill="none" stroke="${p.fg}" stroke-width="4.5"/>
        <path d="M47,20 C27,25 19,47 26,69 C31,78 41,77 45,67 C37,59 35,44 43,31 Z" fill="${p.fg}"/>
        <path d="M53,20 C73,25 81,47 74,69 C69,78 59,77 55,67 C63,59 65,44 57,31 Z" fill="${p.fg}"/>
        <rect x="47.2" y="38" width="5.6" height="22" rx="1" fill="${p.fg}"/>
        <rect x="41" y="45" width="18" height="5.2" rx="1" fill="${p.fg}"/>
      `;
    }

    case 'ikko':
    default: {
      // 一向一揆 丸に法輪 (8-spoked Buddhist Dharma Wheel)
      const spokes = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const x1 = 50 + Math.cos(a) * 12;
        const y1 = 50 + Math.sin(a) * 12;
        const x2 = 50 + Math.cos(a) * 38;
        const y2 = 50 + Math.sin(a) * 38;
        spokes.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${p.fg}" stroke-width="4.4" stroke-linecap="round"/>`);
      }
      return `
        <circle cx="50" cy="50" r="31" fill="none" stroke="${p.fg}" stroke-width="5.5"/>
        ${spokes.join('')}
        <circle cx="50" cy="50" r="12.5" fill="${p.bg}" stroke="${p.fg}" stroke-width="4.2"/>
        <circle cx="50" cy="50" r="4.5" fill="${p.fg}"/>
      `;
    }
  }
}

/**
 * Render a Japanese Clan Kamon as an inline SVG string.
 * @param {string} clanId - Key in CLANS
 * @param {number} [size=36] - Pixel width and height
 * @returns {string} HTML <svg> string
 */
export function renderClanMonSVG(clanId, size = 36) {
  const clan = CLANS[clanId] || DEFAULT_CLAN;
  const p = getClanPalette(clan.id);
  const gradId = `mon-grad-${clan.id}-${size}`;

  return `<svg class="clan-mon-svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${clan.name}家紋" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="${gradId}" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="${p.bg}" stop-opacity="1"/>
        <stop offset="100%" stop-color="${p.bg}" stop-opacity="0.92"/>
      </radialGradient>
    </defs>
    <circle cx="50" cy="50" r="47" fill="url(#${gradId})" stroke="${p.rimOuter}" stroke-width="3.5"/>
    <circle cx="50" cy="50" r="43.5" fill="none" stroke="${p.rimInner}" stroke-width="2" opacity="0.85"/>
    ${buildCrestSVG(clan.id, p)}
  </svg>`;
}

function strokePolygonCanvas(ctx, pts, fillStyle, strokeStyle, lineWidth) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawCrestCanvas(ctx, clanId, p) {
  switch (clanId) {
    case 'oda': {
      ctx.fillStyle = p.fg;
      for (const l of getMokkoLobes(17.5, 5)) {
        ctx.beginPath();
        ctx.arc(l.cx, l.cy, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(50, 50, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.bg;
      for (const l of getMokkoLobes(11, 5)) {
        ctx.beginPath();
        ctx.arc(l.cx, l.cy, 9.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(50, 50, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.fg;
      for (const l of getMokkoLobes(7.5, 5)) {
        ctx.beginPath();
        ctx.arc(l.cx, l.cy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(50, 50, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.fg;
      ctx.beginPath();
      ctx.arc(50, 50, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'takeda': {
      const diamonds = [
        [50, 34.5],
        [68, 50],
        [50, 65.5],
        [32, 50]
      ];
      for (const [cx, cy] of diamonds) {
        strokePolygonCanvas(ctx, getDiamondPoints(cx, cy, 14.2, 12.2), p.fg, p.darkInk, 1.6);
      }
      break;
    }

    case 'uesugi': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.arc(50, 50, 35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4.2;
      ctx.strokeRect(33, 25, 34, 15);
      ctx.beginPath();
      ctx.lineWidth = 3.6;
      ctx.moveTo(50, 25);
      ctx.lineTo(50, 40);
      ctx.moveTo(33, 32.5);
      ctx.lineTo(67, 32.5);
      ctx.stroke();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(27, 47);
      ctx.lineTo(73, 47);
      ctx.stroke();

      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(35, 51);
      ctx.lineTo(35, 73);
      ctx.lineTo(46, 68);
      ctx.moveTo(35, 60);
      ctx.lineTo(46, 57);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(54, 51);
      ctx.lineTo(54, 71);
      ctx.quadraticCurveTo(54, 74.5, 60, 74.5);
      ctx.lineTo(68, 74.5);
      ctx.moveTo(54, 60);
      ctx.lineTo(67, 56);
      ctx.stroke();
      break;
    }

    case 'shimazu': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(50, 50, 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.fillRect(44.5, 16, 11, 68);
      ctx.fillRect(16, 44.5, 68, 11);
      break;
    }

    case 'ashikaga': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(50, 50, 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.fillRect(18, 34, 64, 10.5);
      ctx.fillRect(18, 55.5, 64, 10.5);
      break;
    }

    case 'imagawa': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(50, 50, 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.fillRect(34, 18, 10.5, 64);
      ctx.fillRect(55.5, 18, 10.5, 64);
      break;
    }

    case 'hojo': {
      const tris = [
        getTrianglePoints(50, 17, 31, 28),
        getTrianglePoints(33, 50, 31, 28),
        getTrianglePoints(67, 50, 31, 28)
      ];
      for (const pts of tris) {
        strokePolygonCanvas(ctx, pts, p.fg, p.darkInk, 1.4);
      }
      break;
    }

    case 'date': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(44, 82);
      ctx.bezierCurveTo(23, 78, 14, 62, 15, 44);
      ctx.bezierCurveTo(16, 28, 28, 18, 42, 16);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(56, 82);
      ctx.bezierCurveTo(77, 78, 86, 62, 85, 44);
      ctx.bezierCurveTo(84, 28, 72, 18, 58, 16);
      ctx.stroke();

      ctx.strokeStyle = p.bg;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(12, 53);
      ctx.lineTo(21, 51);
      ctx.moveTo(16, 33);
      ctx.lineTo(24, 37);
      ctx.moveTo(88, 53);
      ctx.lineTo(79, 51);
      ctx.moveTo(84, 33);
      ctx.lineTo(76, 37);
      ctx.stroke();

      strokePolygonCanvas(ctx, [[42, 16], [31, 24], [40, 24]], p.fg, null, 0);
      strokePolygonCanvas(ctx, [[58, 16], [69, 24], [60, 24]], p.fg, null, 0);
      strokePolygonCanvas(
        ctx,
        [[50, 30], [56, 42], [73, 37], [61, 51], [65, 64], [50, 57], [35, 64], [39, 51], [27, 37], [44, 42]],
        p.fg,
        null,
        0
      );
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(50, 46, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mori': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(50, 50, 36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.fillRect(24, 30, 52, 10);
      for (const [cx, cy] of [[50, 54], [34, 69], [66, 69]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'chosokabe': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(50, 50, 36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      for (const deg of [-30, 90, 210]) {
        ctx.save();
        ctx.translate(50, 50);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(0, -26);
        ctx.lineTo(3.5, -8);
        ctx.lineTo(-3.5, -8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (const deg of [0, 120, 240]) {
        ctx.save();
        ctx.translate(50, 50);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.bezierCurveTo(-6, -14, -17, -18, -15, -28);
        ctx.bezierCurveTo(-14, -35, -5, -36, 0, -29);
        ctx.bezierCurveTo(5, -36, 14, -35, 15, -28);
        ctx.bezierCurveTo(17, -18, 6, -14, 0, -6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(50, 50, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.fg;
      ctx.beginPath();
      ctx.arc(50, 50, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'otomo': {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(50, 50, 36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.beginPath();
      ctx.moveTo(47, 20);
      ctx.bezierCurveTo(27, 25, 19, 47, 26, 69);
      ctx.bezierCurveTo(31, 78, 41, 77, 45, 67);
      ctx.bezierCurveTo(37, 59, 35, 44, 43, 31);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(53, 20);
      ctx.bezierCurveTo(73, 25, 81, 47, 74, 69);
      ctx.bezierCurveTo(69, 78, 59, 77, 55, 67);
      ctx.bezierCurveTo(63, 59, 65, 44, 57, 31);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(47.2, 38, 5.6, 22);
      ctx.fillRect(41, 45, 18, 5.2);
      break;
    }

    case 'ikko':
    default: {
      ctx.strokeStyle = p.fg;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(50, 50, 31, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(50 + Math.cos(a) * 12, 50 + Math.sin(a) * 12);
        ctx.lineTo(50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38);
        ctx.stroke();
      }

      ctx.fillStyle = p.bg;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(50, 50, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.fg;
      ctx.beginPath();
      ctx.arc(50, 50, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/**
 * Draw a circular Japanese Clan Kamon directly onto a 2D Canvas context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} clanId - Key in CLANS
 * @param {number} x - Center X in canvas coordinates
 * @param {number} y - Center Y in canvas coordinates
 * @param {number} radius - Outer radius in pixels
 */
export function drawClanMonCanvas(ctx, clanId, x, y, radius) {
  if (!ctx || !(radius > 0)) return;
  const clan = CLANS[clanId] || DEFAULT_CLAN;
  const p = getClanPalette(clan.id);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius / 50, radius / 50);
  ctx.translate(-50, -50);

  // Base disc & lacquer rings
  ctx.beginPath();
  ctx.arc(50, 50, 47, 0, Math.PI * 2);
  ctx.fillStyle = p.bg;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = p.rimOuter;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(50, 50, 43.5, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.rimInner;
  ctx.stroke();

  drawCrestCanvas(ctx, clan.id, p);
  ctx.restore();
}
