import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_DIR = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
const FONT_FILES = {
  400: path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2'),
  500: path.join(FONT_DIR, 'jetbrains-mono-latin-500-normal.woff2'),
  700: path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'),
  800: path.join(FONT_DIR, 'jetbrains-mono-latin-800-normal.woff2'),
};

// Paleta marrom editorial (espresso, cacau, caramelo e pergaminho — zero vermelho)
const THEMES = {
  light: {
    name: 'light',
    card: '#FAF5EE',
    surface: '#F2E9DD',
    surfaceSoft: '#F6EFE6',
    border: '#DFD0BC',
    divider: '#E8DCCB',
    text: '#241710',
    muted: '#7A6352',
    levels: ['#ECE2D5', '#DCC2A4', '#B98A5C', '#7F522B', '#4A2C16'],
    // 7 tons de marrom (claro -> escuro) para leitura facial no modo claro
    avatarShades: ['#EBD7C1', '#DAB997', '#C29468', '#A16E42', '#7B4E29', '#563319', '#321C0D'],
    badgeBg: '#EDE0CF',
    badgeBorder: '#D8C3A8',
    chipBg: '#EFE5D7',
    highlightStroke: '#2F1B0E',
    blockStroke: 'rgba(36, 23, 16, 0.14)',
    sweepFill: '#FFF9F0',
  },
  dark: {
    name: 'dark',
    card: '#140F0B',
    surface: '#1D1510',
    surfaceSoft: '#19120D',
    border: '#36281E',
    divider: '#281E16',
    text: '#F6EFE6',
    muted: '#AE9681',
    levels: ['#211812', '#472E1B', '#784D28', '#B87E46', '#E4B278'],
    // 7 tons invertidos (escuro -> claro quente) para leitura facial no modo escuro
    avatarShades: ['#332115', '#52341F', '#734A2B', '#98663B', '#BD8652', '#DAA974', '#F0CFA4'],
    badgeBg: '#281D15',
    badgeBorder: '#463223',
    chipBg: '#241A13',
    highlightStroke: '#F6EFE6',
    blockStroke: 'rgba(246, 239, 230, 0.14)',
    sweepFill: '#FFEBD2',
  },
};

const FONT_FAMILY = "'JetBrains Mono', monospace";
const LOOP_DUR = 12; // 10–14s: build -> hold -> clear -> build again

// Matriz 5x7 em pixel-art para o nome no cabeçalho (A-Z, 0-9, espaço)
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const SIMPLE_ICON_MAP = {
  Java: simpleIcons.siOpenjdk,
  'Spring Boot': simpleIcons.siSpringboot,
  Python: simpleIcons.siPython,
  TypeScript: simpleIcons.siTypescript,
  React: simpleIcons.siReact,
  'Next.js': simpleIcons.siNextdotjs,
  'Node.js': simpleIcons.siNodedotjs,
  FastAPI: simpleIcons.siFastapi,
  PostgreSQL: simpleIcons.siPostgresql,
  MongoDB: simpleIcons.siMongodb,
  Firebase: simpleIcons.siFirebase,
  Selenium: simpleIcons.siSelenium,
  Docker: simpleIcons.siDocker,
  'GitHub Actions': simpleIcons.siGithubactions,
  'JUnit 5': simpleIcons.siJunit5,
  Git: simpleIcons.siGit,
  github: simpleIcons.siGithub,
};

// Ícones de linha simples para logotipos ausentes no simple-icons
const LINE_ICONS = {
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="COLOR" stroke-width="1.8"/><line x1="8" y1="10.5" x2="8" y2="16.5" stroke="COLOR" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="7.4" r="1.15" fill="COLOR"/><path d="M12 16.5v-3.2a2.2 2.2 0 0 1 4.4 0v3.2" fill="none" stroke="COLOR" stroke-width="1.9" stroke-linecap="round"/><line x1="12" y1="10.5" x2="12" y2="16.5" stroke="COLOR" stroke-width="1.9" stroke-linecap="round"/>',
  portfolio:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="COLOR" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5" fill="none" stroke="COLOR" stroke-width="1.6"/><line x1="3.8" y1="9.2" x2="20.2" y2="9.2" stroke="COLOR" stroke-width="1.5"/><line x1="3.8" y1="14.8" x2="20.2" y2="14.8" stroke="COLOR" stroke-width="1.5"/>',
  email:
    '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="COLOR" stroke-width="1.8"/><path d="M3.8 6.5 12 12.6l8.2-6.1" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" fill="none" stroke="COLOR" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="10.5" r="2.2" fill="COLOR"/>',
  arrowUpRight:
    '<line x1="7" y1="17" x2="17" y2="7" stroke="COLOR" stroke-width="2" stroke-linecap="round"/><polyline points="9,7 17,7 17,15" fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  fallback:
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="COLOR" stroke-width="1.8"/><path d="M8.5 9.5 6.5 12l2 2.5M15.5 9.5l2 2.5-2 2.5" fill="none" stroke="COLOR" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
};

