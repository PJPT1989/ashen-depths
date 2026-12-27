// Loads the Blender models of public/assets/models (tools/blender/actor_kit.py) and draws them, all
// with one kind of surface: standard lighting plus fog, mist, item and rank colours, and a hole
// around the hero in whatever stands between him and the camera.
import * as THREE from 'three';

export const shared = {
  uTime: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uFogCol: { value: new THREE.Color('#0a0c10') }, uFogK: { value: .05 }, uMist: { value: new THREE.Vector4(.1, .12, .13, 0) },
  tDA: { value: null }, tDN: { value: null }, uWind: { value: .5 },
};
export const base = { url: 'assets/' };

async function pixels(url) { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height); }
/** A tall picture of square layers as a texture array. */
export async function stack(name, aniso = 4) {
  const d = await pixels(`${base.url}textures/${name}.webp`), w = d.width, t = new THREE.DataArrayTexture(new Uint8Array(d.data.buffer), w, w, d.height / w);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function loadDetail() { [shared.tDA.value, shared.tDN.value] = await Promise.all([stack('detail_a'), stack('detail_n')]); }

async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let buf = await r.arrayBuffer(); const h = new Uint8Array(buf, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();   // some servers unpack it themselves
  const n = new DataView(buf).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, base: 4 + n };
}

const cache = {};
export const ready = {};                                   // models already here, by name
export const loadModel = name => cache[name] ||= (async () => {
  const { head, buf, base: at0 } = await unpack(`${base.url}models/${name}.bin`);
  const lods = head.lods.map(l => {
    const n = l.verts, at = at0 + l.at, S = 32, g = new THREE.BufferGeometry(), raw = buf.slice(at, at + n * S), u16 = new Uint16Array(raw), i16 = new Int16Array(raw), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = l.lo[k] + u16[i * 16 + k] * l.step; uv[i * 2] = i16[i * 16 + 6] / 2048; uv[i * 2 + 1] = i16[i * 16 + 7] / 2048; }
    const i8 = new THREE.InterleavedBuffer(new Int8Array(raw), S), u8 = new THREE.InterleavedBuffer(new Uint8Array(raw), S), I = (b, k, o, z) => new THREE.InterleavedBufferAttribute(b, k, o, z);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', I(i8, 3, 8, true)); g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aLayer', I(u8, 1, 11, false)); g.setAttribute('aCol', I(u8, 4, 16, true)); g.setAttribute('aMat', I(u8, 4, 20, false));
    if (head.bones.length > 1) { g.setAttribute('skinIndex', I(u8, 4, 24, false)); g.setAttribute('skinWeight', I(u8, 4, 28, true)); }
    const W = l.wide ? Uint32Array : Uint16Array; g.setIndex(new THREE.BufferAttribute(new W(buf.slice(at + n * S, at + n * S + l.tris * 3 * W.BYTES_PER_ELEMENT)), 1)); g.computeBoundingSphere(); return g;
  });
  return ready[name] = { name, lods, bones: head.bones, inverse: head.bones.map(b => new THREE.Matrix4().makeTranslation(-b[2], -b[3], -b[4])), points: head.points, scale: head.scale };
})();

/** Air between here and the camera: dark towards the edge of sight, mist low over the ground. */
export const AIR = /* glsl */`
uniform vec3 uFocus, uFogCol; uniform vec4 uMist; uniform float uFogK, uTime, uWind;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 air(vec3 c, vec3 w){
  if (uMist.w > 0.) { vec2 q = w.xz * .17 + vec2(uTime * .035, -uTime * .022); float n = vnoise(q) * .62 + vnoise(q * 2.7 + 7. - uTime * .03) * .38, d = distance(w.xz, uFocus.xz); c = mix(c, uMist.rgb, clamp(uMist.w * smoothstep(.34, .85, n) * exp(-max(w.y, 0.) * 1.5) * smoothstep(1., 7., d), 0., .85)); }
  float d = distance(w.xz, uFocus.xz) * uFogK; return mix(uFogCol, c, exp(-d * d));
}`;
export const BUMP = /* glsl */`
vec3 bump(vec3 n, vec2 uv, vec2 t, vec3 pos){
  vec3 p1 = dFdx(pos), p2 = dFdy(pos); vec2 u1 = dFdx(uv), u2 = dFdy(uv); vec3 a = cross(p2, n), b = cross(n, p1), T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return normalize(n * sqrt(max(1. - dot(t, t), .05)) + (T * t.x + B * t.y) * k);
}`;
/** Leaves out dots of what stands between the hero and the camera. */
export const SEE = /* glsl */`
{ vec3 cd = normalize(cameraPosition - uFocus), q = vW - (uFocus + vec3(0., .9, 0.)); float along = dot(q, cd); if (along > .7) { float r = length(q - cd * along), a = smoothstep(1., 2.9, r); if (a < 1. && a * .92 + .04 < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; } }`;

