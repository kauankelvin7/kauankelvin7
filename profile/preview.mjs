import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

function buildColumn(mode, config) {
  const img = (name, alt, width = '100%') =>
    `<img src="/profile/cards/${name}-${mode}.svg" alt="${alt}" style="width:${width};height:auto;display:block">`;
  const pair = (a, b) =>
    `<div class="pair">${a}${b}</div>`;
  const projectRows = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const p1 = config.projects[i];
    const p2 = config.projects[i + 1];
    projectRows.push(
      pair(
        `<a href="${p1.url}" target="_blank" rel="noreferrer">${img(`project-${i}`, p1.name)}</a>`,
        p2 ? `<a href="${p2.url}" target="_blank" rel="noreferrer">${img(`project-${i + 1}`, p2.name)}</a>` : '',
      ),
    );
  }
  const linksRow = config.links
    .map((l, i) => `<a href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${i}`, l.label)}</a>`)
    .join('');

  return `<section class="frame ${mode}">
    <header class="frame-head">${mode === 'light' ? 'GitHub Light (#FFFFFF)' : 'GitHub Dark (#0D1117)'} · 894px</header>
    <div class="readme">
      ${img('header', 'Header')}
      ${img('about', 'About')}
      ${img('stack', 'Stack')}
      ${pair(img('stats', 'Stats'), img('languages', 'Languages'))}
      ${img('streak', 'Streak')}
      ${img('projects-heading', 'Projects Heading')}
      ${projectRows.join('\n')}
      <div class="links">${linksRow}</div>
      ${img('footer', 'Footer')}
    </div>
  </section>`;
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];
  try {
    if (url === '/' || url === '/index.html') {
      const config = JSON.parse(await readFile(path.join(ROOT, 'profile', 'config.json'), 'utf8'));
      const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <title>Preview — ${config.username} Profile Cards</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:system-ui,-apple-system,sans-serif;background:#e5e7eb;color:#111827;padding:24px;display:flex;flex-direction:column;gap:28px;align-items:center}
    h1{font-size:16px;font-weight:700}
    .frame{width:926px;padding:16px;border-radius:12px;border:1px solid #cbd5e1}
    .frame.light{background:#ffffff;color:#1f2328}
    .frame.dark{background:#0d1117;color:#e6edf3;border-color:#30363d}
    .frame-head{font-size:12px;font-family:ui-monospace,monospace;opacity:.7;margin-bottom:12px}
    .readme{width:894px;display:flex;flex-direction:column;gap:12px}
    .pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .links{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
    a{display:block;text-decoration:none}
  </style>
</head>
<body>
  <h1>Preview local — @${config.username} (largura README do GitHub: 894px)</h1>
  ${buildColumn('light', config)}
  ${buildColumn('dark', config)}
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (url.startsWith('/profile/cards/') && url.endsWith('.svg')) {
      const safeName = path.basename(url);
      const data = await readFile(path.join(ROOT, 'profile', 'cards', safeName));
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(data);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview rodando em http://127.0.0.1:${PORT}`);
});
