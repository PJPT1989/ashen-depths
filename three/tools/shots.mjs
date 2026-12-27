// Runs the built game (dist/) in a browser and takes pictures:
//   node tools/shots.mjs '<page query>' '<script>'      pictures land in $OUT (/tmp/ih3d)
// The draw loop is off (?hold); in the script use play(seconds), draw(), await shot(name), go(area),
// hero(cls, level), and `main` (the game itself).
import { writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve, GPU } from './serve.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const root = new URL('..', import.meta.url).pathname, out = process.env.OUT || '/tmp/ih3d/', [W, H] = (process.env.SIZE || '1600x900').split('x').map(Number); await mkdir(out, { recursive: true });
const s = await serve([root + 'dist']), b = await chromium.launch({ args: GPU }), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1) }); let bad = 0;
p.on('console', m => { if (/GPU stall|willReadFrequently/.test(m.text())) return; if (m.type() === 'error') bad++; if (m.type() !== 'info') console.log(m.type(), m.text().slice(0, 2500)); });
p.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.stack?.slice(0, 900)); }); p.on('response', r => { if (r.status() >= 400) { bad++; console.log(r.status(), r.url()); } });
await p.exposeFunction('save', async n => { await writeFile(`${out}/${n}.jpg`, await p.screenshot({ type: 'jpeg', quality: 90 })); });
await p.goto(`${s.url}?hold&${process.argv[2] || ''}`); await p.waitForFunction('window.ready || window.failed', null, { timeout: 90000 });
if (await p.evaluate('window.failed')) process.exit(1);
await p.evaluate(() => {
  const M = window.main, g = M.game; g.saver.now = () => {}; window.play = s => { for (let t = 0; t < s; t += .05) M.step(.05); }; window.draw = () => { M.step(.001); M.draw(); }; window.shot = async n => { draw(); await save(n); };
  window.hero = (c, lvl = 1) => { M.begin(c); const p = g.player; for (let i = 1; i < lvl; i++) { p.level++; p.statPoints += 5; p.skillPoints++; } p.recalc(); p.hp = p.st.max_hp; p.mp = p.st.max_mp; M.ui.msgT = 0; return p; };
  window.go = i => { g.areas[i].waypoint = true; g.loadArea(i, 'start'); M.ui.msgT = 0; };
});
const t0 = Date.now(), r = await p.evaluate(`(async () => { ${process.argv[3] || 'await shot("page")'} })()`); if (r !== undefined) console.log(JSON.stringify(r)); console.log(`${Date.now() - t0} ms`);
await b.close(); s.close(); process.exit(bad ? 1 : 0);
