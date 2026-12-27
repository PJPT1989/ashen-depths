// Everything flat over the picture: the bar with life and mana, the pack, the hero's numbers, the
// skill tree, trading, waypoints, the map, names over loot and people, the title and death screens.
import { AREAS, CLASSES, CLASS_ORDER, RARITY, MODS, clamp, dist, hitChance, mlvl, typeName } from './data.js';
import { describe, SLOT_NAMES, EQUIP_SLOTS } from './items.js';
import { SKILLS, TABS, ROW_LVL, RESOURCE, MAX_POINTS, isPassive, reqLevel, ofHero, ofTab, resolve, lines } from './skills.js';
import { xpNeeded } from './hero.js';
import { potion } from './game.js';
import { summary } from './save.js';
import { skillPicture, skillColor } from './skillart.js';
import { itemPicture } from './itemart.js';

const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const set = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; if (k in e.style) e.style[k] = v; else e[k] = v; } };
const STATS = { str: ['Strength', '+1% weapon damage'], dex: ['Dexterity', '+5 attack rating, block'], vit: ['Vitality'], ene: ['Energy'] };
/** Places on the paper doll, in cells: left, top, width, height. */
const DOLL = { mainhand: [0, 1.3, 2, 4], helm: [4, 0, 2, 2], amulet: [6.5, 1, 1, 1], armor: [4, 2.2, 2, 3], offhand: [8, 1.3, 2, 4], gloves: [0, 5.7, 2, 2], ring1: [2.6, 5.7, 1, 1], belt: [4, 5.6, 2, 1], ring2: [6.4, 5.7, 1, 1], boots: [8, 5.7, 2, 2] };
const box = (x, y, w, h) => `left:calc(var(--c)*${x});top:calc(var(--c)*${y});width:calc(var(--c)*${w});height:calc(var(--c)*${h})`;

/** A glass ball filled to a level, with a slow swell on the surface. */
class Orb {
  constructor() { this.cv = el('canvas', { width: 160, height: 160 }); this.text = el('span'); this.root = el('div', { class: 'orb' }, this.cv, this.text); this.f = 1; }
  draw(f, col, deep, text, t) {
    this.f += (f - this.f) * .12; if (this.text.textContent !== text) this.text.textContent = text; const c = this.cv.getContext('2d'), y0 = 160 * (1 - this.f); c.clearRect(0, 0, 160, 160);
    if (this.f > .004) { const g = c.createRadialGradient(62, 50, 6, 80, 86, 92); g.addColorStop(0, col); g.addColorStop(.5, col); g.addColorStop(1, deep); for (const [a, ph, up] of [[.45, 0, 3], [1, 1.7, 0]]) { c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.moveTo(0, 160); for (let x = 0; x <= 160; x += 8) c.lineTo(x, y0 - up + Math.sin(x * .05 + t * 1.6 + ph) * 2.6); c.lineTo(160, 160); c.fill(); } c.globalAlpha = 1; }
    let g = c.createRadialGradient(80, 80, 44, 80, 80, 82); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = g; c.fillRect(0, 0, 160, 160); g = c.createRadialGradient(58, 34, 2, 58, 38, 44); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(60, 38, 42, 24, -.35, 0, 7); c.fill();
  }
}

export class UI {
  constructor(main) {
    this.main = main; this.root = document.querySelector('#ui'); this.over = document.querySelector('#over'); this.ctx = this.over.getContext('2d'); this.floats = []; this.labels = []; this.hotSkill = ''; this.tab = 0; this.msgT = 0; this.noteT = 0; this.replace = ''; this.mapOn = false; this.mx = this.my = 0; this.build(); this.play(false);
  }
  get p() { return this.main.game?.player; }
  get g() { return this.main.game; }

