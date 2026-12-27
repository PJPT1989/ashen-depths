// Pictures of models: node tools/lab.mjs out.jpg "x,y,z:tx,ty,tz[:fov]" gap spec ... (specs: see src/lab.js)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { serve, GPU } from './serve.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), root = new URL('..', import.meta.url).pathname, [out, view, gap, ...specs] = process.argv.slice(2);
mkdirSync('/tmp/ih-lab', { recursive: true }); await build({ bundle: true, format: 'esm', target: 'es2022', entryPoints: [root + 'src/lab.js'], outfile: '/tmp/ih-lab/lab.js' });
writeFileSync('/tmp/ih-lab/index.html', '<!doctype html><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script type="module" src="lab.js"></script>');
const s = await serve(['/tmp/ih-lab', root + 'public']), b = await chromium.launch({ args: GPU }), p = await b.newPage({ viewport: { width: 1400, height: 760 } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('PAGE', e.message));
await p.goto(s.url); await p.waitForFunction('window.ready', null, { timeout: 60000 });
const [from, to, fov] = view.split(':').map(a => a.split(',').map(Number)); await p.evaluate(([l, g]) => lab.show(l, g), [specs, +gap]);
const img = await p.evaluate(v => { lab.shot(...v); return document.querySelector('canvas').toDataURL('image/jpeg', .9); }, [from, to, fov?.[0]]); writeFileSync(out, Buffer.from(img.split(',')[1], 'base64')); await b.close(); s.close();
