import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync('app.js','utf8');
for(const path of ['index.html','web/index.html']){
 const html=fs.readFileSync(path,'utf8');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,path+' duplicate IDs');
 for(const id of ['lightingKeyboard','nativeLibrary','studioLibrary','nativeParameters','studioParameters','previewOnly','themeToggle','paletteGrid','customPaletteHex5','qmkEffectGrid','modeGrid','applyLighting'])assert.ok(ids.includes(id),path+' missing '+id);
 assert.ok(html.indexOf('id="lightingKeyboard"')<html.indexOf('id="modeGrid"'));
}
assert.match(app,/liveEffectConfig\|\|currentEffectConfig\(\)/);
assert.match(app,/pointermove/);
assert.match(app,/finishBrushStroke/);
assert.match(app,/brushUndo/);
assert.match(app,/aula-theme/);
console.log('PASS: workspace structure, preview isolation wiring, brush and theme controls');