/** opt: see (opens around the hero), sway (moves in the wind). Colours live in m.u, one set per material. */
export function surface(opt = {}) {
  const m = new THREE.MeshStandardMaterial();
  m.u = { uTint: { value: new THREE.Color(1, 1, 1) }, uRank: { value: new THREE.Vector4(1, 1, 1, 0) }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uGone: { value: 0 }, uGlow: { value: 1 }, uRim: { value: new THREE.Vector4(0, 0, 0, 0) }, uGhost: { value: 0 } };
  m.defines = { ...m.defines, ...(opt.see ? { SEE: 1 } : {}), ...(opt.sway ? { SWAY: 1 } : {}) }; m.envMapIntensity = opt.env ?? 1;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, m.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aUv; attribute float aLayer; attribute vec4 aCol, aMat; varying vec2 vUvT; varying vec4 vCol, vMat; varying vec3 vW, vRest; flat varying float vLay; uniform float uTime, uWind;`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      vUvT = aUv; vLay = aLayer; vCol = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vMat = vec4(aMat.xy / 255., aMat.zw); vRest = position;
      vec4 wp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      #ifdef SWAY
        { vec4 o = modelMatrix * wp; float k = max(position.y - .15, 0.); k = k * k * .012 / (1. + k * .12); vec2 d = vec2(sin(uTime * 1.1 + o.x * .35 + o.z * .2) + .5 * sin(uTime * 2.7 + o.x + position.x * 3.), cos(uTime * .9 + o.z * .4) + .4 * sin(uTime * 3.1 + position.z * 4. + o.z)) * uWind * k; wp.xz += d; transformed.xz += d; }
      #endif
      vW = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tDA, tDN; uniform vec3 uTint; uniform vec4 uFlash, uRank, uRim; uniform float uGone, uGlow, uGhost; varying vec2 vUvT; varying vec4 vCol, vMat; varying vec3 vW, vRest; flat varying float vLay;${AIR}${BUMP}`)
      .replace('#include <map_fragment>', /* glsl */`
        #ifdef SEE
          ${SEE}
        #endif
        float flag = floor(vMat.z + .5), ao = vCol.a, edge = 0.;
        if (uGone > 0.) { float n = vnoise(vRest.xy * 14. + vRest.z * 9.) * .65 + vnoise(vRest.zy * 34.) * .35; if (n < uGone * 1.08) discard; edge = smoothstep(.12, 0., n - uGone * 1.08); }
        float tile = vLay < .5 ? 2.5 : abs(vLay - 11.) < .5 ? 9. : abs(vLay - 13.) < .5 ? 6. : abs(vLay - 10.) < .5 ? 5. : 2.4, deep = abs(vLay - 11.) < .5 ? .45 : vLay < .5 ? .5 : .8;
        vec2 q = vUvT * tile; vec3 da = texture(tDA, vec3(q, vLay)).rgb, dn = texture(tDN, vec3(q, vLay)).xyz, base = vCol.rgb * da * 2., glow = vec3(0.); float metal = vMat.y;
        if (flag == 1.) base *= uTint;
        else if (flag == 2.) { glow = vCol.rgb * (3. + .7 * sin(uTime * 3. + vRest.y * 9.)) * uGlow; base *= .3; }
        else if (flag == 3.) { glow = uTint * 2.4 * uGlow; base = uTint * .3; }
        else if (flag >= 5.) base = vCol.rgb;
        if (flag != 2.) base = mix(base, dot(base, vec3(.3, .59, .11)) * uRank.rgb * 1.75, uRank.a);
        base *= mix(vec3(.4, .36, .38), vec3(1.), ao); glow *= mix(.7, 1., ao);
        diffuseColor.rgb = mix(base, uFlash.rgb, uFlash.a * .6); glow += uFlash.rgb * uFlash.a * .5 + edge * edge * uRim.rgb * 3.;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(vMat.x + (flag >= 5. ? 0. : dn.z - .5), .07, 1.);
        #ifdef SWAY
          roughnessFactor = max(roughnessFactor, .82); // thin leaves would sparkle
        #endif`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, vUvT, (dn.xy * 2. - 1.) * (flag == 5. ? .2 : deep), -vViewPosition);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = glow; { float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); totalEmissiveRadiance += uRim.rgb * rim * uRim.a; }')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.35, 1., ao); reflectedLight.indirectSpecular *= mix(.2, 1., ao);')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{ float top = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), most = glow.r + glow.g + glow.b > 0. ? 24. : ${opt.sway ? '.7' : '6.'}; if (!(top >= 0.)) gl_FragColor.rgb = base * .2; else if (most < 24. && top > .6) gl_FragColor.rgb *= min(most, .6 + (top - .6) / (1. + (top - .6) / 1.1)) / top; } // edges of thin parts can come out blinding\ngl_FragColor.rgb = air(gl_FragColor.rgb, vW);\nif (uGhost > 0. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uGhost * smoothstep(1.2, .0, vRest.y)) discard;`);
  };
  m.customProgramCacheKey = () => 'surface' + JSON.stringify(opt); return m;
}

