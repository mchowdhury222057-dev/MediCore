// Static checks over the client source: offline assets, palette, icons, emoji.
// Run with: npm run test:client
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CLIENT = path.join(__dirname, '..');

/** Returns [{ rel, text }] for every file under client/<dir> with one of the extensions. */
function readClientFiles(dirs, exts) {
  const out = [];
  const walk = (abs) => {
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const full = path.join(abs, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.includes(path.extname(entry.name))) {
        out.push({ rel: path.relative(CLIENT, full).replace(/\\/g, '/'), text: fs.readFileSync(full, 'utf8') });
      }
    }
  };
  for (const d of dirs) {
    const abs = path.join(CLIENT, d);
    if (fs.statSync(abs).isDirectory()) walk(abs);
    else out.push({ rel: d, text: fs.readFileSync(abs, 'utf8') });
  }
  return out;
}

const SOURCE = () => readClientFiles(['pages', 'js', 'css', 'index.html'], ['.html', '.js', '.css']);

test('no remote URLs in client', () => {
  const patterns = [
    /(src|href)=["']https?:\/\/(?!localhost|127\.0\.0\.1)/i,
    /url\(["']?https?:/i,
    /@import\s+url\(["']?https?:/i,
  ];
  const offenders = SOURCE().filter((f) => patterns.some((p) => p.test(f.text))).map((f) => f.rel);
  assert.deepEqual(offenders, []);
});

test('vendored assets exist', () => {
  const minSize = (rel, bytes) => {
    const abs = path.join(CLIENT, rel);
    assert.ok(fs.existsSync(abs), `${rel} is missing`);
    assert.ok(fs.statSync(abs).size > bytes, `${rel} is smaller than ${bytes} bytes`);
  };
  for (const w of [400, 500, 600, 700]) minSize(`assets/fonts/ibm-plex-sans-latin-${w}-normal.woff2`, 10 * 1024);
  minSize('assets/fonts/OFL.txt', 1024);
  minSize('assets/vendor/chart.umd.min.js', 10 * 1024);
});

const OLD_PALETTE = ['#2563eb', '#1d4ed8', '#eff6ff', '#dbeafe', '#0f172a', '#1e293b', '#64748b', '#e2e8f0',
  '#f8fafc', '#16a34a', '#dcfce7', '#d97706', '#fef3c7', '#dc2626', '#fee2e2', '#0891b2', '#e0f2fe', '#bbf7d0',
  '#15803d', '#fecaca', '#b91c1c', '#fde68a', '#b45309', '#bae6fd', '#0e7490'];

function filesWithOldPalette(files) {
  return files
    .map((f) => ({ rel: f.rel, hits: OLD_PALETTE.filter((hex) => new RegExp(`${hex}(?![0-9a-f])`, 'i').test(f.text)) }))
    .filter((f) => f.hits.length)
    .map((f) => `${f.rel}: ${f.hits.join(' ')}`);
}

const STYLE = () => fs.readFileSync(path.join(CLIENT, 'css/style.css'), 'utf8');

test('style.css declares Plex @font-face for 400/500/600/700', () => {
  const blocks = STYLE().match(/@font-face\s*{[^}]*}/g) || [];
  for (const w of [400, 500, 600, 700]) {
    const block = blocks.find((b) => b.includes(`ibm-plex-sans-latin-${w}-normal.woff2`));
    assert.ok(block, `no @font-face for weight ${w}`);
    assert.match(block, /font-family:\s*'IBM Plex Sans'/);
    assert.match(block, new RegExp(`url\\('\\.\\./assets/fonts/ibm-plex-sans-latin-${w}-normal\\.woff2'\\)`));
    assert.match(block, /font-display:\s*swap/);
    assert.match(block, new RegExp(`font-weight:\\s*${w}`));
  }
});

test('tokens match the spec palette', () => {
  const root = (STYLE().match(/:root\s*{[^}]*}/) || [''])[0];
  const expected = {
    '--color-primary': '#1C6B5E', '--color-primary-dark': '#12574C', '--color-primary-light': '#E3F0EC',
    '--color-bg': '#F7F9F8', '--color-surface': '#FFFFFF', '--color-border': '#DCE6E2',
    '--color-text': '#16242B', '--color-text-muted': '#5E7077',
    '--color-warning': '#8A5A0B', '--color-warning-light': '#FBEFD6', '--color-accent-amber': '#E8B04B',
    '--color-danger': '#A3322A', '--color-danger-light': '#FBE3E1',
    '--color-info': '#1F5F8B', '--color-info-light': '#E2EEF7',
    '--color-bed-free-outline': '#A9C7BF',
  };
  for (const [name, value] of Object.entries(expected)) {
    assert.match(root, new RegExp(`${name}:\\s*${value};`, 'i'), `${name} should be ${value}`);
  }
});

test('no old palette hex in css', () => {
  assert.deepEqual(filesWithOldPalette(readClientFiles(['css'], ['.css'])), []);
});

test('no old palette hex anywhere in client', () => {
  assert.deepEqual(filesWithOldPalette(readClientFiles(['pages', 'js', 'css', 'index.html'], ['.html', '.js', '.css'])), []);
});

test('no uppercase transforms in css', () => {
  const offenders = readClientFiles(['css', 'pages'], ['.css', '.html'])
    .filter((f) => /text-transform:\s*uppercase/i.test(f.text)).map((f) => f.rel);
  assert.deepEqual(offenders, []);
});

test('icons.js loads before components.js on every page', () => {
  const offenders = readClientFiles(['pages'], ['.html'])
    .filter((f) => f.text.includes('js/components.js'))
    .filter((f) => {
      const i = f.text.indexOf('js/icons.js');
      return i === -1 || i > f.text.indexOf('js/components.js');
    })
    .map((f) => f.rel);
  assert.deepEqual(offenders, []);
});

test('no emoji in client', () => {
  const offenders = readClientFiles(['pages', 'js', 'index.html'], ['.html', '.js'])
    .map((f) => {
      const decoded = f.text.replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (m, n) => {
        const cp = n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n);
        return /\p{Extended_Pictographic}/u.test(String.fromCodePoint(cp)) ? ` ${m} ` : '';
      });
      const hits = (decoded.match(/&#(x[0-9a-f]+|[0-9]+);|\p{Extended_Pictographic}/giu) || []);
      return { rel: f.rel, hits: [...new Set(hits)] };
    })
    .filter((f) => f.hits.length)
    .map((f) => `${f.rel}: ${f.hits.join(' ')}`);
  assert.deepEqual(offenders, []);
});

test('wards and beds pages load bedmap.js after components.js', () => {
  for (const page of ['wards.html', 'beds.html']) {
    const html = fs.readFileSync(path.join(CLIENT, 'pages', page), 'utf8');
    const i = html.indexOf('js/bedmap.js');
    assert.ok(i > html.indexOf('js/components.js'), `${page} must load bedmap.js after components.js`);
  }
});

test('demo pages use sentence-case bed statuses', () => {
  for (const file of ['wards.js', 'beds.js']) {
    const js = fs.readFileSync(path.join(CLIENT, 'js', file), 'utf8');
    assert.ok(js.includes('BED_STATUS_LABEL'), `${file} should label beds with BED_STATUS_LABEL`);
    assert.ok(!/\$\{bed\.status\}<|\$\{b\.status\}</.test(js), `${file} renders a raw status enum`);
  }
});

test('dashboard loads local Chart.js', () => {
  const html = fs.readFileSync(path.join(CLIENT, 'pages/dashboard.html'), 'utf8');
  assert.ok(html.includes('src="../assets/vendor/chart.umd.min.js"'));
});