  build() {
    const b = (text, on, cls = '') => el('button', { class: cls, onclick: on }, text), panel = (id, title, cls, ...kids) => { const h = el('h2', {}, title), e = el('div', { id, class: 'panel ' + cls, hidden: true }, el('header', {}, h, b('x', () => this.shut(id))), ...kids); e.head = h; this.root.append(e); return e; };
    this.P = {};
    // the bar
    this.life = new Orb(); this.mana = new Orb(); const slot = (cls, on, tip) => { const e = el('button', { class: 'slot ' + cls, onclick: on, onmouseenter: tip, onmouseleave: () => this.tip() }, el('u'), el('em'), el('b')); [e.shade, e.key, e.num] = e.children; return e; };
    this.pots = ['hp', 'mp'].map((k, i) => { const e = slot('', () => this.p.drink(k), () => this.tip(`<h4>${i ? 'Mana' : 'Healing'} Draught</h4><p>${i ? 'Refills your mana' : 'Heals you'} over a few seconds.</p><div class="dim">Press ${'QW'[i]}. ${this.p.belt[k]} of ${this.p.st.belt_cap} in your belt.</div>`)); e.key.textContent = 'QW'[i]; e.pot = k; return e; });
    this.mouse = [0, 1].map(i => { const e = slot('big', () => this.pick(i), () => { this.skillTip(this.p.bar[i], i ? 'Right mouse button. Click to choose another.' : 'Left mouse button. Click to choose another.'); }); e.num.textContent = i ? 'R' : 'L'; return e; });
    this.keys = [0, 1, 2, 3].map(k => { const e = slot('', () => { this.p.selectKey(k); this.refresh(); }, () => this.p.keys[k] && this.skillTip(this.p.keys[k])); e.key.textContent = k + 1; return e; });
    const tab = (name, key, on) => { const s = el('small', {}, key), e = el('button', { class: 'tab', onclick: on }, name, s); e.small = s; return e; }; this.tabs = { char: tab('Hero', 'C', () => this.toggle('char')), skills: tab('Skills', 'S', () => this.toggle('skills')) };
    this.xp = el('i'); this.info = [el('span'), el('span'), el('span')]; this.bottom = el('div', { id: 'bottom' }, this.life.root, el('div', { id: 'deck' }, el('div', { id: 'xp' }, this.xp), el('div', { id: 'slots' }, ...this.pots, el('div', { class: 'gap' }), this.mouse[0], ...this.keys, this.mouse[1], el('div', { class: 'gap' }), this.tabs.char, this.tabs.skills, tab('Bag', 'I', () => this.toggle('bag')), tab('Map', 'Tab', () => this.toggle('map')), tab('Portal', 'T', () => this.g.townPortal())), el('div', { id: 'info' }, ...this.info)), this.mana.root); this.root.append(this.bottom);
    // foe, message, small lines
    this.foe = el('div', { id: 'target', hidden: true }, el('h3'), el('div', {}, el('i')), el('p')); this.msg = el('div', { id: 'msg' }, el('h2'), el('p')); this.noteE = el('div', { id: 'note' }); this.saved = el('button', { class: 'flat', onclick: () => this.main.saver.login() }); this.savedBox = el('div', { id: 'saved' }, this.saved); this.mapName = el('h2', { id: 'mapname', hidden: true }); this.root.append(this.foe, this.msg, this.noteE, this.savedBox, this.mapName);
    // the pack and the traders' goods
    this.doll = el('div', { class: 'doll' }); this.cells = el('div', { class: 'cells', style: 'height:calc(var(--c)*4)' }); this.gold = el('div', { class: 'gold' }); this.P.bag = panel('bag', 'Inventory', 'right', this.doll, this.cells, this.gold, el('p', { class: 'hint', style: 'width:calc(var(--c)*10)' }, 'Click to pick up and put down. Right-click to wear an item. Charms work while carried. Click the ground to drop what you hold.'));
    this.shop = el('div', { class: 'cells', style: 'height:calc(var(--c)*10)' }); this.P.trade = panel('trade', '', 'left', this.shop, el('p', { class: 'hint', style: 'width:calc(var(--c)*10)' }, 'Click to buy. Right-click your own items to sell them, or drop the item on your cursor here.'));
    for (const [e, f] of [[this.doll, 'dollClick'], [this.cells, 'bagClick'], [this.shop, 'shopClick']]) { e.addEventListener('pointerdown', v => { v.preventDefault(); this[f](v); this.refresh(); }); e.addEventListener('pointermove', v => this.over2(e, v)); e.addEventListener('pointerleave', () => { this.tip(); this.ghost?.remove(); }); }
    this.held = el('div', { id: 'held', hidden: true }); this.tipE = el('div', { id: 'tip', hidden: true });
    // hero, skills, picker, waypoints, talk, menu
    this.charBody = el('div'); this.P.char = panel('char', '', 'left', this.charBody); this.skillBody = el('div'); this.P.skills = panel('skills', '', 'left', this.skillBody);
    this.pickBody = el('div'); this.P.picker = el('div', { id: 'picker', class: 'panel', hidden: true }, el('p', { class: 'hint' }, 'Choose a skill. Press 1-4 over one to put it on that key.'), this.pickBody); this.root.append(this.P.picker);
    this.wayBody = el('div'); this.P.way = panel('way', 'Waypoints', 'mid', this.wayBody); this.talkBody = el('p', { style: 'margin:0' }); this.P.talk = panel('talk', '', 'mid', this.talkBody);
    const au = this.main.audio; this.menuB = { sound: b('', () => { au.mute(); this.menuText(); }), music: b('', () => { au.muteMusic(); this.menuText(); }), quality: b('', () => { this.main.setQuality((this.main.quality + 1) % 3); this.menuText(); }) };
    this.P.menu = panel('menu', 'Paused', 'mid', b('Back to the game', () => this.shut('menu')), this.menuB.sound, this.menuB.music, this.menuB.quality, b('Save and return to the title', () => { this.shut('menu'); this.main.toTitle(); }));
    // covers
    this.cards = el('div', { class: 'cards' }); this.saveLine = el('button', { class: 'flat', onclick: () => this.main.saver.login() }); this.qualityLine = el('button', { class: 'flat', onclick: () => { this.main.setQuality((this.main.quality + 1) % 3); this.menuText(); } });
    const keys = [['Left click', 'walk, fight'], ['Right click', 'use a skill'], ['1 2 3 4', 'change skill'], ['Q W', 'drink'], ['S', 'skill tree'], ['C I Tab', 'hero, bag, map'], ['T', 'town portal'], ['M N', 'sound, music'], ['Esc', 'pause']];
    this.titleE = el('div', { id: 'title', class: 'cover' }, el('h1', {}, 'Innistrad Horrors'), el('h2', {}, 'Act I · The Black Mire'), el('p', { class: 'lore' }, 'Sheoldred, the Apocalypse stirs beneath the swamp, and her oil raises the dead.', el('br'), 'From Mirewatch, eight roads lead down into the black mire.'), this.cards, el('div', { class: 'keys' }, ...keys.map(([k, t]) => el('span', {}, el('b', {}, k), ' ' + t))), el('footer', {}, this.saveLine, this.qualityLine));
    this.deadE = el('div', { id: 'dead', class: 'cover', hidden: true }, el('h1', {}, 'You have fallen'), el('p', {}, 'The mire keeps a tithe of your gold. You wake by the fire in Mirewatch.'), el('button', { class: 'huge', onclick: () => { this.deadE.hidden = true; this.g.revive(); } }, 'Rise again')); this.root.append(this.titleE, this.deadE, this.held, this.tipE);
  }
  resize(w, h) { this.w = w; this.h = h; const k = clamp(Math.min(w / 1360, h / 790), .62, 2.4); document.documentElement.style.fontSize = 16 * k + 'px'; this.k = k; const r = Math.min(2, devicePixelRatio || 1); this.over.width = w * r; this.over.height = h * r; this.ctx.setTransform(r, 0, 0, r, 0, 0); this.refresh(); }
  moved(e) { this.mx = e.clientX; this.my = e.clientY; this.placeTip(); }
  cursor(kind) { const c = document.querySelector('#view'); if (c.className !== kind) c.className = kind; }

