import assert from 'node:assert/strict';
import { QMK_EFFECTS, COLOR_PALETTES, renderQmkEffectFrame, REACTIVE_ACTIVITY_TAIL_MS, pixelSortFrame, clockHandAngles } from './effects.js';
import { readFile } from 'node:fs/promises';

const keys = JSON.parse(await readFile(new URL('./keymap.json', import.meta.url), 'utf8'));
assert.equal(QMK_EFFECTS.length, 200, `expected 200 effects, got ${QMK_EFFECTS.length}`);
assert.equal(new Set(QMK_EFFECTS.map(e => e.id)).size, QMK_EFFECTS.length, 'effect IDs must be unique');
assert.equal(COLOR_PALETTES.length, 19, '18 curated palettes plus custom colour');
assert.equal(new Set(COLOR_PALETTES.map(p => p.id)).size, COLOR_PALETTES.length, 'palette IDs must be unique');
assert(keys.length >= 80, 'expected complete F75 Max layout');
const indexes = keys.map(k => Number(k.light_index));
assert.equal(new Set(indexes).size, indexes.length, 'LED indices must be unique');
for (const effect of QMK_EFFECTS) {
  const frame = renderQmkEffectFrame({ effectId: effect.id, keys, timeMs: 12345, color: '#9B82FF', speed: 3, brightness: 5, activity: new Map() });
  assert.equal(Object.keys(frame).length, keys.length, `${effect.id} must render every LED`);
  for (const idx of indexes) assert.match(frame[idx], /^rgb\(\d+, \d+, \d+\)$/i, `${effect.id} must render LED ${idx}`);
}
const aurora = renderQmkEffectFrame({ effectId: 'rainbow_wave', keys, timeMs: 1000, paletteColors: COLOR_PALETTES.find(p=>p.id==='aurora').colors });
const sakura = renderQmkEffectFrame({ effectId: 'rainbow_wave', keys, timeMs: 1000, paletteColors: COLOR_PALETTES.find(p=>p.id==='sakura').colors });
assert.notDeepEqual(aurora, sakura, 'palette changes should alter rendered frame');
// Exercise every effect with every curated multi-stop palette so palette-aware
// branches cannot silently return malformed LED colours.
for (const palette of COLOR_PALETTES.filter(p=>p.colors.length)) {
  for (const effect of QMK_EFFECTS) {
    const frame = renderQmkEffectFrame({ effectId: effect.id, keys, timeMs: 8765, color: '#9B82FF', speed: 4, brightness: 5, activity: new Map([[95, 8400],[12,8600]]), paletteColors: palette.colors });
    assert.equal(Object.keys(frame).length, keys.length, `${effect.id}/${palette.id} should render every LED`);
    assert.ok(Object.values(frame).every(c=>/^rgb\(\d+, \d+, \d+\)$/i.test(c)), `${effect.id}/${palette.id} should return valid RGB colours`);
  }
}

const baseBrightness = renderQmkEffectFrame({ effectId:'solid_color', keys, timeMs:2000, color:'#9B82FF', brightness:5, brightnessScale:0.5, activity:new Map(), outputFormat:'rgb' });
const boostedBrightness = renderQmkEffectFrame({ effectId:'solid_color', keys, timeMs:2000, color:'#9B82FF', brightness:5, brightnessScale:1.5, activity:new Map(), outputFormat:'rgb' });
assert.ok(boostedBrightness[1].reduce((a,b)=>a+b,0) > baseBrightness[1].reduce((a,b)=>a+b,0), 'brightnessScale must brighten the actual RGB output');
const slowRainbow = renderQmkEffectFrame({ effectId:'rainbow_wave', keys, timeMs:4200, speed:0.75, activity:new Map(), outputFormat:'rgb' });
const fastRainbow = renderQmkEffectFrame({ effectId:'rainbow_wave', keys, timeMs:4200, speed:6, activity:new Map(), outputFormat:'rgb' });
assert.notDeepEqual(slowRainbow, fastRainbow, 'speed must change the actual rendered frame');
for (const effect of QMK_EFFECTS) {
  const rgbFrame=renderQmkEffectFrame({effectId:effect.id,keys,timeMs:9876,speed:4.5,brightness:5,brightnessScale:1.6,activity:new Map([[10,9000]]),paletteColors:COLOR_PALETTES[0].colors,outputFormat:'rgb'});
  assert.equal(Object.keys(rgbFrame).length,keys.length,`${effect.id} RGB frame must cover every LED`);
  for (const idx of indexes) assert.ok(Array.isArray(rgbFrame[idx]) && rgbFrame[idx].length===3 && rgbFrame[idx].every(v=>Number.isInteger(v)&&v>=0&&v<=255),`${effect.id} must produce valid integer RGB bytes for LED ${idx}`);
}


