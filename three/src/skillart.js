// Pictures for the skills, painted in code: a coloured ground and one or two signs per skill.
import { SKILLS } from './skills.js';
import { ELEM, lighter } from './data.js';

const TAU = Math.PI * 2;
/** The signs, each in a box from -1 to 1. `f` fills and `s` strokes the current path. */
const SIGN = {
  claws(c, f, s, n = 3) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .48; c.beginPath(); c.moveTo(x + .38, -.85); c.quadraticCurveTo(x - .02, -.1, x - .34, .85); c.quadraticCurveTo(x + .22, .1, x + .38, -.85); f(); } },
  paw(c, f) { c.beginPath(); c.ellipse(0, .35, .42, .36, 0, 0, TAU); f(); for (const [x, y] of [[-.58, -.05], [-.22, -.45], [.22, -.45], [.58, -.05]]) { c.beginPath(); c.ellipse(x, y, .17, .24, x * .5, 0, TAU); f(); } },
  leap(c, f, s) { c.beginPath(); c.moveTo(-.8, .65); c.quadraticCurveTo(-.1, -1, .5, .1); s(.2); c.beginPath(); c.moveTo(.85, .62); c.lineTo(.12, .3); c.lineTo(.72, -.22); c.closePath(); f(); c.beginPath(); c.moveTo(-.4, .8); c.lineTo(.8, .8); s(.1); },
  blade(c, f) { c.beginPath(); c.moveTo(0, -.95); c.lineTo(.17, -.68); c.lineTo(.13, .3); c.lineTo(-.13, .3); c.lineTo(-.17, -.68); c.closePath(); f(); c.beginPath(); c.rect(-.42, .3, .84, .14); f(); c.beginPath(); c.rect(-.08, .44, .16, .4); f(); c.beginPath(); c.arc(0, .88, .12, 0, TAU); f(); },
  blades(c, f, s) { for (const a of [-.55, .55]) { c.save(); c.rotate(a); SIGN.blade(c, f, s); c.restore(); } },
  axe(c, f) { c.beginPath(); c.rect(-.07, -.8, .14, 1.75); f(); c.beginPath(); c.moveTo(.05, -.62); c.quadraticCurveTo(.5, -.7, .75, -.95); c.quadraticCurveTo(.98, -.3, .75, .25); c.quadraticCurveTo(.5, 0, .05, -.1); c.closePath(); f(); },
  hammer(c, f) { c.beginPath(); c.rect(-.08, -.3, .16, 1.25); f(); c.beginPath(); c.moveTo(-.75, -.85); c.lineTo(.6, -.85); c.lineTo(.8, -.58); c.lineTo(.6, -.28); c.lineTo(-.75, -.28); c.closePath(); f(); },
  shield(c, f, s) { c.beginPath(); c.moveTo(0, -.9); c.quadraticCurveTo(.4, -.66, .76, -.68); c.quadraticCurveTo(.8, .4, 0, .95); c.quadraticCurveTo(-.8, .4, -.76, -.68); c.quadraticCurveTo(-.4, -.66, 0, -.9); f(); c.beginPath(); c.moveTo(0, -.6); c.lineTo(0, .6); c.moveTo(-.45, -.2); c.lineTo(.45, -.2); s(.09, 1); },
  heart(c, f) { c.beginPath(); c.moveTo(0, .85); c.bezierCurveTo(-1.35, -.1, -.65, -1.05, 0, -.38); c.bezierCurveTo(.65, -1.05, 1.35, -.1, 0, .85); f(); },
  roar(c, f, s) { c.beginPath(); c.moveTo(-.85, -.35); c.lineTo(-.2, -.55); c.lineTo(-.42, 0); c.lineTo(-.2, .55); c.lineTo(-.85, .35); c.closePath(); f(); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-.4, 0, .5 + i * .32, -.75, .75); s(.13); } },
  sun(c, f, s) { c.beginPath(); c.arc(0, 0, .36, 0, TAU); f(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, w = .13; c.beginPath(); c.moveTo(Math.cos(a - w) * .48, Math.sin(a - w) * .48); c.lineTo(Math.cos(a) * (i % 2 ? .78 : .98), Math.sin(a) * (i % 2 ? .78 : .98)); c.lineTo(Math.cos(a + w) * .48, Math.sin(a + w) * .48); f(); } },
  eye(c, f, s) { c.beginPath(); c.moveTo(-.95, 0); c.quadraticCurveTo(0, -.95, .95, 0); c.quadraticCurveTo(0, .95, -.95, 0); s(.13); c.beginPath(); c.arc(0, 0, .33, 0, TAU); f(); c.beginPath(); c.ellipse(0, 0, .08, .27, 0, 0, TAU); f(.12); },
  totem(c, f) { c.beginPath(); c.rect(-.1, -.1, .2, 1.05); f(); c.save(); c.translate(0, -.42); c.scale(.62, .62); SIGN.skull(c, f); c.restore(); c.beginPath(); c.rect(-.5, .22, 1, .12); f(); },
  skull(c, f) { c.beginPath(); c.arc(0, -.18, .68, Math.PI * .86, Math.PI * .14); c.lineTo(.38, .42); c.lineTo(.36, .82); c.lineTo(-.36, .82); c.lineTo(-.38, .42); c.closePath(); f(); for (const x of [-.29, .29]) { c.beginPath(); c.ellipse(x, -.08, .19, .22, 0, 0, TAU); f(.08); } c.beginPath(); c.moveTo(0, .16); c.lineTo(.09, .34); c.lineTo(-.09, .34); f(.08); for (const x of [-.16, 0, .16]) { c.beginPath(); c.rect(x - .02, .52, .04, .3); f(.08); } },
  flame(c, f) { c.beginPath(); c.moveTo(.08, -.98); c.bezierCurveTo(.2, -.5, .8, -.2, .66, .38); c.bezierCurveTo(.55, .85, .2, .95, 0, .95); c.bezierCurveTo(-.4, .95, -.72, .62, -.64, .2); c.bezierCurveTo(-.58, -.12, -.4, -.2, -.36, -.52); c.bezierCurveTo(-.12, -.35, -.14, -.15, -.08, 0); c.bezierCurveTo(.12, -.2, .18, -.55, .08, -.98); f(); c.beginPath(); c.moveTo(.05, .1); c.quadraticCurveTo(.42, .5, .02, .88); c.quadraticCurveTo(-.4, .6, .05, .1); f(1.5); },
  flames(c, f, s) { for (const [x, k] of [[-.6, .55], [.6, .55], [0, .85]]) { c.save(); c.translate(x, .85 - k * .9); c.scale(k * .75, k); SIGN.flame(c, f, s); c.restore(); } },
  ball(c, f, s) { c.beginPath(); c.moveTo(-.95, -.9); c.quadraticCurveTo(.3, -.6, .55, .02); c.lineTo(-.02, .55); c.quadraticCurveTo(-.55, .2, -.95, -.9); f(.6); c.beginPath(); c.arc(.3, .3, .46, 0, TAU); f(); c.beginPath(); c.arc(.36, .36, .22, 0, TAU); f(1.6); },
  balls(c, f, s) { for (const [x, y] of [[-.42, -.3], [.42, -.42], [.1, .4]]) { c.save(); c.translate(x, y); c.scale(.52, .52); SIGN.ball(c, f, s); c.restore(); } },
  bolt(c, f) { c.beginPath(); c.moveTo(.28, -.98); c.lineTo(-.55, .12); c.lineTo(-.06, .12); c.lineTo(-.3, .98); c.lineTo(.58, -.2); c.lineTo(.08, -.2); c.closePath(); f(); },
  bolts(c, f, s) { for (const [x, y, a] of [[-.5, -.05, .35], [.5, -.05, -.35], [0, .05, 0]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(.6, .8); SIGN.bolt(c, f, s); c.restore(); } },
  burst(c, f, s) { c.beginPath(); for (let i = 0; i < 24; i++) { const a = i * TAU / 24, r = i % 2 ? .42 : i % 4 ? .72 : .98; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); f(); c.beginPath(); c.arc(0, 0, .24, 0, TAU); f(1.6); },
  ring(c, f, s) { for (const r of [.42, .85]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); s(r > .5 ? .15 : .1); } c.beginPath(); c.arc(0, 0, .16, 0, TAU); f(); },
  chain(c, f, s) { c.beginPath(); c.moveTo(-.9, -.62); c.lineTo(-.4, .1); c.lineTo(-.1, -.45); c.lineTo(.35, .4); c.lineTo(.55, -.12); c.lineTo(.92, .62); s(.15); for (const [x, y] of [[-.9, -.62], [-.1, -.45], [.35, .4], [.92, .62]]) { c.beginPath(); c.arc(x, y, .15, 0, TAU); f(1.4); } },
  steps(c, f) { for (const [x, y, a] of [[-.38, .42, -.1], [.32, -.38, .1]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, -.12, .2, .32, 0, 0, TAU); f(); c.beginPath(); c.ellipse(.02, .36, .14, .15, 0, 0, TAU); f(); c.restore(); } },
  drop(c, f) { c.beginPath(); c.moveTo(0, -.95); c.bezierCurveTo(.2, -.4, .66, 0, .62, .42); c.bezierCurveTo(.55, 1.12, -.55, 1.12, -.62, .42); c.bezierCurveTo(-.66, 0, -.2, -.4, 0, -.95); f(); },
  bone(c, f) { c.save(); c.rotate(.75); c.beginPath(); c.rect(-.11, -.62, .22, 1.24); f(); for (const y of [-.68, .68]) for (const x of [-.17, .17]) { c.beginPath(); c.arc(x, y, .2, 0, TAU); f(); } c.restore(); },
  shards(c, f) { for (const a of [-.5, 0, .5]) { c.save(); c.translate(0, .85); c.rotate(a); c.beginPath(); c.moveTo(0, -1.75); c.lineTo(.13, -1); c.lineTo(.08, -.35); c.lineTo(-.08, -.35); c.lineTo(-.13, -1); c.closePath(); f(); c.restore(); } },
  spear(c, f) { c.save(); c.rotate(.75); c.beginPath(); c.moveTo(0, -1.15); c.lineTo(.24, -.45); c.lineTo(.08, -.35); c.lineTo(.07, 1.05); c.lineTo(-.07, 1.05); c.lineTo(-.08, -.35); c.lineTo(-.24, -.45); c.closePath(); f(); c.restore(); },
  cage(c, f, s) { for (const x of [-.62, -.22, .22, .62]) { c.beginPath(); c.moveTo(x, .9); c.quadraticCurveTo(x * 1.35, -.1, x * .45, -.92); s(.15); } c.beginPath(); c.moveTo(-.75, .28); c.lineTo(.75, .28); s(.11); },
  hand(c, f) { c.beginPath(); c.moveTo(-.34, .95); c.lineTo(-.42, .1); c.lineTo(-.78, -.3); c.lineTo(-.6, -.42); c.lineTo(-.34, -.18); c.lineTo(-.42, -.82); c.lineTo(-.24, -.86); c.lineTo(-.12, -.28); c.lineTo(-.04, -.98); c.lineTo(.14, -.98); c.lineTo(.16, -.28); c.lineTo(.36, -.84); c.lineTo(.52, -.78); c.lineTo(.4, -.14); c.lineTo(.66, -.44); c.lineTo(.8, -.32); c.lineTo(.42, .32); c.lineTo(.34, .95); c.closePath(); f(); },
  cloud(c, f) { for (const [x, y, r] of [[-.45, .2, .4], [.45, .22, .4], [0, -.2, .52], [0, .32, .42]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); f(); } },
  golem(c, f) { c.beginPath(); c.moveTo(-.24, -.92); c.lineTo(.24, -.92); c.lineTo(.3, -.55); c.lineTo(.85, -.4); c.lineTo(.92, .4); c.lineTo(.62, .42); c.lineTo(.5, -.02); c.lineTo(.42, .95); c.lineTo(.1, .95); c.lineTo(0, .5); c.lineTo(-.1, .95); c.lineTo(-.42, .95); c.lineTo(-.5, -.02); c.lineTo(-.62, .42); c.lineTo(-.92, .4); c.lineTo(-.85, -.4); c.lineTo(-.3, -.55); c.closePath(); f(); for (const x of [-.1, .1]) { c.beginPath(); c.arc(x, -.72, .06, 0, TAU); f(1.8); } },
  bow(c, f, s) { c.beginPath(); c.arc(-.55, 0, 1, -1.05, 1.05); s(.14); c.beginPath(); c.moveTo(-.05, -.86); c.lineTo(-.05, .86); s(.05); c.beginPath(); c.moveTo(-.9, 0); c.lineTo(.7, 0); s(.09); c.beginPath(); c.moveTo(.98, 0); c.lineTo(.58, -.2); c.lineTo(.58, .2); f(); },
  spiral(c, f, s) { c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .24, r = .05 + i * .0148; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } s(.15); },
  gauntlet(c, f) { c.beginPath(); c.moveTo(-.45, .95); c.lineTo(-.55, .3); c.lineTo(.5, .3); c.lineTo(.42, .95); f(); c.beginPath(); c.moveTo(-.5, .2); c.lineTo(-.6, -.5); c.lineTo(-.3, -.72); c.lineTo(.5, -.72); c.lineTo(.66, -.45); c.lineTo(.5, .2); f(); for (const x of [-.32, -.05, .22, .48]) { c.beginPath(); c.arc(x, -.62, .16, 0, TAU); f(1.25); } },
  down(c, f) { for (const y of [-.55, .2]) { c.beginPath(); c.moveTo(-.65, y - .25); c.lineTo(0, y + .3); c.lineTo(.65, y - .25); c.lineTo(.65, y + .1); c.lineTo(0, y + .66); c.lineTo(-.65, y + .1); f(); } },
  grave(c, f) { c.beginPath(); c.moveTo(-.52, .7); c.lineTo(-.52, -.35); c.quadraticCurveTo(-.5, -.95, 0, -.95); c.quadraticCurveTo(.5, -.95, .52, -.35); c.lineTo(.52, .7); f(); c.beginPath(); c.rect(-.07, -.65, .14, .8); f(.25); c.beginPath(); c.rect(-.28, -.42, .56, .13); f(.25); c.beginPath(); c.rect(-.9, .7, 1.8, .2); f(.7); },
};
/** Sign for each skill, with a second small one in the corner for some. */
const ART = {
  '': 'blade', savage_swipe: 'claws', twin_claws: ['claws', 2], bound: 'leap', thundering_blow: ['hammer', 0, 'burst'], hurled_blade: 'blades', steady_claws: ['claws', 4, 'eye'], pounce: ['paw', 0, 'leap'], flurry: ['claws', 5], whirling_mane: ['spiral', 0, 'claws'], berserk_rage: ['heart', 0, 'claws'],
  blade_mastery: 'blades', axe_mastery: 'axe', hammer_mastery: 'hammer', shield_guard: 'shield', leonin_vigor: 'heart', thick_hide: ['shield', 0, 'paw'], prides_hunger: ['drop', 0, 'claws'], fleet_paws: 'steps', relentless: ['spiral', 0, 'steps'], unbowed: ['shield', 0, 'heart'],
  fearsome_roar: 'roar', scavenge: ['bone', 0, 'heart'], provoke: ['eye', 0, 'roar'], ajanis_presence: ['sun', 0, 'shield'], battle_cry: ['roar', 0, 'down'], hunters_eye: 'eye', prides_strength: ['paw', 0, 'sun'], thunderous_roar: ['roar', 0, 'burst'], grim_totem: 'totem', crusade: 'sun',
  shock: ['ball', 0, 'bolt'], inner_fire: ['heart', 0, 'flame'], flame_slash: ['blade', 0, 'flame'], flamewake: ['steps', 0, 'flame'], fireball: 'ball', wall_of_fire: 'flames', fervor: ['flame', 0, 'steps'], fireblast: 'burst', gauntlet: 'gauntlet', fire_elemental: 'golem',
  fling: 'bolt', spark_volley: 'bolts', static_discharge: ['ring', 0, 'bolt'], lightning_bolt: ['bolt', 0, 'burst'], electro_nova: ['burst', 0, 'bolt'], chain_lightning: 'chain', firewalk: 'steps', living_storm: ['cloud', 0, 'bolt'], mana_barrier: ['shield', 0, 'drop'], storm_mastery: ['eye', 0, 'bolt'],
  lava_spike: 'spear', flame_ward: 'shield', pyroclasm: 'ring', magma_blast: ['ball', 0, 'burst'], searing_aegis: ['shield', 0, 'burst'], volcanic_eruption: 'balls', rain_of_embers: ['down', 0, 'flame'], fiery_mantle: ['flame', 0, 'shield'], flame_wave: ['ring', 0, 'flames'], firebrand: ['flame', 0, 'sun'],
  death_mastery: 'skull', raise_dead: 'grave', grave_golem: 'golem', bone_archers: 'bow', golem_mastery: ['golem', 0, 'sun'], blood_golem: ['golem', 0, 'drop'], deathless_host: ['skull', 0, 'heart'], bone_golem: ['golem', 0, 'bone'], flesh_golem: ['golem', 0, 'hand'], unearth: ['grave', 0, 'hand'],
  drain_life: ['drop', 0, 'heart'], bone_splinters: 'shards', bone_shroud: ['shield', 0, 'bone'], grasp: 'hand', grisly_spectacle: ['burst', 0, 'skull'], death_cloud: 'cloud', bone_spear: 'spear', bone_cage: 'cage', pestilence: ['cloud', 0, 'skull'], soul_reap: ['skull', 0, 'spiral'],
  agony_warp: 'spiral', darkness: ['eye', 0, 'cloud'], weakness: 'down', torment: ['heart', 0, 'shards'], terror: ['skull', 0, 'roar'], delirium: ['spiral', 0, 'eye'], dread: ['eye', 0, 'skull'], vampiric_embrace: ['drop', 0, 'skull'], lure: ['hand', 0, 'eye'], deaths_hold: ['hand', 0, 'skull'],
};
const HUES = { ajani: ['#ffb45a', '#ffd98a', '#ffe9b8'], chandra: ['#ff8a3a', '#fff07a', '#ff6a3a'], liliana: ['#7ae8a0', '#c8e0b0', '#c080ff'] };
export function skillColor(id) { const s = SKILLS[id]; if (!s) return '#d8c8a8'; return ELEM[s.elem] || (s.kind === 'summon' && s.hero !== 'liliana' ? '#ff8a3a' : HUES[s.hero][s.tab]); }