  // --- screens ---
  title() { this.close(); this.titleE.hidden = false; this.deadE.hidden = true; this.show(false); this.msgT = 0; this.replace = ''; this.main.saver.onChange = () => this.heroes(); this.heroes(); this.menuText(); }
  play(on = true) { this.titleE.hidden = on; this.show(on); this.saveText(); this.refresh(); }
  show(on) { for (const e of [this.bottom, this.savedBox]) e.hidden = !on; if (!on) this.foe.hidden = true; }
  dead() { this.close(); this.deadE.hidden = false; }
  heroes() {
    const sv = this.main.saver; this.cards.replaceChildren(...CLASS_ORDER.map(c => {
      const d = CLASSES[c], s = d.stats, old = sv.saves[c], again = this.replace === c, go = saved => { this.replace = ''; this.main.begin(c, saved); };
      return el('div', { class: 'card' }, el('button', { onclick: () => go(old?.data) }, el('h3', {}, d.name), el('p', {}, d.role), old ? el('b', {}, 'Continue · ' + summary(old.data)) : el('span', { class: 'dim' }, `Str ${s.str} · Dex ${s.dex} · Vit ${s.vit} · Ene ${s.ene}`)),
        old ? el('button', { class: 'flat', style: again ? 'color:#ff8a6a' : '', onclick: () => { if (again) { sv.remove(c); go(); } else { this.replace = c; this.heroes(); } } }, again ? 'Click again: the saved hero is lost' : `Start a new ${d.name.split(' ')[0]}`) : null);
    }));
    const L = this.saveLine; L.disabled = true; L.style.color = ''; if (sv.mode === 'local') L.textContent = 'Your heroes are saved on this computer as you play.'; else if (sv.mode === 'none') L.textContent = 'This copy of the game does not save.'; else if (!sv.listed) L.textContent = 'Looking for your saved heroes...'; else if (sv.signedIn) L.textContent = `Your heroes are saved to your shop account (${sv.email}) as you play.`; else { L.textContent = 'Log in to your shop account to save your heroes (opens a new tab, then come back here).'; L.disabled = false; L.style.color = 'var(--gold)'; } this.saveText();
  }
  saveText() { const sv = this.main.saver; if (!sv) return; const out = sv.mode === 'shop' && !sv.signedIn; this.saved.disabled = !out; this.saved.textContent = sv.mode === 'none' ? 'Not saving' : out ? 'Not saving: log in to your shop account' : sv.error ? `Not saved: ${sv.error}` : sv.lastSaved ? `Saved ${sv.lastSaved}` : ''; }
  menuText() { const a = this.main.audio; this.menuB.sound.textContent = `Sound: ${a.muted ? 'off' : 'on'} (M)`; this.menuB.music.textContent = `Music: ${a.quiet ? 'off' : 'on'} (N)`; this.menuB.quality.textContent = `Quality: ${['low', 'medium', 'high'][this.main.quality]} (L)`; this.qualityLine.textContent = `Quality: ${['low, for slow computers', 'medium', 'high, for fast computers'][this.main.quality]} (L)`; }