function renderIcon(name, x, y, size, color) {
  const si = SIMPLE_ICON_MAP[name];
  if (si) {
    return `<g transform="translate(${r1(x)},${r1(y)}) scale(${(size / 24).toFixed(4)})"><path d="${si.path}" fill="${color}"/></g>`;
  }
  const line = LINE_ICONS[name] ?? LINE_ICONS.fallback;
  return `<g transform="translate(${r1(x)},${r1(y)}) scale(${(size / 24).toFixed(4)})">${line.replaceAll('COLOR', color)}</g>`;
}

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function unesc(str) {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function r1(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

function shortHash(text) {
  return createHash('sha256').update(text).digest('hex').slice(0, 7);
}

function formatLinkHint(url) {
  if (url.startsWith('mailto:')) return url.replace('mailto:', '');
  return url
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/^linkedin\.com\//, '')
    .replace(/\/$/, '');
}

function wrapText(text, maxChars, maxLines = 3) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  const used = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(used).join(' ');
  if (remaining) {
    if (remaining.length <= maxChars) {
      lines.push(remaining);
    } else {
      lines.push(`${remaining.slice(0, maxChars - 1).trimEnd()}…`);
    }
  } else if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

const MONTH_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function fmtDateShort(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTH_PT[m - 1].toLowerCase()} ${y}`;
}

function formatNumber(n) {
  return new Intl.NumberFormat('pt-BR').format(n);
}

function computeStreaks(days) {
  if (!days.length) {
    return {
      total: 0,
      longest: { length: 0, start: '', end: '', indices: new Set() },
      current: { length: 0, start: '', end: '' },
    };
  }

  let total = 0;
  let bestLen = 0;
  let bestStart = 0;
  let bestEnd = 0;
  let runLen = 0;
  let runStart = 0;

  for (let i = 0; i < days.length; i++) {
    const count = days[i].contributionCount ?? 0;
    total += count;
    if (count > 0) {
      if (runLen === 0) runStart = i;
      runLen += 1;
      if (runLen > bestLen) {
        bestLen = runLen;
        bestStart = runStart;
        bestEnd = i;
      }
    } else {
      runLen = 0;
    }
  }

  const longestIndices = new Set();
  if (bestLen > 0) {
    for (let i = bestStart; i <= bestEnd; i++) longestIndices.add(days[i].date);
  }

  let endIdx = days.length - 1;
  if ((days[endIdx]?.contributionCount ?? 0) === 0 && endIdx > 0 && (days[endIdx - 1]?.contributionCount ?? 0) > 0) {
    endIdx -= 1;
  }
  let curLen = 0;
  let curStart = endIdx;
  for (let i = endIdx; i >= 0; i--) {
    if ((days[i].contributionCount ?? 0) > 0) {
      curLen += 1;
      curStart = i;
    } else {
      break;
    }
  }

  return {
    total,
    longest: {
      length: bestLen,
      start: bestLen ? days[bestStart].date : '',
      end: bestLen ? days[bestEnd].date : '',
      indices: longestIndices,
    },
    current: {
      length: curLen,
      start: curLen ? days[curStart].date : '',
      end: curLen ? days[endIdx].date : '',
    },
  };
}

function levelFromDay(day, maxCount) {
  if (day.contributionLevel) {
    switch (day.contributionLevel) {
      case 'FOURTH_QUARTILE': return 4;
      case 'THIRD_QUARTILE': return 3;
      case 'SECOND_QUARTILE': return 2;
      case 'FIRST_QUARTILE': return 1;
      default: return 0;
    }
  }
  const c = day.contributionCount ?? 0;
  if (c <= 0) return 0;
  const ratio = c / Math.max(1, maxCount);
  if (ratio > 0.72) return 4;
  if (ratio > 0.48) return 3;
  if (ratio > 0.24) return 2;
  return 1;
}

function buildSampleData() {
  const rng = createRng(20261221);
  const weeks = [];
  const today = new Date('2026-12-21T12:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  const cur = new Date(start);
  let weekDays = [];
  let idx = 0;
  while (cur <= today) {
    const iso = cur.toISOString().slice(0, 10);
    const dow = cur.getUTCDay();
    const isLongest = idx >= 210 && idx <= 232;
    const isCurrent = idx >= 352;
    let count = 0;
    if (isLongest) {
      count = 2 + Math.floor(rng() * 8);
    } else if (isCurrent) {
      count = 1 + Math.floor(rng() * 6);
    } else {
      const activeProb = dow === 0 || dow === 6 ? 0.32 : 0.62;
      if (rng() < activeProb) {
        count = 1 + Math.floor(Math.pow(rng(), 1.4) * 11);
      }
    }
    const level =
      count === 0 ? 'NONE' : count <= 2 ? 'FIRST_QUARTILE' : count <= 5 ? 'SECOND_QUARTILE' : count <= 8 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';
    weekDays.push({ date: iso, contributionCount: count, contributionLevel: level });
    if (weekDays.length === 7) {
      weeks.push({ contributionDays: weekDays });
      weekDays = [];
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
    idx += 1;
  }
  if (weekDays.length) weeks.push({ contributionDays: weekDays });

  const total = weeks.flatMap((w) => w.contributionDays).reduce((s, d) => s + d.contributionCount, 0);
  return {
    sample: true,
    stats: {
      commits: 642,
      prs: 28,
      issues: 11,
      stars: 19,
      repos: 34,
    },
    totalContributions: total,
    languages: [
      { name: 'Java', size: 32 },
      { name: 'TypeScript', size: 28 },
      { name: 'Python', size: 21 },
      { name: 'JavaScript', size: 12 },
      { name: 'HTML/CSS', size: 7 },
    ],
    calendar: {
      totalContributions: total,
      weeks,
    },
  };
}

// Processa profile/avatar.jpg com sharp em grade 40x40 de 7 tons de marrom (fundo vazio quando liso)
async function buildAvatarGrid(avatarRelPath, crop = null) {
  const fullPath = path.join(ROOT, avatarRelPath);
  const size = 40;

  if (!existsSync(fullPath)) {
    console.log(`Aviso: "${avatarRelPath}" não encontrado. Usando silhueta 40x40 de exemplo até você adicionar sua foto.`);
    const grid = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) {
        const nx = (x - 19.5) / 10.6;
        const nyHead = (y - 13.8) / 9.2;
        const headDist = nx * nx + nyHead * nyHead;
        const nyBody = (y - 38.5) / 14.2;
        const nxBody = (x - 19.5) / 16.5;
        const bodyDist = nxBody * nxBody + nyBody * nyBody;
        if (headDist <= 1) {
          const shade = Math.max(0, Math.min(6, Math.round(5.4 - (nx * 1.45 + nyHead * 0.95 + Math.sqrt(headDist) * 2.25))));
          const leftEye = Math.abs(x - 15.6) < 1.25 && Math.abs(y - 13.1) < 1.05;
          const rightEye = Math.abs(x - 23.4) < 1.25 && Math.abs(y - 13.1) < 1.05;
          row.push(leftEye || rightEye ? 6 : shade);
        } else if (bodyDist <= 1 && y >= 24) {
          const shade = Math.max(0, Math.min(6, Math.round(4.5 - nxBody * 1.5 - (y - 24) * 0.08)));
          row.push(shade);
        } else {
          row.push(-1);
        }
      }
      grid.push(row);
    }
    return { grid, isPlaceholder: true };
  }

  let img = sharp(fullPath).rotate();
  if (crop) {
    const meta = await img.metadata();
    const mw = meta.width ?? 460;
    const mh = meta.height ?? 460;
    const left = Math.max(0, Math.round(crop.left <= 1 ? crop.left * mw : crop.left));
    const top = Math.max(0, Math.round(crop.top <= 1 ? crop.top * mh : crop.top));
    const width = Math.max(1, Math.min(mw - left, Math.round(crop.width <= 1 ? crop.width * mw : crop.width)));
    const height = Math.max(1, Math.min(mh - top, Math.round(crop.height <= 1 ? crop.height * mh : crop.height)));
    img = img.extract({ left, top, width, height });
  }

  const { data, info } = await img
    .resize(size, size, { fit: 'cover', position: 'attention' })
    .normalise({ lower: 2, upper: 98 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ch = info.channels;
  const px = (x, y) => {
    const i = (y * size + x) * ch;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };

  // Analisa as bordas para só remover fundo quando ele for realmente liso (baixa variância)
  const borderR = [];
  const borderG = [];
  const borderB = [];
  let transparentBorderCount = 0;
  for (let i = 0; i < size; i++) {
    for (const [bx, by] of [
      [i, 0],
      [i, size - 1],
      [0, i],
      [size - 1, i],
    ]) {
      const [rr, gg, bb, aa] = px(bx, by);
      if (aa <= 128) {
        transparentBorderCount += 1;
      } else {
        borderR.push(rr);
        borderG.push(gg);
        borderB.push(bb);
      }
    }
  }
  const med = (arr) => {
    if (!arr.length) return 245;
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const bgR = med(borderR);
  const bgG = med(borderG);
  const bgB = med(borderB);

  const distToBg = (rr, gg, bb) =>
    Math.sqrt((rr - bgR) ** 2 + (gg - bgG) ** 2 + (bb - bgB) ** 2);

  const borderDists = [];
  for (let i = 0; i < borderR.length; i++) {
    borderDists.push(distToBg(borderR[i], borderG[i], borderB[i]));
  }
  const avgBorderDist = borderDists.length
    ? borderDists.reduce((s, v) => s + v, 0) / borderDists.length
    : 0;
  const hasPlainBg = transparentBorderCount > 10 || avgBorderDist < 22;

  const isBg = Array.from({ length: size }, () => Array(size).fill(false));
  if (hasPlainBg) {
    const queue = [];
    const bgThreshold = 34;
    const pushIfBg = (x, y) => {
      if (x < 0 || y < 0 || x >= size || y >= size || isBg[y][x]) return;
      const [rr, gg, bb, aa] = px(x, y);
      if (aa < 96 || distToBg(rr, gg, bb) < bgThreshold) {
        isBg[y][x] = true;
        queue.push([x, y]);
      }
    };
    for (let i = 0; i < size; i++) {
      pushIfBg(i, 0);
      pushIfBg(i, size - 1);
      pushIfBg(0, i);
      pushIfBg(size - 1, i);
    }
    while (queue.length) {
      const [cx, cy] = queue.shift();
      pushIfBg(cx + 1, cy);
      pushIfBg(cx - 1, cy);
      pushIfBg(cx, cy + 1);
      pushIfBg(cx, cy - 1);
    }
  } else {
    // Mesmo em fundo complexo, respeita eventuais pixels transparentes
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (px(x, y)[3] < 96) isBg[y][x] = true;
      }
    }
  }

  const fgLums = [];
  const lumGrid = Array.from({ length: size }, () => Array(size).fill(null));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isBg[y][x]) continue;
      const [rr, gg, bb, aa] = px(x, y);
      if (aa < 96) continue;
      const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      lumGrid[y][x] = lum;
      fgLums.push(lum);
    }
  }
  fgLums.sort((a, b) => a - b);
  const lo = fgLums[Math.floor(fgLums.length * 0.03)] ?? 0;
  const hi = fgLums[Math.floor(fgLums.length * 0.97)] ?? 255;
  const span = Math.max(1, hi - lo);

  const grid = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const lum = lumGrid[y][x];
      if (lum === null) return -1;
      const norm = Math.max(0, Math.min(1, (lum - lo) / span));
      // Leve curva gamma para preservar detalhes do rosto nas sombras
      const curved = Math.pow(norm, 0.88);
      return Math.min(6, Math.floor((1 - curved) * 7));
    }),
  );
  return { grid, isPlaceholder: false };
}

const rawFonts = {};
async function loadFonts() {
  for (const w of [400, 500, 700, 800]) {
    rawFonts[w] = await readFile(FONT_FILES[w]);
  }
}

async function buildFontFaceCss(svgBody) {
  const textChunks = [...svgBody.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)];
  const charsByWeight = {
    400: new Set([' ']),
    500: new Set([' ']),
    700: new Set([' ']),
    800: new Set([' ']),
  };

  for (const [, attrs, inner] of textChunks) {
    const clean = unesc(inner.replace(/<[^>]+>/g, ''));
    const weightMatch = attrs.match(/font-weight="(\d+)"/);
    const rawW = weightMatch ? Number(weightMatch[1]) : 400;
    const w = rawW >= 800 ? 800 : rawW >= 600 ? 700 : rawW >= 500 ? 500 : 400;
    for (const ch of clean) charsByWeight[w].add(ch);
  }

  const rules = [];
  for (const weight of [400, 500, 700, 800]) {
    const set = charsByWeight[weight];
    if (set.size <= 1) continue;
    const text = [...set].join('');
    const subset = await subsetFont(rawFonts[weight], text, { targetFormat: 'woff2' });
    const b64 = Buffer.from(subset).toString('base64');
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};font-display:swap;src:url('data:font/woff2;base64,${b64}') format('woff2');}`,
    );
  }
  return rules.join('');
}

