import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');

async function main() {
  const files = (await readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (!files.length) throw new Error('Nenhum SVG encontrado em profile/cards/.');

  let failed = false;
  for (const file of files) {
    const content = await readFile(path.join(CARDS_DIR, file), 'utf8');
    const errors = [];

    if (!content.startsWith('<svg ') || !content.trimEnd().endsWith('</svg>')) {
      errors.push('Raiz SVG inválida.');
    }
    if (!content.includes("data:font/woff2;base64,")) {
      errors.push('Fonte JetBrains Mono base64 ausente.');
    }
    if (!content.includes('@keyframes')) {
      errors.push('Sem animação @keyframes.');
    }
    if (!content.includes('prefers-reduced-motion')) {
      errors.push('Sem suporte a prefers-reduced-motion.');
    }
    if (/<script\b/i.test(content)) {
      errors.push('Contém <script> (proibido no GitHub).');
    }
    if (/:hover\b/i.test(content)) {
      errors.push('Contém :hover (proibido em imagens SVG).');
    }
    const stripped = content.replace('http://www.w3.org/2000/svg', '');
    if (/https?:\/\//i.test(stripped)) {
      errors.push('Contém URL externa dentro do SVG.');
    }
    const openText = (content.match(/<text\b/g) || []).length;
    const closeText = (content.match(/<\/text>/g) || []).length;
    if (openText !== closeText) {
      errors.push(`Tags <text> desbalanceadas (${openText} vs ${closeText}).`);
    }
    const openG = (content.match(/<g\b/g) || []).length;
    const closeG = (content.match(/<\/g>/g) || []).length;
    if (openG !== closeG) {
      errors.push(`Tags <g> desbalanceadas (${openG} vs ${closeG}).`);
    }

    const kb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
    if (errors.length) {
      failed = true;
      console.error(`✖ ${file}`);
      for (const e of errors) console.error(`  - ${e}`);
    } else {
      console.log(`✔ ${file.padEnd(28)} ${kb.padStart(6)} KB  |  ok`);
    }
  }

  if (failed) {
    process.exitCode = 1;
    console.error('\nFalha na validação dos cards.');
  } else {
    console.log(`\nTodos os ${files.length} SVGs passaram na validação (base64 JetBrains Mono, sem JS/hover/URLs externas, prefers-reduced-motion).`);
  }
}

main().catch((err) => {
  console.error('Erro em profile/check.mjs:', err);
  process.exitCode = 1;
});
