// Reads and writes Godot's var_to_str text, so heroes saved by the Godot game load here and heroes
// saved here still load there. Only plain data: numbers, text, lists, dictionaries, colours, places.
import { Color } from './data.js';

export function parse(text) {
  let i = 0;
  const fail = m => { throw new Error(`save: ${m} at ${i}`); }, skip = () => { while (i < text.length && ' \t\r\n'.includes(text[i])) i++; }, eat = c => { skip(); if (text[i] !== c) fail(`expected ${c}`); i++; };
  const str = () => { let s = ''; i++; for (;;) { const c = text[i++]; if (c === undefined) fail('open text'); if (c === '"') return s; if (c === '\\') { const e = text[i++]; if (e === 'u') { s += String.fromCharCode(parseInt(text.slice(i, i + 4), 16)); i += 4; } else if (e === 'U') { s += String.fromCodePoint(parseInt(text.slice(i, i + 6), 16)); i += 6; } else s += { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', a: '\x07', v: '\v' }[e] ?? e; } else s += c; } };
  const list = end => { const a = []; i++; for (;;) { skip(); if (text[i] === end) { i++; return a; } a.push(value()); skip(); if (text[i] === ',') i++; else if (text[i] !== end) fail('expected ,'); } };
  function value() {
    skip(); const c = text[i];
    if (c === '"') return str();
    if (c === '&' || c === '^') { i++; return str(); }
    if (c === '[') return list(']');
    if (c === '{') { const o = {}; i++; for (;;) { skip(); if (text[i] === '}') { i++; return o; } const k = value(); eat(':'); const v = value(); if (k !== '__proto__') o[k] = v; skip(); if (text[i] === ',') i++; else if (text[i] !== '}') fail('expected ,'); } }
    const n = /^[+-]?(?:\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+|inf|nan)/.exec(text.slice(i, i + 40)); if (n) { i += n[0].length; const v = Number(n[0]); return Number.isFinite(v) ? v : 0; }
    const w = /^[A-Za-z_]\w*/.exec(text.slice(i, i + 40)); if (!w) fail('unknown text'); i += w[0].length;
    switch (w[0]) { case 'true': return true; case 'false': return false; case 'null': return null; case 'nan': case 'inf': return 0; }
    skip(); if (w[0] === 'Array' && text[i] === '[') { while (text[i] !== ']') i++; i++; skip(); }
    if (text[i] !== '(') fail('unknown word'); const a = list(')');
    switch (w[0]) { case 'Color': return new Color(...a); case 'Vector2': case 'Vector2i': return { x: a[0], y: a[1] }; case 'Array': return a[0]; }
    if (w[0].startsWith('Packed')) return a; return fail('unknown kind ' + w[0]);
  }
  const v = value(); skip(); if (i < text.length) fail('text after the end'); return v;
}

const num = n => Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(9)));
export function write(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? num(v) : '0';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  if (v instanceof Color) return `Color(${[v.r, v.g, v.b, v.a].map(num).join(', ')})`;
  if (Array.isArray(v)) return '[' + v.map(write).join(', ') + ']';
  const k = Object.keys(v); return k.length ? '{\n' + k.map(x => `${write(x)}: ${write(v[x])}`).join(',\n') + '\n}' : '{}';
}