function cornerTicks(W, H, theme, inset = 11) {
  const s = 4;
  return `<g opacity="0.72">
    <rect x="${inset}" y="${inset}" width="${s}" height="${s}" rx="1" fill="${theme.levels[2]}"/>
    <rect x="${W - inset - s}" y="${inset}" width="${s}" height="${s}" rx="1" fill="${theme.levels[2]}"/>
    <rect x="${inset}" y="${H - inset - s}" width="${s}" height="${s}" rx="1" fill="${theme.levels[2]}"/>
    <rect x="${W - inset - s}" y="${H - inset - s}" width="${s}" height="${s}" rx="1" fill="${theme.levels[2]}"/>
  </g>`;
}

function sampleBadge(x, y, theme) {
  return `<g>
    <rect x="${r1(x)}" y="${r1(y)}" width="96" height="23" rx="4.5" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" stroke-width="1"/>
    <rect x="${r1(x + 8)}" y="${r1(y + 8.5)}" width="6" height="6" rx="1.5" fill="${theme.levels[3]}"/>
    <text x="${r1(x + 20)}" y="${r1(y + 12)}" font-family="${FONT_FAMILY}" font-size="9.5" font-weight="700" letter-spacing="0.3" fill="${theme.muted}" dominant-baseline="middle">Sample data</text>
  </g>`;
}

function sectionTitle(x, y, label, theme, rightText = '') {
  const right = rightText
    ? `<text x="${x === 28 ? 602 : 1242}" y="${y + 11}" font-size="11.5" font-weight="500" letter-spacing="0.3" fill="${theme.muted}" text-anchor="end">${esc(rightText)}</text>`
    : '';
  return `<g>
    <rect x="${x}" y="${y + 1}" width="11" height="11" rx="2.5" fill="${theme.levels[3]}"/>
    <rect x="${x + 14}" y="${y + 3}" width="7" height="7" rx="1.6" fill="${theme.levels[2]}"/>
    <text x="${x + 30}" y="${y + 11.5}" font-size="13.5" font-weight="800" letter-spacing="1.4" fill="${theme.text}">${esc(label)}</text>
    ${right}
  </g>`;
}

function cardLegend(x, y, theme) {
  const squares = theme.levels
    .map(
      (c, i) =>
        `<rect x="${r1(x + 42 + i * 14)}" y="${r1(y)}" width="11" height="11" rx="2.2" fill="${c}" stroke="${theme.border}" stroke-width="0.7"/>`,
    )
    .join('');
  return `<g>
    <text x="${r1(x)}" y="${r1(y + 9)}" font-family="${FONT_FAMILY}" font-size="10" font-weight="500" fill="${theme.muted}">Menos</text>
    ${squares}
    <text x="${r1(x + 42 + 5 * 14 + 3)}" y="${r1(y + 9)}" font-family="${FONT_FAMILY}" font-size="10" font-weight="500" fill="${theme.muted}">Mais</text>
  </g>`;
}

async function wrapSvg({ width, height, title, desc, theme, styles, body, showCorners = true }) {
  const fontCss = await buildFontFaceCss(body);
  const reducedMotion = `@media (prefers-reduced-motion:reduce){*{animation:none !important;}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <desc>${esc(desc)}</desc>
  <style>${fontCss}
    svg{font-family:${FONT_FAMILY};text-rendering:geometricPrecision;}
    ${styles}
    ${reducedMotion}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${showCorners ? cornerTicks(width, height, theme) : ''}
  ${body}
</svg>
`;
}