const cache = {};
/** The picture of a skill as a data URL. */
export function skillPicture(id) {
  if (cache[id]) return cache[id]; const S = 112, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), col = skillColor(id), passive = SKILLS[id]?.kind === 'passive', [main, n, small] = [].concat(ART[id] || 'burst');
  let g = c.createRadialGradient(S * .5, S * .42, 4, S * .5, S * .5, S * .72); const mix = k => shade(col, k); g.addColorStop(0, passive ? '#4a4236' : mix(.42)); g.addColorStop(.55, passive ? '#241f1a' : mix(.17)); g.addColorStop(1, '#070506'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.globalAlpha = .16; for (let i = 0; i < 26; i++) { const a = i * 2.4 + id.length, r = S * (.1 + (i * 37 % 50) / 90); c.fillStyle = i % 2 ? '#000' : col; c.beginPath(); c.arc(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 4 + i * 7 % 13, 0, TAU); c.fill(); } c.globalAlpha = 1;
  const sign = (name, x, y, r, arg) => {
    c.save(); c.translate(x, y); c.scale(r, r); c.lineCap = c.lineJoin = 'round'; const gr = c.createLinearGradient(-.6, -1, .6, 1); gr.addColorStop(0, lighter(col, .75)); gr.addColorStop(.5, col); gr.addColorStop(1, shade(col, .5));
    const tint = k => k === undefined ? gr : k > 1 ? lighter(col, .85) : k < .3 ? '#0b0708' : shade(col, k), glow = () => { c.shadowColor = passive ? '#000' : col; c.shadowBlur = passive ? 5 : 12; };
    const fill = k => { if (k === undefined) { c.lineWidth = .1; c.strokeStyle = '#0a0607'; c.stroke(); glow(); } c.fillStyle = tint(k); c.fill(); c.shadowBlur = 0; }, line = (w, dark) => { c.lineWidth = w + .1; c.strokeStyle = '#0a0607'; if (!dark) c.stroke(); c.lineWidth = w; glow(); c.strokeStyle = dark ? shade(col, .35) : gr; c.stroke(); c.shadowBlur = 0; };
    SIGN[name](c, fill, line, arg || undefined); c.restore();
  };
  sign(main, S / 2 - (small ? S * .05 : 0), S / 2 - (small ? S * .05 : 0), S * (small ? .32 : .36), n); if (small) { c.fillStyle = 'rgba(8,5,6,.8)'; c.beginPath(); c.arc(S * .77, S * .77, S * .185, 0, TAU); c.fill(); sign(small, S * .77, S * .77, S * .125); }
  g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  return cache[id] = cv.toDataURL();
}
const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
