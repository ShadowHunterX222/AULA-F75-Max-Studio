import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeHexColor, sanitizeCustomPalettes } from './effects.js';

assert.equal(normalizeHexColor('#a1b2c3'), '#A1B2C3');
assert.equal(normalizeHexColor('a1b2c3'), '#A1B2C3');
assert.equal(normalizeHexColor('  #Ff00aA  '), '#FF00AA');
for (const invalid of ['', '#123', '#12345678', 'GGGGGG', 'red', '##123456']) {
  assert.equal(normalizeHexColor(invalid), null);
}

const palette = {
  id: 'test-palette',
  name: 'Test Neon',
  colors: ['#aabbcc', 'DDEEFF', '#112233', '#445566', '#778899']
};
const cleaned = sanitizeCustomPalettes([palette]);
assert.equal(cleaned.length, 1);
assert.equal(cleaned[0].id, 'user-test-palette');
assert.equal(cleaned[0].name, 'Test Neon');
assert.deepEqual(cleaned[0].colors, ['#AABBCC', '#DDEEFF', '#112233', '#445566', '#778899']);
assert.equal(sanitizeCustomPalettes([{ ...palette, colors: ['#ffffff'] }]).length, 0);
assert.equal(sanitizeCustomPalettes([{ ...palette, name: '   ' }]).length, 0);
assert.equal(sanitizeCustomPalettes([palette, palette]).length, 1);

const app = await readFile(new URL('./app.js', import.meta.url), 'utf8');
for (const path of ['./index.html', './web/index.html']) {
  const html = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const id of ['customPaletteName', 'customPaletteHex1', 'customPaletteHex2', 'customPaletteHex3', 'customPaletteHex4', 'customPaletteHex5', 'saveCustomPalette', 'newCustomPalette', 'deleteCustomPalette']) {
    assert.match(html, new RegExp(`id="${id}"`), `${path} must include ${id}`);
  }
}
assert.match(app, /sanitizeCustomPalettes\(profile\.effectLab\?\.customPalettes/);
assert.match(app, /state\.effectLab\.customPalettes\.push\(palette\)/);
assert.match(app, /syncCustomPaletteEditor\(\)/);
assert.match(app, /effectLab:\{\.\.\.structuredClone\(state\.effectLab\)/, 'profile snapshots must deep-copy custom palette data');

const desktopIndex = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const webIndex = await readFile(new URL('./web/index.html', import.meta.url), 'utf8');
for (const [label, html] of [['desktop', desktopIndex], ['web', webIndex]]) {
  assert.match(html, /id="effectColorHex"/, `${label} native base-colour HEX input must exist`);
  assert.match(html, /aria-label="Custom base colour HEX"/, `${label} HEX input must have an accessible label`);
}
assert.match(app, /\$\('effectColorHex'\)\.addEventListener\('input'/, 'HEX typing must update the selected base colour');
assert.match(app, /normalizeHexColor\(e\.target\.value\)/, 'HEX input must validate six-digit codes');
assert.match(app, /e\.currentTarget\.blur\(\)/, 'Enter must commit the typed HEX code');
assert.match(app, /\$\('effectColorHex'\)\.value=state\.lighting\.color\.toUpperCase\(\)/, 'HEX field must stay synced after state restore');

console.log('PASS: HEX validation, custom palettes, native base-colour HEX entry, persistence and profile support.');
