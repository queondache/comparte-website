import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DIST } from './lib/dist.mjs';

// Legge i token veri: il test non può divergere dal CSS
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const token = (name) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token mancante: --${name}`);
  return m[1];
};
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// Coppie testo/fondo usate nei blocchi (spec, Design system)
const PAIRS = [
  ['ink', 'sky'], ['ink', 'lilac'], ['ink', 'sage'], ['ink', 'honey'], ['ink', 'cream'],
  ['white', 'violet'], ['accent', 'violet'], ['white', 'ink'], ['accent', 'ink'],
];
for (const [fg, bg] of PAIRS) {
  test(`contrasto ${fg} su ${bg} ≥ 4.5`, () => {
    assert.ok(ratio(token(fg), token(bg)) >= 4.5, `${fg}/${bg} = ${ratio(token(fg), token(bg)).toFixed(2)}`);
  });
}

// Linee della mappa della staffetta su fondo chiaro
for (const line of ['violet', 'lilac-deep', 'sky-deep', 'ink']) {
  test(`linea ${line} su cream ≥ 3`, () => {
    assert.ok(ratio(token(line), token('cream')) >= 3);
  });
}

// Una classe colore senza regola o una var() non definita spariscono in silenzio
test('ogni colore usato nelle pagine esiste nel CSS', () => {
  const files = readdirSync(DIST, { recursive: true }).map(String);
  const read = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(new URL(f, DIST), 'utf8')).join('\n');
  const pages = read('.html');
  const sheet = read('.css') + [...pages.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  const classes = new Set([...pages.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^(block--|btn--solid-)/.test(c)));
  assert.ok(classes.size >= 8, 'nessuna classe colore trovata');
  for (const c of classes) assert.ok(sheet.includes(`.${c}{`) || sheet.includes(`.${c} {`), `classe senza regola: ${c}`);
  const defined = new Set([...(sheet + pages).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  for (const [, v] of sheet.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(defined.has(v), `var non definita: ${v}`);
});