// Reactive multi-key / ghosting regression coverage. Several keys held together
// must all be represented in the same frame, and released keys must expire.
assert.equal(REACTIVE_ACTIVITY_TAIL_MS, 850, 'released reactive keys should have a short afterglow');
const simultaneousIndices = keys.filter(key=>Number(key.code)>0).slice(0,5).map(key=>Number(key.light_index));
assert.equal(new Set(simultaneousIndices).size, 5, 'test input set must contain five distinct LED indices');
const simultaneousActivity = new Map(simultaneousIndices.map(index=>[index,5000]));
const heldFrame = renderQmkEffectFrame({
  effectId:'solid_reactive_simple', keys, timeMs:5000, color:'#FF0000',
  activity:simultaneousActivity, heldReactiveKeys:new Set(simultaneousIndices),
  outputFormat:'rgb'
});
for(const index of simultaneousIndices){
  assert.ok(heldFrame[index][0]>220, `held key LED ${index} must remain independently lit`);
}

const burstFrame = renderQmkEffectFrame({
  effectId:'solid_reactive_simple', keys, timeMs:6000, color:'#FF0000',
  activity:new Map(simultaneousIndices.map(index=>[index,6000])),
  heldReactiveKeys:new Set(), outputFormat:'rgb'
});
for(const index of simultaneousIndices){
  assert.ok(burstFrame[index][0]>220, `simultaneous key-down LED ${index} must be rendered`);
}

const staleActivity = new Map([[simultaneousIndices[0],5000]]);
const staleFrame = renderQmkEffectFrame({
  effectId:'solid_reactive_simple', keys, timeMs:6000, color:'#FF0000',
  activity:staleActivity, heldReactiveKeys:new Set(), outputFormat:'rgb'
});
assert.equal(staleActivity.size,0,'released key activity must be removed after the tail');
assert.ok(staleFrame[simultaneousIndices[0]][0]<40,'expired reactive input must return to its dark idle level');

console.log(`Effects library OK: ${QMK_EFFECTS.length} effects x ${COLOR_PALETTES.filter(p=>p.colors.length).length} palettes, ${COLOR_PALETTES.length} palette choices, ${keys.length} LED slots; reactive multi-key/expiry checks passed.`);
// Compare temporal/spatial signatures with identical palette, multi-key input,
// and sampling times. Exact duplicate output is a regression.
const signatures=new Map();
for(const effect of QMK_EFFECTS){
 const samples=[];
 for(const timeMs of [1000,1333,1700,2500,4111,7900,12345,18765]){
  const activity=new Map([[indexes[8],timeMs-150],[indexes[35],timeMs-370],[indexes[59],timeMs-30]]);
  const frame=renderQmkEffectFrame({effectId:effect.id,keys,timeMs,activity,heldReactiveKeys:new Set([indexes[59]]),color:'#FF8060',outputFormat:'rgb'});
  samples.push(indexes.map(i=>frame[i].join(',')).join(';'));
 }
 const sig=samples.join('|');
 assert.ok(!signatures.has(sig),effect.id+' duplicates '+signatures.get(sig));signatures.set(sig,effect.id);
}
console.log('200 distinct sampled RGB signatures passed.');

const mockLayout={chasePath:Array.from({length:82},(_,i)=>i)};
const stageMs=140/(.5+3*.17);
const initialSort=pixelSortFrame(mockLayout,0,3);
assert.equal(new Set(initialSort.order).size,82);
assert.notDeepEqual(initialSort.order,mockLayout.chasePath);
for(let pass=0;pass<82;pass++){
 const frame=pixelSortFrame(mockLayout,(pass+.5)*stageMs,3);
 assert.equal(new Set(frame.order).size,82);
 assert.ok(Math.abs(frame.mix-.5)<1e-8);
 for(let i=0;i<82;i++)if(frame.order[i]!==frame.next[i])assert.ok(frame.next[i]===frame.order[i-1]||frame.next[i]===frame.order[i+1]);
}
assert.deepEqual(pixelSortFrame(mockLayout,82*stageMs+10,3).order,mockLayout.chasePath);
const clock=clockHandAngles(new Date(2026,0,1,12,15,30,500));
assert.ok(Math.abs(clock.minute-(30.5/60)*Math.PI/30)<1e-9);
assert.ok(Math.abs(clock.second-(30.5*Math.PI/30-Math.PI/2))<1e-9);
console.log('PASS: adjacent pixel swaps, sorted hold, and fractional local clock hands');