  // --- what the rules say ---
  message(title, sub, secs) { const [h, p] = this.msg.children; h.textContent = title; p.textContent = sub; this.msgT = secs; }
  note(t) { this.noteE.textContent = t; this.noteT = 1.8; this.menuText(); }
  floater(at, text, color) { this.floats.push({ x: at.x, y: at.y, text: String(text), color, life: 1, side: (Math.random() - .5) * 26 }); if (this.floats.length > 60) this.floats.shift(); }
  dialog(name, text) { this.P.talk.head.textContent = name; this.talkBody.textContent = text; this.P.talk.hidden = false; }
  waypoints() { const g = this.g; this.wayBody.replaceChildren(el('div', { class: 'dim' }, 'Act I'), ...AREAS.map((a, i) => el('button', { disabled: !g.areas[i].waypoint || i === g.area, onclick: () => g.travel(i) }, g.areas[i].waypoint ? a.name + (i === g.area ? '   (you are here)' : '') : '· · ·'))); this.P.way.hidden = false; }
  trade(role, name) { this.role = role; this.P.trade.head.textContent = name; this.P.char.hidden = this.P.skills.hidden = true; this.P.trade.hidden = this.P.bag.hidden = false; this.refresh(); }
  get trading() { return !this.P.trade.hidden; }
  get paused() { return !this.P.menu.hidden; }

  // --- opening and closing ---
  shut(id) { if (id === 'trade') { this.close(); return; } this.P[id].hidden = true; if (id === 'bag') this.P.trade.hidden = true; this.hotSkill = ''; this.tip(); }
  close() { for (const k in this.P) this.P[k].hidden = true; this.hotSkill = ''; this.tip(); }
  escape() { if (this.g.state === 'title' || !this.deadE.hidden) return; if (Object.values(this.P).some(e => !e.hidden)) this.close(); else { this.menuText(); this.P.menu.hidden = false; } }
  toggle(id) {
    if (id === 'map') { this.mapOn = !this.mapOn; this.mapName.hidden = !this.mapOn; return; } const e = this.P[id], on = e.hidden; if (!on) { this.shut(id); return; } if (id !== 'bag') { this.P.char.hidden = this.P.skills.hidden = this.P.trade.hidden = true; } if (id === 'skills') this.P.picker.hidden = true; e.hidden = false; this.main.audio?.play('page'); this.refresh();
  }
  refresh() { const p = this.p; if (!p || !this.main.world) return; if (!this.P.bag.hidden) this.drawBag(); if (this.trading) this.drawShop(); if (!this.P.char.hidden) this.drawChar(); if (!this.P.skills.hidden) this.drawSkills(); this.held.hidden = !p.held; if (p.held && this.heldIs !== p.held) { this.heldIs = p.held; this.held.style.cssText = `width:calc(var(--c)*${p.held.w});height:calc(var(--c)*${p.held.h})`; this.held.replaceChildren(this.pic(p.held)); } this.placeTip(); this.main.dressed?.(); }

