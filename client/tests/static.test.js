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

test('dashboard loads local Chart.js', () => {
  const html = fs.readFileSync(path.join(CLIENT, 'pages/dashboard.html'), 'utf8');
  assert.ok(html.includes('src="../assets/vendor/chart.umd.min.js"'));
});

