import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { convertVscodeTheme, parseJsonc, parseVscodeSnippets, resolveVsixPath, unzipVsix } from '../src/extensions/vsix.ts';
import { formatDownloads } from '../src/extensions/openVsx.ts';

/** Builds a minimal valid ZIP archive with both stored and deflated entries for testing. */
function makeZip(entries: { name: string; content: string; deflate?: boolean }[]): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const e of entries) {
    const nameBytes = enc.encode(e.name);
    const raw = enc.encode(e.content);
    const data = e.deflate ? new Uint8Array(deflateRawSync(raw)) : raw;
    const method = e.deflate ? 8 : 0;

    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    locals.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);

    offset += local.length;
  }

  const cdSize = centrals.reduce((n, b) => n + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + cdSize + eocd.length);
  let pos = 0;
  for (const b of [...locals, ...centrals, eocd]) {
    out.set(b, pos);
    pos += b.length;
  }
  return out;
}

test('unzipVsix extracts stored and deflated entries and strips extension/ prefix', async () => {
  const zip = makeZip([
    { name: 'extension/package.json', content: '{"name":"demo"}', deflate: true },
    { name: 'extension/themes/dark.json', content: '{"type":"dark"}', deflate: false },
  ]);
  const files = await unzipVsix(zip);
  const dec = new TextDecoder();
  assert.equal(dec.decode(files.get('package.json')), '{"name":"demo"}');
  assert.equal(dec.decode(files.get('themes/dark.json')), '{"type":"dark"}');
});

test('parseJsonc strips comments and trailing commas while preserving URLs in strings', () => {
  const parsed = parseJsonc(`{
    // single line comment
    "url": "https://open-vsx.org/api", /* block comment */
    "items": [1, 2,],
  }`) as { url: string; items: number[] };
  assert.equal(parsed.url, 'https://open-vsx.org/api');
  assert.deepEqual(parsed.items, [1, 2]);
});

test('convertVscodeTheme maps VS Code colors and TextMate scopes to Monaco theme data', () => {
  const theme = convertVscodeTheme(
    {
      type: 'dark',
      colors: {
        'editor.background': '#1a1b26',
        'editor.foreground': '#c0caf5',
        focusBorder: '#7aa2f7',
      },
      tokenColors: [
        { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#565f89', fontStyle: 'italic' } },
        { scope: 'keyword.control', settings: { foreground: '#bb9af7' } },
        { scope: 'string', settings: { foreground: '#9ece6a' } },
      ],
    },
    'vs-dark',
  );
  assert.equal(theme.base, 'vs-dark');
  assert.equal(theme.colors['editor.background'], '#1a1b26');
  assert.equal(theme.swatches.accent, '#7aa2f7');
  assert.ok(theme.rules.some((r) => r.token === 'comment' && r.foreground === '565f89' && r.fontStyle === 'italic'));
  assert.ok(theme.rules.some((r) => r.token === 'keyword' && r.foreground === 'bb9af7'));
  assert.ok(theme.rules.some((r) => r.token === 'string' && r.foreground === '9ece6a'));
});

test('parseVscodeSnippets normalizes string and array prefixes and bodies', () => {
  const snippets = parseVscodeSnippets({
    'Console Log': {
      prefix: ['clg', 'log'],
      body: ['console.log($1);', '$0'],
      description: 'Log to console',
    },
  });
  assert.equal(snippets.length, 1);
  assert.deepEqual(snippets[0].prefixes, ['clg', 'log']);
  assert.equal(snippets[0].body, 'console.log($1);\n$0');
});

test('resolveVsixPath and formatDownloads work cleanly', () => {
  assert.equal(resolveVsixPath('themes/dark.json', './base.json'), 'themes/base.json');
  assert.equal(resolveVsixPath('package.json', './snippets/ts.json'), 'snippets/ts.json');
  assert.equal(formatDownloads(1_540_000), '1.5M');
  assert.equal(formatDownloads(12_000), '12K');
  assert.equal(formatDownloads(420), '420');
});