  // --- the pack ---
  /** A fresh copy of an item's picture, since one canvas can only be in one place. */
  pic(it) { const src = itemPicture(this.main.renderer, it, this.p.cls), c = el('canvas', { width: src.width, height: src.height }); c.getContext('2d').drawImage(src, 0, 0); return c; }
  tile(it, cls, style) { const e = el('div', { class: `${cls} ${it.rarity}${it.type !== 'potion' && !this.p.canUse(it) ? ' no' : ''}`, style }, this.pic(it)); e.it = it; return e; }
  drawBag() {
    const p = this.p; this.gold.textContent = `${p.gold} gold`; this.doll.replaceChildren(...EQUIP_SLOTS.map(s => { const it = p.equip[s], st = box(...DOLL[s]); let e; if (it) e = this.tile(it, 'eq', st); else e = el('div', { class: 'eq', style: st }, SLOT_NAMES[s]); if (p.held && p.accepts(s, p.held)) e.classList.add(p.canUse(p.held) ? 'ok' : 'no'); e.dataset.slot = s; return e; }));
    this.cells.replaceChildren(...p.inv.map(it => this.tile(it, 'it', box(it.gx, it.gy, it.w, it.h))));
  }
  drawShop() { this.shop.replaceChildren(...(this.g.stock[this.role] || []).map(it => this.tile(it, 'it', box(it.gx, it.gy, it.w, it.h)))); }
  cell(e, v) { const r = e.getBoundingClientRect(), c = r.width / 10; return [(v.clientX - r.left) / c, (v.clientY - r.top) / c]; }
  dropCell(v) { const it = this.p.held, [x, y] = this.cell(this.cells, v); return [clamp(Math.floor(x - it.w / 2 + .5), 0, 10 - it.w), clamp(Math.floor(y - it.h / 2 + .5), 0, 4 - it.h)]; }
  dollClick(v) { const s = v.target.closest?.('.eq')?.dataset.slot, p = this.p; if (!s) return; if (v.button === 0) p.clickSlot(s); else if (v.button === 2 && !p.held) p.quickUnequip(s); this.tip(); }
  bagClick(v) {
    const p = this.p, it = v.target.closest?.('.it')?.it; if (v.button === 0) { if (p.held) { if (!p.placeHeld(...this.dropCell(v))) this.main.audio.play('no'); } else if (it) { p.removeFromGrid(it); p.held = it; this.main.fx.itemSound(it); } }
    else if (v.button === 2 && !p.held && it) { if (this.trading) this.g.sell(it); else p.quickEquip(it); } this.ghost?.remove(); this.tip();
  }
  shopClick(v) { const p = this.p, it = v.target.closest?.('.it')?.it; if (v.button === 0 && p.held) { p.gold += p.held.value; p.held = null; this.main.audio.play('coin'); } else if (it) this.g.buy(this.role, it); this.tip(); }
  over2(e, v) {
    const p = this.p, it = v.target.closest?.('.it,.eq')?.it; this.ghost?.remove(); if (p.held) { this.tip(); if (e === this.cells) { const [x, y] = this.dropCell(v); this.ghost = el('div', { class: 'ghost' + (p.itemsIn(x, y, p.held.w, p.held.h).length > 1 ? ' bad' : ''), style: box(x, y, p.held.w, p.held.h) }); e.append(this.ghost); } return; }
    if (!it) { this.tip(); return; } let s = it.type === 'potion' ? `<h4>${it.name}</h4><div class="dim">Goes into your belt</div>` : describe(it, p); if (e === this.shop) s += `<p class="gold">Buy for ${this.g.price(it)} gold</p>`; else if (this.trading) s += `<p class="gold">Right-click to sell for ${it.value} gold</p>`; this.tip(s);
  }
  tip(html) { this.tipE.hidden = !html; if (html && this.tipHtml !== html) this.tipE.innerHTML = html; this.tipHtml = html; if (html) this.placeTip(); }
  placeTip() { const m = 14; if (!this.tipE.hidden) { const r = this.tipE.getBoundingClientRect(); let x = this.mx - r.width - 18; if (x < 8) x = this.mx + 18; this.tipE.style.left = clamp(x, 8, Math.max(8, this.w - r.width - 8)) + 'px'; this.tipE.style.top = clamp(this.my - m, 8, Math.max(8, this.h - r.height - 8)) + 'px'; } if (!this.held.hidden) { const r = this.held.getBoundingClientRect(); this.held.style.left = this.mx - r.width / 2 + 'px'; this.held.style.top = this.my - r.height / 2 + 'px'; } }

  // --- the hero ---
  drawChar() {
    const p = this.p, s = p.st, c = CLASSES[p.cls], P = this.P.char, rank = Math.max(1, AREAS[this.g.area].rank), hit = hitChance(s.ar, 4 + mlvl(rank) * 5, p.level, mlvl(rank)); P.head.textContent = c.name;
    const der = { Damage: `${s.dmg_min}-${s.dmg_max}`, 'Attack Rating': s.ar, 'Chance to Hit': `${Math.round(hit * 100)}% vs rank ${rank}`, Defense: s.def, 'Chance to Block': `${s.block}%`, 'Attacks per Second': (1 / s.atk_time).toFixed(2), Life: `${Math.ceil(p.hp)} / ${s.max_hp}`, [RESOURCE[p.cls].name]: `${Math.floor(p.mp)} / ${s.max_mp}`, 'Fire Resist': `${s.res_fire}%`, 'Cold Resist': `${s.res_cold}%`, 'Lightning Resist': `${s.res_lit}%`, 'Poison Resist': `${s.res_pois}%`, 'Run Speed': `+${Math.round((s.speed / SPEED - 1) * 100)}%`, 'Magic Find': `${s.mf}%`, 'Spell Damage': `+${s.spell}%`, 'All Skills': `+${p.bonusSkills}` };
    const text = JSON.stringify([der, p.xp, p.level, p.statPoints, s.str, s.dex, s.vit, s.ene]); if (this.charIs === text) return; this.charIs = text;
    this.charBody.replaceChildren(el('div', {}, `Level ${p.level}`, el('span', { class: 'dim' }, `   Experience ${p.xp} / ${xpNeeded(p.level)}`)), ...Object.entries(STATS).map(([k, [n, h]]) => el('div', { class: 'stat' }, el('b', {}, n), el('b', { class: s[k] !== p.base[k] ? 'blue' : '' }, s[k]), el('button', { style: p.statPoints > 0 ? '' : 'visibility:hidden', onclick: () => { p.addStat(k); this.refresh(); } }, '+'), el('span', {}, h || (k === 'vit' ? `+${c.life_vit} life` : `+${c.mana_ene} mana`)))), el('div', { class: 'spend' }, p.statPoints > 0 ? `Stat points to spend: ${p.statPoints}` : ''), el('div', { class: 'der' }, ...Object.entries(der).flatMap(([k, v]) => [el('span', {}, k), el('span', {}, v)])));
  }