// ============================================================
// CARD 1 — HEADER (1280 x 420)
// ============================================================
async function renderHeader(config, avatar, theme) {
  const W = 1280;
  const H = 420;
  const rng = createRng(1337);
  const parts = [];

  // Moldura dupla refinada para o retrato 40x40
  const frameX = 36;
  const frameY = 36;
  const frameSize = 348;
  parts.push(`<rect x="${frameX}" y="${frameY}" width="${frameSize}" height="${frameSize}" rx="11" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>`);
  parts.push(`<rect x="${frameX + 4}" y="${frameY + 4}" width="${frameSize - 8}" height="${frameSize - 8}" rx="8" fill="${theme.surfaceSoft}" stroke="${theme.divider}" stroke-width="0.9"/>`);

  const cellA = 7;
  const gapA = 1.4;
  const avTotal = 40 * (cellA + gapA) - gapA;
  const startAX = frameX + (frameSize - avTotal) / 2;
  const startAY = frameY + (frameSize - avTotal) / 2;

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shadeIdx = avatar.grid[y][x];
      const cx = startAX + x * (cellA + gapA);
      const cy = startAY + y * (cellA + gapA);
      if (shadeIdx < 0) {
        parts.push(`<rect x="${r1(cx)}" y="${r1(cy)}" width="${cellA}" height="${cellA}" rx="1.6" fill="${theme.levels[0]}"/>`);
      } else {
        const mapped = theme.name === 'dark' ? 6 - shadeIdx : shadeIdx;
        const fill = theme.avatarShades[mapped];
        const delay = (((x + y) / 78) * 1.35).toFixed(2);
        parts.push(`<rect class="av-sq" style="animation-delay:${delay}s" x="${r1(cx)}" y="${r1(cy)}" width="${cellA}" height="${cellA}" rx="1.6" fill="${fill}"/>`);
      }
    }
  }

  // Grade 35x11 à direita com fonte pixel 5x7 para "KAUAN"
  const name = (config.headerName || 'KAUAN').toUpperCase();
  const cols = 35;
  const rows = 11;
  const cell = 18;
  const gap = 5;
  const gridX = 432;
  const gridY = 42;
  const nameWidth = name.length * 6 - 1;
  const padX = Math.max(0, Math.floor((cols - nameWidth) / 2));
  const padY = 2;

  const isLetter = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let i = 0; i < name.length; i++) {
    const glyph = PIXEL_FONT_5X7[name[i]] ?? PIXEL_FONT_5X7[' '];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === '1') {
          const cx = padX + i * 6 + gx;
          const cy = padY + gy;
          if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) isLetter[cy][cx] = true;
        }
      }
    }
  }

  const gridW = cols * (cell + gap) - gap;
  const gridH = rows * (cell + gap) - gap;

  parts.push(`<defs><clipPath id="name-clip"><rect x="${gridX}" y="${gridY}" width="${gridW}" height="${gridH}" rx="4"/></clipPath></defs>`);
  parts.push(`<g clip-path="url(#name-clip)">`);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = gridX + c * (cell + gap);
      const cy = gridY + r * (cell + gap);
      const randLevel = rng() < 0.56 ? 0 : rng() < 0.86 ? 1 : 2;
      const delay = ((c / cols) * 1.45 + r * 0.025).toFixed(2);
      if (isLetter[r][c]) {
        const finalFill = theme.levels[r % 2 === 0 ? 4 : 3];
        parts.push(
          `<rect class="nm-on" style="animation-delay:${delay}s" x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="3.8" fill="${finalFill}" stroke="${theme.blockStroke}" stroke-width="0.6"/>`,
        );
      } else {
        parts.push(
          `<rect class="nm-bg" style="animation-delay:${(rng() * 0.9).toFixed(2)}s" x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="3.8" fill="${theme.levels[randLevel]}"/>`,
        );
      }
    }
  }

  parts.push(
    `<rect class="nm-sweep" x="${gridX - 180}" y="${gridY}" width="150" height="${gridH}" fill="${theme.sweepFill}" opacity="0"/>`,
  );
  parts.push(`</g>`);

  // Filete separador quente sob a grade
  parts.push(`<rect x="${gridX}" y="302" width="${gridW}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  // Cargo e localização com tipografia refinada
  parts.push(`<text x="${gridX}" y="335" font-size="16" font-weight="700" letter-spacing="-0.15" fill="${theme.text}">${esc(config.role)}</text>`);
  parts.push(renderIcon('pin', gridX, 355, 17, theme.levels[3]));
  parts.push(`<text x="${gridX + 24}" y="368.5" font-size="13.5" font-weight="500" fill="${theme.muted}">${esc(config.location)}  ·  @${esc(config.username)}</text>`);
  parts.push(cardLegend(gridX + gridW - 140, 359, theme));

  const styles = `
    .av-sq{animation:avPop ${LOOP_DUR}s ease-in-out infinite;}
    .nm-on{animation:nmLight ${LOOP_DUR}s ease-in-out infinite;}
    .nm-bg{animation:nmBg ${LOOP_DUR}s ease-in-out infinite;}
    .nm-sweep{animation:nmSweep ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes avPop{
      0%,64%{opacity:1;}
      70%{opacity:0.08;}
      76%,100%{opacity:1;}
    }
    @keyframes nmLight{
      0%,62%{opacity:1;}
      68%{opacity:0.2;}
      72%{opacity:0.35;}
      79%,100%{opacity:1;}
    }
    @keyframes nmBg{
      0%,62%{opacity:0.34;}
      68%{opacity:0.9;}
      74%{opacity:0.54;}
      80%,100%{opacity:0.34;}
    }
    @keyframes nmSweep{
      0%,16%{transform:translateX(0);opacity:0;}
      22%{opacity:0.18;}
      38%{transform:translateX(${gridW + 340}px);opacity:0;}
      100%{transform:translateX(${gridW + 340}px);opacity:0;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.headerName} — ${config.role}`,
    desc: `Cabeçalho animado em grade de quadrados para @${config.username}, localizado em ${config.location}.`,
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 2 — ABOUT: git log --graph (1280 x 292)
// ============================================================
async function renderAbout(config, theme) {
  const W = 1280;
  const H = 292;
  const parts = [];

  // Barra de terminal elegante
  parts.push(`<rect x="38" y="27" width="9" height="9" rx="2" fill="${theme.levels[4]}"/>`);
  parts.push(`<rect x="52" y="27" width="9" height="9" rx="2" fill="${theme.levels[3]}"/>`);
  parts.push(`<rect x="66" y="27" width="9" height="9" rx="2" fill="${theme.levels[2]}"/>`);
  parts.push(`<text x="90" y="36" font-size="13.5" font-weight="700" letter-spacing="0.2" fill="${theme.text}">$ git log --graph --oneline --decorate</text>`);
  parts.push(`<text x="${W - 38}" y="36" font-size="11.5" font-weight="500" fill="${theme.muted}" text-anchor="end">main · ${config.about.length} commits</text>`);
  parts.push(`<rect x="38" y="52" width="${W - 76}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  const rowH = 52;
  const startY = 86;
  const lineX = 56;
  const lineHeight = (config.about.length - 1) * rowH;

  parts.push(`<rect class="git-line" x="${lineX - 1.5}" y="${startY}" width="3" height="${lineHeight}" rx="1.5" fill="${theme.levels[2]}"/>`);

  config.about.forEach((entry, i) => {
    const cy = startY + i * rowH;
    const hash = shortHash(entry.message);
    const delay = (i * 0.22).toFixed(2);
    const isHead = i === 0;
    const nodeColor = isHead ? theme.levels[4] : theme.levels[Math.max(1, 3 - i)];

    if (i < config.about.length - 1) {
      parts.push(`<rect x="86" y="${cy + 26}" width="${W - 124}" height="1" fill="${theme.divider}" opacity="0.7"/>`);
    }

    parts.push(`<g class="git-row" style="animation-delay:${delay}s">`);
    parts.push(`<rect x="${lineX - 7.5}" y="${cy - 7.5}" width="15" height="15" rx="3.5" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2.2"/>`);
    parts.push(`<text x="86" y="${cy + 4.5}" font-size="13" font-weight="700" letter-spacing="0.2" fill="${theme.levels[3]}">${hash}</text>`);
    let msgX = 158;
    if (isHead) {
      parts.push(`<rect x="${msgX}" y="${cy - 11.5}" width="116" height="23" rx="4.5" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" stroke-width="1"/>`);
      parts.push(`<text x="${msgX + 58}" y="${cy + 1}" font-size="11.5" font-weight="700" fill="${theme.levels[4]}" text-anchor="middle" dominant-baseline="middle">(HEAD -&gt; main)</text>`);
      msgX += 128;
    }
    const maxMsgLen = isHead ? 86 : 102;
    const shownMsg = entry.message.length > maxMsgLen ? `${entry.message.slice(0, maxMsgLen - 1)}…` : entry.message;
    parts.push(`<text x="${msgX}" y="${cy + 4.5}" font-size="13" font-weight="500" fill="${theme.text}">${esc(shownMsg)}</text>`);
    parts.push(`<text x="${W - 38}" y="${cy + 4.5}" font-size="11.5" font-weight="500" fill="${theme.muted}" text-anchor="end">${esc(entry.date)}</text>`);
    parts.push(`</g>`);
  });

  const styles = `
    .git-line{transform-box:fill-box;transform-origin:top center;animation:gitLine ${LOOP_DUR}s ease-in-out infinite;}
    .git-row{animation:gitRow ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes gitLine{
      0%,64%{transform:scaleY(1);opacity:1;}
      70%{transform:scaleY(0);opacity:0;}
      74%{transform:scaleY(0);opacity:1;}
      85%,100%{transform:scaleY(1);opacity:1;}
    }
    @keyframes gitRow{
      0%,64%{opacity:1;transform:translateX(0);}
      70%{opacity:0;transform:translateX(-12px);}
      77%,100%{opacity:1;transform:translateX(0);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `Sobre @${config.username} — git log`,
    desc: 'Histórico em formato git log --graph apresentando a trajetória e foco atual.',
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 3 — STACK: 8 tiles por linha com flip (1280 x 288)
// ============================================================
async function renderStack(config, theme) {
  const W = 1280;
  const cols = 8;
  const rows = Math.ceil(config.stack.length / cols);
  const tileW = 140;
  const tileH = 92;
  const gapX = 12;
  const gapY = 14;
  const H = 74 + rows * tileH + (rows - 1) * gapY + 26;
  const startX = (W - (cols * tileW + (cols - 1) * gapX)) / 2;
  const startY = 66;
  const parts = [];

  parts.push(sectionTitle(38, 25, 'STACK', theme, `${config.stack.length} tecnologias`));
  parts.push(`<rect x="38" y="50" width="${W - 76}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  config.stack.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (i * 0.075).toFixed(2);
    const accent = theme.levels[2 + ((col + row) % 3)];
    const labelSize = item.length > 13 ? 10.5 : 12;

    parts.push(`<g class="st-tile" style="animation-delay:${delay}s">`);
    parts.push(`<rect x="${r1(x)}" y="${r1(y)}" width="${tileW}" height="${tileH}" rx="9" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>`);
    parts.push(`<rect x="${r1(x + 12)}" y="${r1(y + 1)}" width="${tileW - 24}" height="3" rx="1.5" fill="${accent}" opacity="0.82"/>`);
    parts.push(`<rect x="${r1(x + tileW - 14)}" y="${r1(y + 10)}" width="5" height="5" rx="1.2" fill="${accent}" opacity="0.65"/>`);
    parts.push(renderIcon(item, x + tileW / 2 - 14, y + 22, 28, theme.text));
    parts.push(`<text x="${r1(x + tileW / 2)}" y="${r1(y + 74)}" font-size="${labelSize}" font-weight="700" fill="${theme.text}" text-anchor="middle">${esc(item)}</text>`);
    parts.push(`</g>`);
  });

  const styles = `
    .st-tile{transform-box:fill-box;transform-origin:center;animation:stFlip ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes stFlip{
      0%,64%{transform:scaleX(1);opacity:1;}
      69%{transform:scaleX(0);opacity:0;}
      76%,100%{transform:scaleX(1);opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Stack de tecnologias',
    desc: `Grade com ${config.stack.length} tecnologias organizadas em 8 blocos por linha.`,
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 4 — STATS: torres de blocos em escala log (630 x 320)
// ============================================================
async function renderStats(data, theme) {
  const W = 630;
  const H = 320;
  const parts = [];

  parts.push(sectionTitle(28, 25, 'ESTATÍSTICAS', theme));
  if (data.sample) parts.push(sampleBadge(W - 124, 21, theme));
  parts.push(`<rect x="28" y="51" width="${W - 56}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  const items = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const maxLog = Math.max(1, ...items.map((it) => Math.log10(Math.max(0, it.value) + 1)));
  const maxBlocks = 10;
  const blockW = 72;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 266;
  const colGap = 32;
  const startX = (W - (items.length * blockW + (items.length - 1) * colGap)) / 2;

  items.forEach((item, col) => {
    const x = startX + col * (blockW + colGap);
    const blocks =
      item.value <= 0
        ? 0
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(item.value + 1) / maxLog) * maxBlocks)));

    for (let b = 0; b < maxBlocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap) + blockGap;
      parts.push(`<rect x="${r1(x)}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.levels[0]}"/>`);
    }

    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap) + blockGap;
      const lvl = Math.min(4, Math.max(1, Math.ceil(((b + 1) / Math.max(1, blocks)) * 4)));
      const delay = (col * 0.14 + b * 0.06).toFixed(2);
      parts.push(
        `<rect class="tw-blk" style="animation-delay:${delay}s" x="${r1(x)}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.levels[lvl]}" stroke="${theme.blockStroke}" stroke-width="0.6"/>`,
      );
    }

    const numY = baseY - blocks * (blockH + blockGap) - 7;
    const numDelay = (col * 0.14 + blocks * 0.06 + 0.08).toFixed(2);
    parts.push(
      `<text class="tw-num" style="animation-delay:${numDelay}s" x="${r1(x + blockW / 2)}" y="${Math.max(76, numY)}" font-size="15.5" font-weight="800" fill="${theme.text}" text-anchor="middle">${esc(formatNumber(item.value))}</text>`,
    );
    parts.push(
      `<text x="${r1(x + blockW / 2)}" y="${baseY + 28}" font-size="12" font-weight="500" letter-spacing="0.2" fill="${theme.muted}" text-anchor="middle">${esc(item.label)}</text>`,
    );
  });

  // Linha de base discreta sob as torres
  parts.push(`<rect x="${r1(startX - 8)}" y="${baseY + 6}" width="${r1(items.length * blockW + (items.length - 1) * colGap + 16)}" height="2" rx="1" fill="${theme.border}"/>`);

  const styles = `
    .tw-blk{animation:twDrop ${LOOP_DUR}s cubic-bezier(.22,1,.36,1) infinite;}
    .tw-num{animation:twNum ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes twDrop{
      0%,64%{transform:translateY(0);opacity:1;}
      70%{transform:translateY(-22px);opacity:0;}
      73%{transform:translateY(-26px);opacity:0;}
      80%,100%{transform:translateY(0);opacity:1;}
    }
    @keyframes twNum{
      0%,64%{opacity:1;}
      70%,75%{opacity:0;}
      82%,100%{opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Estatísticas do GitHub',
    desc: 'Torres de blocos em escala logarítmica para commits, pull requests, issues, estrelas e repositórios.',
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 5 — LANGUAGES: grade 10x10 (1 quadrado = 1%) (630 x 320)
// ============================================================
function allocate100(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (total <= 0) return [{ name: 'Outras', pct: 100, level: 1 }];
  const top = languages.slice(0, 4);
  const restSize = languages.slice(4).reduce((s, l) => s + l.size, 0);
  const list = restSize > 0 ? [...top, { name: 'Outras', size: restSize }] : [...top];

  const exact = list.map((l) => (l.size / total) * 100);
  const floored = exact.map((v) => Math.floor(v));
  let rem = 100 - floored.reduce((s, v) => s + v, 0);
  const order = exact
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < rem; i++) floored[order[i % order.length].idx] += 1;

  const paletteOrder = [4, 3, 2, 1, 0];
  return list
    .map((l, i) => ({ name: l.name, pct: floored[i], level: paletteOrder[i % paletteOrder.length] }))
    .filter((l) => l.pct > 0);
}

async function renderLanguages(data, theme) {
  const W = 630;
  const H = 320;
  const parts = [];

  parts.push(sectionTitle(28, 25, 'LINGUAGENS', theme));
  if (data.sample) parts.push(sampleBadge(W - 124, 21, theme));
  parts.push(`<rect x="28" y="51" width="${W - 56}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  const alloc = allocate100(data.languages);
  const cells = [];
  for (const item of alloc) {
    for (let i = 0; i < item.pct; i++) cells.push(item.level);
  }
  while (cells.length < 100) cells.push(0);

  // Moldura interna sutil para a grade 10x10
  parts.push(`<rect x="28" y="68" width="236" height="232" rx="9" fill="${theme.surfaceSoft}" stroke="${theme.divider}" stroke-width="1"/>`);

  const gx0 = 38;
  const gy0 = 76;
  const cell = 18;
  const gap = 4;

  for (let i = 0; i < 100; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = gx0 + col * (cell + gap);
    const y = gy0 + row * (cell + gap);
    const lvl = cells[i];
    const delay = (i * 0.015).toFixed(2);
    parts.push(
      `<rect class="lg-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${theme.levels[lvl]}" stroke="${lvl === 0 ? theme.border : theme.blockStroke}" stroke-width="${lvl === 0 ? 1 : 0.6}"/>`,
    );
  }

  // Legenda à direita com mini barras em marrom
  const lx = 286;
  parts.push(`<text x="${lx}" y="86" font-size="11" font-weight="700" letter-spacing="1.1" fill="${theme.muted}">1 QUADRADO = 1%</text>`);
  parts.push(`<rect x="${lx}" y="96" width="${W - lx - 28}" height="1" fill="${theme.divider}"/>`);
  alloc.forEach((item, idx) => {
    const ly = 122 + idx * 36;
    parts.push(`<rect x="${lx}" y="${ly - 10}" width="14" height="14" rx="3" fill="${theme.levels[item.level]}" stroke="${theme.border}" stroke-width="0.9"/>`);
    parts.push(`<text x="${lx + 24}" y="${ly + 2}" font-size="13.5" font-weight="700" fill="${theme.text}">${esc(item.name)}</text>`);
    parts.push(`<text x="${W - 30}" y="${ly + 2}" font-size="13.5" font-weight="700" fill="${theme.muted}" text-anchor="end">${item.pct}%</text>`);
    // Mini trilha proporcional abaixo do nome
    const barW = W - lx - 54;
    const fillW = Math.max(8, Math.round((item.pct / 100) * barW));
    parts.push(`<rect x="${lx + 24}" y="${ly + 9}" width="${barW}" height="3.5" rx="1.75" fill="${theme.levels[0]}"/>`);
    parts.push(`<rect x="${lx + 24}" y="${ly + 9}" width="${fillW}" height="3.5" rx="1.75" fill="${theme.levels[Math.max(1, item.level)]}"/>`);
  });

  const styles = `
    .lg-sq{transform-box:fill-box;transform-origin:center;animation:lgPop ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes lgPop{
      0%,64%{opacity:1;transform:scale(1);}
      70%{opacity:0.08;transform:scale(0.65);}
      78%,100%{opacity:1;transform:scale(1);}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Linguagens de programação',
    desc: 'Grade 10x10 onde cada quadrado representa 1% do uso de linguagens nos repositórios públicos.',
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 6 — STREAK: calendário completo + maior sequência (1280 x 276)
// ============================================================
async function renderStreak(data, theme) {
  const W = 1280;
  const H = 276;
  const parts = [];

  parts.push(sectionTitle(38, 25, 'CONTRIBUIÇÕES & STREAK', theme));
  if (data.sample) parts.push(sampleBadge(W - 134, 21, theme));
  parts.push(`<rect x="38" y="51" width="${W - 76}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  const weeks = data.calendar?.weeks ?? [];
  const allDays = weeks.flatMap((w) => w.contributionDays ?? []);
  const maxCount = Math.max(1, ...allDays.map((d) => d.contributionCount ?? 0));
  const streaks = computeStreaks(allDays);
  const longestDatesOrdered = allDays
    .filter((d) => streaks.longest.indices.has(d.date))
    .map((d) => d.date);
  const longestPos = new Map(longestDatesOrdered.map((d, i) => [d, i]));

  // Moldura interna sutil para o calendário
  parts.push(`<rect x="36" y="68" width="872" height="184" rx="9" fill="${theme.surfaceSoft}" stroke="${theme.divider}" stroke-width="1"/>`);

  const cell = 13;
  const gap = 3;
  const gx = 50;
  const gy = 100;

  let lastMonth = -1;
  let lastLabelWeek = -99;
  weeks.forEach((week, wi) => {
    const first = week.contributionDays?.[0];
    if (!first) return;
    const month = Number(first.date.split('-')[1]) - 1;
    if (month !== lastMonth) {
      lastMonth = month;
      if (wi - lastLabelWeek >= 3) {
        parts.push(`<text x="${gx + wi * (cell + gap)}" y="${gy - 12}" font-size="10.5" font-weight="500" fill="${theme.muted}">${MONTH_PT[month]}</text>`);
        lastLabelWeek = wi;
      }
    }
  });

  weeks.forEach((week, wi) => {
    (week.contributionDays ?? []).forEach((day, di) => {
      const x = gx + wi * (cell + gap);
      const y = gy + di * (cell + gap);
      const lvl = levelFromDay(day, maxCount);
      const streakOrder = longestPos.get(day.date);
      if (streakOrder !== undefined) {
        const delay = (streakOrder * 0.055).toFixed(2);
        parts.push(
          `<rect class="sk-best" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.6" fill="${theme.levels[Math.max(3, lvl)]}" stroke="${theme.highlightStroke}" stroke-width="1.05"/>`,
        );
      } else {
        parts.push(
          `<rect class="sk-day" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.6" fill="${theme.levels[lvl]}"/>`,
        );
      }
    });
  });

  parts.push(cardLegend(gx, gy + 7 * (cell + gap) + 16, theme));

  // Painel de resumo lateral com filete esquerdo
  const px = 924;
  const pw = 318;
  const firstDate = allDays[0]?.date ? fmtDateShort(allDays[0].date) : '—';
  const lastDate = allDays[allDays.length - 1]?.date ? fmtDateShort(allDays[allDays.length - 1].date) : '—';

  const metrics = [
    {
      label: 'Total no ano',
      value: formatNumber(data.totalContributions ?? streaks.total),
      sub: `${firstDate} – ${lastDate}`,
      barLevel: 2,
    },
    {
      label: 'Sequência atual',
      value: `${streaks.current.length} dias`,
      sub: streaks.current.length ? `${fmtDateShort(streaks.current.start)} – ${fmtDateShort(streaks.current.end)}` : 'Sem dias ativos',
      barLevel: 3,
    },
    {
      label: 'Maior sequência',
      value: `${streaks.longest.length} dias`,
      sub: streaks.longest.length ? `${fmtDateShort(streaks.longest.start)} – ${fmtDateShort(streaks.longest.end)}` : 'Sem dias ativos',
      barLevel: 4,
      accent: true,
    },
  ];

  metrics.forEach((m, idx) => {
    const my = 68 + idx * 63;
    parts.push(`<rect x="${px}" y="${my}" width="${pw}" height="56" rx="8" fill="${theme.surface}" stroke="${m.accent ? theme.levels[3] : theme.border}" stroke-width="${m.accent ? 1.4 : 1}"/>`);
    parts.push(`<rect x="${px}" y="${my + 9}" width="4" height="38" rx="2" fill="${theme.levels[m.barLevel]}"/>`);
    parts.push(`<text x="${px + 18}" y="${my + 23}" font-size="11" font-weight="700" letter-spacing="0.2" fill="${theme.muted}">${esc(m.label)}</text>`);
    parts.push(`<text x="${px + 18}" y="${my + 43}" font-size="10" font-weight="500" fill="${theme.muted}">${esc(m.sub)}</text>`);
    parts.push(`<text x="${px + pw - 16}" y="${my + 35}" font-size="19" font-weight="800" fill="${m.accent ? theme.levels[4] : theme.text}" text-anchor="end">${esc(m.value)}</text>`);
  });

  const styles = `
    .sk-best{animation:skBest ${LOOP_DUR}s ease-in-out infinite;}
    .sk-day{animation:skDay ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes skBest{
      0%,64%{opacity:1;}
      70%{opacity:0.18;}
      76%,100%{opacity:1;}
    }
    @keyframes skDay{
      0%,64%{opacity:1;}
      70%{opacity:0.45;}
      80%,100%{opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Calendário de contribuições e sequências',
    desc: `Calendário anual de contribuições com total de ${data.totalContributions ?? streaks.total}, sequência atual de ${streaks.current.length} dias e maior sequência de ${streaks.longest.length} dias.`,
    theme,
    styles,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 7 — PROJECTS: heading + 4 cards half-width (630 x 218)
// ============================================================
async function renderProjectsHeading(count, theme) {
  const W = 1280;
  const H = 74;
  const parts = [];
  parts.push(sectionTitle(38, 25, 'PROJETOS EM DESTAQUE', theme));
  for (let i = 0; i < 12; i++) {
    const lvl = (i % 4) + 1;
    parts.push(`<rect class="ph-sq" style="animation-delay:${(i * 0.06).toFixed(2)}s" x="${W - 38 - (12 - i) * 14}" y="32" width="10" height="10" rx="2.2" fill="${theme.levels[lvl]}"/>`);
  }
  parts.push(`<text x="${W - 220}" y="41" font-size="11.5" font-weight="500" fill="${theme.muted}" text-anchor="end">${count} repositórios</text>`);

  const styles = `
    .ph-sq{animation:phPop ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes phPop{0%,66%{opacity:1;}72%{opacity:0.15;}80%,100%{opacity:1;}}
  `;
  return wrapSvg({
    width: W,
    height: H,
    title: 'Projetos em destaque',
    desc: `Cabeçalho da seção de ${count} projetos em destaque.`,
    theme,
    styles,
    showCorners: false,
    body: parts.join('\n  '),
  });
}

async function renderProjectCard(project, index, theme) {
  const W = 630;
  const H = 218;
  const parts = [];
  const accentLvl = [4, 3, 2, 3][index % 4];
  const titleSize = project.name.length > 22 ? 17.5 : 20.5;

  // Filete lateral esquerdo editorial
  parts.push(`<rect x="1.5" y="20" width="4.5" height="${H - 40}" rx="2.25" fill="${theme.levels[accentLvl]}"/>`);
  parts.push(`<text x="28" y="45" font-size="${titleSize}" font-weight="800" letter-spacing="-0.2" fill="${theme.text}">${esc(project.name)}</text>`);
  parts.push(renderIcon('arrowUpRight', W - 46, 28, 20, theme.muted));

  const descLines = wrapText(project.description, 56, 3);
  descLines.forEach((line, li) => {
    parts.push(`<text x="28" y="${84 + li * 23}" font-size="13" font-weight="500" fill="${theme.muted}">${esc(line)}</text>`);
  });

  parts.push(`<rect x="28" y="156" width="${W - 56}" height="1.2" rx="0.6" fill="${theme.divider}"/>`);

  // Quadrado da linguagem + nome
  parts.push(`<rect x="28" y="175" width="12" height="12" rx="2.8" fill="${theme.levels[accentLvl]}" stroke="${theme.blockStroke}" stroke-width="0.6"/>`);
  parts.push(`<text x="48" y="185.5" font-size="12.5" font-weight="700" fill="${theme.text}">${esc(project.language)}</text>`);

  let chipX = W - 28;
  for (let t = project.tags.length - 1; t >= 0; t--) {
    const tag = project.tags[t];
    const cw = Math.round(tag.length * 7.4 + 22);
    chipX -= cw;
    const delay = (0.12 * t).toFixed(2);
    parts.push(`<g class="pj-chip" style="animation-delay:${delay}s">`);
    parts.push(`<rect x="${chipX}" y="168" width="${cw}" height="26" rx="5.5" fill="${theme.chipBg}" stroke="${theme.border}" stroke-width="1"/>`);
    parts.push(`<text x="${chipX + cw / 2}" y="181.5" font-size="10.8" font-weight="500" fill="${theme.muted}" text-anchor="middle" dominant-baseline="middle">${esc(tag)}</text>`);
    parts.push(`</g>`);
    chipX -= 8;
  }

  const styles = `
    .pj-chip{animation:pjPop ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes pjPop{0%,66%{opacity:1;transform:translateY(0);}72%{opacity:0.1;transform:translateY(5px);}80%,100%{opacity:1;transform:translateY(0);}}
  `;
  return wrapSvg({
    width: W,
    height: H,
    title: `${project.name} — ${project.language}`,
    desc: project.description,
    theme,
    styles,
    showCorners: false,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 8 — LINKS: 4 botões separados (300 x 86)
// ============================================================
async function renderLinkCard(link, index, theme) {
  const W = 300;
  const H = 86;
  const parts = [];
  const accent = theme.levels[Math.min(4, 2 + (index % 3))];
  const hint = formatLinkHint(link.url);
  const shortHint = hint.length > 26 ? `${hint.slice(0, 25)}…` : hint;

  parts.push(`<rect class="lk-sq" style="animation-delay:${(index * 0.1).toFixed(2)}s" x="18" y="21" width="44" height="44" rx="9" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>`);
  parts.push(renderIcon(link.icon, 28, 31, 24, accent));
  parts.push(`<text x="74" y="40" font-size="16" font-weight="800" fill="${theme.text}">${esc(link.label)}</text>`);
  parts.push(`<text x="74" y="57" font-size="10" font-weight="500" fill="${theme.muted}">${esc(shortHint)}</text>`);
  parts.push(renderIcon('arrowUpRight', W - 36, 34, 17, theme.muted));

  const styles = `
    .lk-sq{animation:lkPulse ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes lkPulse{0%,66%{opacity:1;}72%{opacity:0.3;}80%,100%{opacity:1;}}
  `;
  return wrapSvg({
    width: W,
    height: H,
    title: link.label,
    desc: `Link para ${link.label}.`,
    theme,
    styles,
    showCorners: false,
    body: parts.join('\n  '),
  });
}

// ============================================================
// CARD 9 — FOOTER: git push origin main + barra de quadrados (1280 x 110)
// ============================================================
async function renderFooter(config, theme) {
  const W = 1280;
  const H = 110;
  const parts = [];

  parts.push(`<text x="38" y="38" font-size="13.5" font-weight="700" fill="${theme.text}">$ git push origin main</text>`);
  parts.push(`<text class="ft-ok" x="${W - 38}" y="38" font-size="13" font-weight="700" fill="${theme.levels[3]}" text-anchor="end">Everything up-to-date</text>`);

  const count = 60;
  const cell = 16;
  const gap = 4.13;
  const startX = 38;
  const y = 55;
  for (let i = 0; i < count; i++) {
    const lvl = Math.min(4, 1 + Math.floor((i / count) * 4));
    const delay = (i * 0.025).toFixed(2);
    parts.push(`<rect class="ft-sq" style="animation-delay:${delay}s" x="${r1(startX + i * (cell + gap))}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${theme.levels[lvl]}"/>`);
  }
  parts.push(`<text x="38" y="92" font-size="11" font-weight="500" fill="${theme.muted}">@${esc(config.username)}  ·  light / dark</text>`);
  parts.push(`<text x="${W - 38}" y="92" font-size="11" font-weight="500" fill="${theme.muted}" text-anchor="end">GitHub Profile README</text>`);

  const styles = `
    .ft-sq{animation:ftFill ${LOOP_DUR}s ease-in-out infinite;}
    .ft-ok{animation:ftOk ${LOOP_DUR}s ease-in-out infinite;}
    @keyframes ftFill{
      0%,64%{opacity:1;}
      70%{opacity:0.12;}
      84%,100%{opacity:1;}
    }
    @keyframes ftOk{
      0%,64%{opacity:1;}
      70%,80%{opacity:0;}
      88%,100%{opacity:1;}
    }
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'git push origin main',
    desc: 'Barra de progresso animada em quadrados seguida da mensagem Everything up-to-date.',
    theme,
    styles,
    showCorners: false,
    body: parts.join('\n  '),
  });
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="./profile/cards/${name}-light.svg" width="${width}">
</picture>`;
}

function buildReadme(config) {
  const projectPairs = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const a = config.projects[i];
    const b = config.projects[i + 1];
    const linkA = `<a href="${a.url}">${pictureTag(`project-${i}`, `${a.name} — ${a.description}`, '49%')}</a>`;
    const linkB = b ? `\n<a href="${b.url}">${pictureTag(`project-${i + 1}`, `${b.name} — ${b.description}`, '49%')}</a>` : '';
    projectPairs.push(`<p align="center">\n${linkA}${linkB}\n</p>`);
  }

  const linkRow = config.links
    .map((l, i) => `<a href="${l.url}">${pictureTag(`link-${i}`, l.label, '23%')}</a>`)
    .join('\n');

  return `<p align="center">
${pictureTag('header', `${config.headerName} — ${config.role} · ${config.location}`, '100%')}
</p>

<p align="center">
${pictureTag('about', `Sobre ${config.headerName} em formato git log`, '100%')}
</p>

<p align="center">
${pictureTag('stack', `Stack de tecnologias: ${config.stack.join(', ')}`, '100%')}
</p>

<p align="center">
${pictureTag('stats', 'Estatísticas públicas do GitHub', '49%')}
${pictureTag('languages', 'Distribuição de linguagens em grade 10x10', '49%')}
</p>

<p align="center">
${pictureTag('streak', 'Calendário de contribuições e sequências do ano', '100%')}
</p>

<p align="center">
${pictureTag('projects-heading', 'Projetos em destaque', '100%')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
${linkRow}
</p>

<p align="center">
${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  await loadFonts();

  let data;
  if (existsSync(DATA_PATH)) {
    data = JSON.parse(await readFile(DATA_PATH, 'utf8'));
    data.sample = false;
    console.log('Usando dados reais de profile/data/github.json.');
  } else {
    data = buildSampleData();
    console.log('profile/data/github.json não encontrado. Usando dados de exemplo (cards marcados com "Sample data").');
  }

  const avatar = await buildAvatarGrid(config.avatar || 'profile/avatar.jpg', config.avatarCrop || null);

  await rm(CARDS_DIR, { recursive: true, force: true });
  await mkdir(CARDS_DIR, { recursive: true });

  const jobs = [
    ['header', (t) => renderHeader(config, avatar, t)],
    ['about', (t) => renderAbout(config, t)],
    ['stack', (t) => renderStack(config, t)],
    ['stats', (t) => renderStats(data, t)],
    ['languages', (t) => renderLanguages(data, t)],
    ['streak', (t) => renderStreak(data, t)],
    ['projects-heading', (t) => renderProjectsHeading(config.projects.length, t)],
    ...config.projects.map((p, i) => [`project-${i}`, (t) => renderProjectCard(p, i, t)]),
    ...config.links.map((l, i) => [`link-${i}`, (t) => renderLinkCard(l, i, t)]),
    ['footer', (t) => renderFooter(config, t)],
  ];

  let count = 0;
  let totalBytes = 0;
  for (const [name, fn] of jobs) {
    for (const themeName of ['light', 'dark']) {
      const svg = await fn(THEMES[themeName]);
      const filename = `${name}-${themeName}.svg`;
      await writeFile(path.join(CARDS_DIR, filename), svg, 'utf8');
      const bytes = Buffer.byteLength(svg, 'utf8');
      totalBytes += bytes;
      count += 1;
      console.log(`✔ ${filename.padEnd(28)} ${(bytes / 1024).toFixed(1).padStart(6)} KB`);
    }
  }

  await writeFile(README_PATH, buildReadme(config), 'utf8');
  console.log(`\nConcluído: ${count} SVGs em profile/cards/ (${(totalBytes / 1024).toFixed(1)} KB total) + README.md atualizado.`);
}

main().catch((err) => {
  console.error('Erro em profile/render.mjs:', err);
  process.exitCode = 1;
});