/** A model that moves: `b.<bone>` are its bones, `mat.u` its colours. More models can share its bones. */
export class Actor extends THREE.Group {
  constructor(model, mat = surface()) {
    super(); this.model = model; this.mat = mat; this.b = {}; this.pieces = {};
    this.list = model.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; return o; });
    model.bones.forEach((b, i) => { const p = model.bones[b[1]], o = this.list[i]; o.rest = new THREE.Vector3(b[2] - (p?.[2] || 0), b[3] - (p?.[3] || 0), b[4] - (p?.[4] || 0)); o.position.copy(o.rest); (p ? this.list[b[1]] : this).add(o); this.b[b[0]] = o; });
    this.skeleton = new THREE.Skeleton(this.list, model.inverse); this.near = 0; this.put('body', model, mat); this.scale.setScalar(model.scale);
  }
  /** Adds, changes or (without a model) removes a piece worn on the same bones. */
  put(slot, model, mat) {
    const old = this.pieces[slot]; if (old?.model === model && (!mat || old.mat === mat)) return old; if (old) { for (const s of old.meshes) this.remove(s); delete this.pieces[slot]; } if (!model) return null;
    const meshes = model.lods.map((g, i) => { const s = new THREE.SkinnedMesh(g, mat); s.bindMode = 'attached'; s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; s.visible = i === this.near; this.add(s); return s; });
    return this.pieces[slot] = { model, mat, meshes };
  }
  show(slot, on) { const p = this.pieces[slot]; if (p && p.hidden === on) { p.hidden = !on; this.lod(this.near); } else if (p) p.hidden = !on; if (p) p.meshes.forEach((m, k) => { m.visible = on && k === this.near; }); }
  lod(i) { this.near = i; for (const k in this.pieces) this.pieces[k].meshes.forEach((m, j) => { m.visible = !this.pieces[k].hidden && j === i; }); }
  point(name, o = new THREE.Vector3(), bone = 'root') { const p = this.model.points[name] || [0, 0, 0], b = this.model.bones.find(x => x[0] === bone); return o.set(p[0] - b[2], p[1] - b[3], p[2] - b[4]).applyMatrix4(this.b[bone].matrixWorld); }
}
/** A model that stays as it is, held by something: a weapon, a shield, loot. */
export function still(model, mat, lod = 0) { const m = new THREE.Mesh(model.lods[Math.min(lod, model.lods.length - 1)], mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(model.scale); return m; }