  // --- skills ---
  drawSkills() {
    const p = this.p; this.P.skills.head.textContent = `Skill Tree · ${CLASSES[p.cls].name}`; const ids = ofTab(p.cls, this.tab), X = [22.5, 54, 85.5], Y = r => .55 + r * 4.6, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); let d = '';
    svg.setAttribute('viewBox', '0 0 100 28'); svg.setAttribute('preserveAspectRatio', 'none'); for (const id of ids) for (const rq of SKILLS[id].req) { const a = SKILLS[rq], b = SKILLS[id], on = p.skills[rq] > 0, x0 = X[a.col] - 8.9, x1 = X[b.col] - 8.9, y0 = Y(a.row) + 3.15, y1 = Y(b.row) + .1, m = y0 + .7; d += `<path d="M${x0} ${y0}V${m}H${x1}V${y1}" fill="none" stroke="${on ? '#d3ab6a' : '#4a3f33'}" stroke-width="3" vector-effect="non-scaling-stroke"/>`; } svg.innerHTML = d;
    const node = id => { const s = SKILLS[id], pts = p.skills[id] || 0, lv = p.skillLevel(id), why = p.whyNotLearn(id), open = !why || /No skill points|highest/.test(why), k = p.keys.indexOf(id), e = el('button', { class: `node ${pts ? 'have' : ''} ${open ? 'open' : ''} ${why ? '' : 'can'} ${isPassive(id) ? 'passive' : ''}`, style: `left:${X[s.col]}%;top:${Y(s.row)}rem`, onclick: () => { if (!p.learn(id)) this.floater(p, p.whyNotLearn(id), '#bbbbbb'); this.refresh(); this.skillTip(id); }, onmouseenter: () => { this.hotSkill = id; this.skillTip(id); }, onmouseleave: () => { if (this.hotSkill === id) { this.hotSkill = ''; this.tip(); } } }, el('i', { style: `background-image:url(${skillPicture(id)})` }), el('span', {}, s.name), el('b', {}, lv === pts ? pts : `${pts}+${lv - pts}`)); if (k >= 0) e.append(el('em', {}, k + 1)); return e; };
    this.skillBody.replaceChildren(el('div', { class: 'tabs' }, ...TABS[p.cls].map((t, i) => { const n = ofTab(p.cls, i).reduce((a, id) => a + (p.skills[id] || 0), 0); return el('button', { class: i === this.tab ? 'on' : '', onclick: () => { this.tab = i; this.drawSkills(); } }, t + (n ? `  (${n})` : '')); })), el('div', { class: 'spend', style: 'margin-top:.4rem' }, `Skill points left: ${p.skillPoints}`), el('div', { class: 'tree' }, svg, ...ROW_LVL.map((l, r) => el('span', { class: p.level >= l ? 'ok' : '', style: `top:${Y(r) + 1}rem` }, `Lv ${l}`)), ...ids.map(node)), el('p', { class: 'hint' }, 'Click a skill to spend a point. Over a skill, press 1-4 to put it on that key; in play, 1-4 put that skill on the right mouse button.'));
  }
  skillTip(id, foot = '') {
    const p = this.p; if (!id) { this.tip(`<h4>Attack</h4><p>A plain blow with your weapon.</p><div class="dim">${foot}</div>`); return; } const s = SKILLS[id], pts = p.skills[id] || 0, need = reqLevel(id), li = r => `<div class="l">${lines(r, p.dmgRange(r)).join('<br>')}</div>`; let t = `<h4 style="color:${skillColor(id)}">${s.name}</h4><div class="dim">${TABS[p.cls][s.tab]} tree${isPassive(id) ? ' · passive' : ''}</div><p>${s.desc}</p><div class="${p.level < need ? 'red' : ''}">Required level: ${need}</div>`;
    for (const r of s.req) t += `<div class="${p.skills[r] ? '' : 'red'}">Requires ${SKILLS[r].name}</div>`; if (pts) { const lv = p.skillLevel(id); t += `<p class="spend">Current level: ${lv}${lv !== pts ? ` (${pts} +${lv - pts})` : ''}</p>` + li(p.skill(id)); } if (pts < MAX_POINTS) t += `<p class="blue">${pts ? 'Next' : 'First'} level:</p><div class="dim">${li(resolve(id, pts ? p.skillLevel(id) + 1 : 1, p.skills))}</div>`;
    const syn = Object.entries(s.syn || {}); if (syn.length) t += `<p class="gold">Damage per point in: ${syn.map(([k, v]) => `${SKILLS[k].name} +${v}%`).join(', ')}</p>`; const k = p.keys.indexOf(id); if (k >= 0) t += `<div class="blue">On key ${k + 1}</div>`; if (foot) t += `<p class="dim">${foot}</p>`; else { const why = p.whyNotLearn(id); t += `<p class="${why ? 'dim' : 'spend'}">${why || 'Click to spend a point'}</p>`; } this.tip(t);
  }
  pick(i) {
    const P = this.P.picker, p = this.p; if (!P.hidden && this.pickFor === i) { P.hidden = true; return; } this.pickFor = i; const ids = ['', ...ofHero(p.cls).filter(id => p.skillLevel(id) > 0 && !isPassive(id))];
    this.pickBody.replaceChildren(...ids.map(id => { const k = id ? p.keys.indexOf(id) : -1; return el('button', { class: 'slot' + (p.bar[i] === id ? ' on' : ''), style: `background-image:url(${skillPicture(id)})`, onclick: () => { p.setSlot(i, id); P.hidden = true; this.hotSkill = ''; this.tip(); this.refresh(); }, onmouseenter: () => { this.hotSkill = id; this.skillTip(id, 'Click to choose.'); }, onmouseleave: () => { this.hotSkill = ''; this.tip(); } }, k >= 0 ? el('em', {}, k + 1) : null); })); P.hidden = false; this.tip();
  }

  // --- every frame ---
  update(dt) {
    const g = this.g, p = this.p, t = this.t = (this.t || 0) + dt; this.msgT = Math.max(0, this.msgT - dt); set(this.msg, 'opacity', String(clamp(this.msgT * 2, 0, 1))); this.noteT = Math.max(0, this.noteT - dt); set(this.noteE, 'opacity', String(clamp(this.noteT * 2, 0, 1)));
    const c = this.ctx; if (this.dirty) { c.clearRect(0, 0, this.w, this.h); this.dirty = false; } if (g.state === 'title') return; const s = p.st, rc = RESOURCE[p.cls].color;
    this.life.draw(p.hp / s.max_hp, p.poisonT > 0 ? '#6ab04a' : '#e2383a', p.poisonT > 0 ? '#0c2a08' : '#3a0407', `${Math.max(0, Math.ceil(p.hp))}/${s.max_hp}`, t); this.mana.draw(p.mp / s.max_mp, `rgb(${rc.map(v => v * 255 | 0)})`, '#060c3a', `${Math.floor(p.mp)}/${s.max_mp}`, t); set(this.xp, 'width', p.xp / xpNeeded(p.level) * 100 + '%');
    for (const e of this.pots) { set(e.num, 'textContent', `${p.belt[e.pot]}/${s.belt_cap}`); if (!e.art) { e.art = this.pic(potion(e.pot)); e.prepend(e.art); } }
    const slot = (e, id) => { const have = !id || p.skillLevel(id) > 0; if (e.is !== id) { e.is = id; e.style.backgroundImage = id || e.classList.contains('big') ? `url(${skillPicture(id)})` : 'none'; } e.classList.toggle('empty', !id && !e.classList.contains('big')); if (id && have) { const k = p.skill(id), cd = p.cds[id] || 0; set(e.shade, 'transform', `scaleY(${cd > 0 && k.cd > 0 ? cd / k.cd : 0})`); e.classList.toggle('poor', p.mp < (k.cost || 0)); } else { set(e.shade, 'transform', 'scaleY(0)'); e.classList.remove('poor'); } };
    this.mouse.forEach((e, i) => slot(e, p.bar[i])); this.keys.forEach((e, k) => { slot(e, p.keys[k]); e.classList.toggle('on', !!p.keys[k] && p.keys[k] === p.bar[1]); });
    for (const [k, n, key] of [['char', p.statPoints, 'C'], ['skills', p.skillPoints, 'S']]) { const e = this.tabs[k]; e.classList.toggle('new', n > 0); set(e.small, 'textContent', n > 0 ? `+${n}` : key); } set(this.info[0], 'textContent', `Level ${p.level}`); set(this.info[1], 'textContent', AREAS[g.area].name); set(this.info[2], 'textContent', `${p.gold} gold`); if (!this.P.char.hidden) this.drawChar();
    this.target(g, p); if (this.mapOn) this.map(c, g, p); this.names(c, g, p); this.numbers(c, dt);
  }
  target(g, p) {
    const hot = this.main.hotKind === 'foe' ? this.main.hot : null, m = g.state !== 'play' ? null : hot && !hot.dead ? hot : p.target && !p.target.dead ? p.target : g.boss && !g.boss.dead && g.boss.aggro && dist(g.boss, p) < 10 ? g.boss : null; this.foe.hidden = !m; if (!m) return; const [h, b, s] = this.foe.children; set(h, 'textContent', m.name); this.foe.classList.toggle('big', !!(m.boss || m.unique)); set(b.firstChild, 'width', clamp(m.hp / m.maxHp, 0, 1) * 100 + '%');
    set(s, 'textContent', [m.boss ? 'Boss' : m.unique ? 'Unique ' + typeName(m.kind, m.rank) : m.role === 'minion' ? 'Minion' : '', `Rank ${m.rank}`, ...m.mods.map(k => MODS[k])].filter(Boolean).join(' · '));
  }
  dropAt(x, y) { for (let i = this.labels.length - 1; i >= 0; i--) { const l = this.labels[i]; if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) return l.d; } return null; }
  names(c, g, p) {
    this.labels.length = 0; const v = this.main.view, k = this.k, fs = Math.round(14 * k), pill = (text, x, y, col, hot) => { const w = c.measureText(text).width + 12 * k, h = 19 * k; c.fillStyle = hot ? 'rgba(52,36,20,.95)' : 'rgba(6,4,4,.74)'; c.fillRect(x - w / 2, y, w, h); if (hot) { c.strokeStyle = col; c.strokeRect(x - w / 2 + .5, y + .5, w - 1, h - 1); } c.fillStyle = col; c.fillText(text, x, y + 14 * k); this.dirty = true; return { x: x - w / 2, y, w, h }; };
    c.font = `${fs}px Alegreya`; c.textAlign = 'center'; c.lineWidth = 1; for (const d of g.drops.filter(d => dist(d, p) < 10).sort((a, b) => a.x + a.y - b.x - b.y)) {
      const [text, col] = d.kind === 'gold' ? [`${d.amt} Gold`, '#ecc964'] : d.kind === 'item' ? [d.item.name, RARITY[d.item.rarity]] : [d.kind === 'hp' ? 'Healing Draught' : 'Mana Draught', '#d9d4c7'], q = v.screen(d, .42, this.w, this.h), w = c.measureText(text).width + 12 * k, h = 19 * k; let y = q.y - h; for (let i = 0; i < 12; i++) { const o = this.labels.find(l => l.x < q.x + w / 2 && l.x + l.w > q.x - w / 2 && l.y < y + h && l.y + l.h > y); if (!o) break; y = o.y - h - 2; } this.labels.push({ ...pill(text, q.x, y, col, this.main.hot === d), d });
    }
    for (const o of g.objects) { const hot = this.main.hot === o; if (!hot && !(o.kind === 'npc' && dist(o, p) < 7)) continue; const text = o.kind === 'portal' && o.sealed ? `${o.label} (sealed)` : o.kind === 'waypoint' && !o.active ? 'Waypoint (not yet found)' : o.label, col = o.kind === 'npc' ? '#ece0c4' : o.kind === 'portal' ? '#ffd38a' : '#9ed0ff', q = v.screen(o, { npc: 2.25, portal: 2.9, tportal: 2.5, waypoint: .7 }[o.kind], this.w, this.h); pill(text, q.x, Math.max(60 * k, q.y - 20 * k), hot ? '#fff2d8' : col, hot); }
  }
  numbers(c, dt) {
    const v = this.main.view, k = this.k; c.textAlign = 'center'; c.lineJoin = 'round'; for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.life -= dt * .9; if (f.life <= 0) { this.floats.splice(i, 1); continue; } const q = v.screen(f, 1.7, this.w, this.h), pop = 1 + Math.max(0, f.life - .82) * 4, long = f.text.length > 4; c.globalAlpha = Math.min(1, f.life * 2); c.font = `700 ${Math.round((long ? 16 : 22) * pop * k)}px Alegreya`; const x = q.x + (long ? 0 : f.side * k), y = q.y - (1 - f.life) * 46 * k; c.lineWidth = 3.5 * k; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(f.text, x, y); c.fillStyle = f.color; c.fillText(f.text, x, y); this.dirty = true; } c.globalAlpha = 1;
  }
  /** The map over the game: the seen edges of the floor, turned the way the camera looks. */
  map(c, g, p) {
    const m = g.map; if (this.mapOf !== m || this.mapV !== m.seenVersion) { this.mapOf = m; this.mapV = m.seenVersion; const L = this.mapPath = new Path2D(), P = (x, y, f) => L[f](x - y, x + y); for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) { if (!m.seen[m.idx(i, j)] || !m.isFloor(i, j)) continue; for (const [dx, dy, a, b, e, f] of [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]]) if (!m.isFloor(i + dx, j + dy)) { P(i + a, j + b, 'moveTo'); P(i + e, j + f, 'lineTo'); } } }
    this.dirty = true; c.fillStyle = 'rgba(4,3,4,.5)'; c.fillRect(0, 0, this.w, this.h); const hw = clamp(Math.min(this.w, this.h) / 2400, .1, .3) * 32 * 1.3, hh = hw * .62, cx = this.w / 2, cy = this.h / 2, ox = cx - (p.x - p.y) * hw, oy = cy - (p.x + p.y) * hh, at = o => [ox + (o.x - o.y) * hw, oy + (o.x + o.y) * hh]; c.save(); c.translate(ox, oy); c.scale(hw, hh); c.lineWidth = 1.7 / hw; c.strokeStyle = 'rgba(222,196,146,.82)'; c.stroke(this.mapPath); c.restore();
    const dot = (o, r, col) => { const [x, y] = at(o); c.fillStyle = '#000a'; c.beginPath(); c.arc(x, y, r + 1.5, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }; for (const o of g.objects) { if (!m.outdoor && !m.isSeen(o)) continue; if (o.kind === 'waypoint') { const [x, y] = at(o); c.fillStyle = o.active ? '#6fa8ff' : '#5a6274'; c.fillRect(x - 5, y - 5, 10, 10); } else dot(o, o.kind === 'npc' ? 3.5 : 5, { portal: o.sealed ? '#e23a34' : '#ffbe5a', tportal: '#8ec8ff', npc: '#e8dcc0' }[o.kind]); } dot(p, 4, '#fff0b8'); set(this.mapName, 'textContent', AREAS[g.area].name);
  }
  area() { this.floats.length = 0; this.close(); }
}
const SPEED = 3.6;
