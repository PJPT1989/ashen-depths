// A bench for looking at models from chosen places (tools/lab.mjs takes the pictures).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Actor, loadModel, loadDetail, still, surface, shared } from './models.js';
import { MOVES, bend } from './anim.js';
import { Post } from './post.js';

const c = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setSize(innerWidth, innerHeight, false);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .1, 100), post = new Post(renderer, scene, cam); post.setup({ msaa: 4, bloom: true, sharp: .25 }, innerWidth, innerHeight, 1);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .35; scene.background = new THREE.Color('#1a1d22'); shared.uFogK.value = 0;
const sun = new THREE.DirectionalLight('#fff0dd', 2.6); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(sun, new THREE.HemisphereLight('#8fa6c8', '#3a3028', .8));
const rim = new THREE.DirectionalLight('#86a8ff', 1.4); rim.position.set(-5, 4, -5); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#4a4640', roughness: .95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cast = [];
window.lab = {
  /** specs: name[+gear:tint...][/clip:t][@turn][#rank] or =name for a still model. */
  async show(specs, gap) {
    lab.detail ||= await loadDetail(); cast.splice(0).forEach(a => scene.remove(a));
    for (const [i, spec] of specs.entries()) {
      const [, eq, body, , clip, turn] = /^(=?)([^/@]+)(\/([^@]+))?(?:@(.+))?$/.exec(spec), [name, ...gear] = body.split('+'), m = await loadModel(name); let a;
      if (eq) { a = new THREE.Group(); a.add(still(m, surface())); }
      else {
        a = new Actor(m); const who = name;
        for (const g of gear) { const [n, tint = '#ffffff'] = g.split(':'), mat = surface(); mat.u.uTint.value.set(tint).multiplyScalar(1.35); if (n.startsWith('_')) a.put(n, await loadModel(who + n), mat); else if (/^(sword|sabre|greatsword|axe2?|pick|club|spikeclub|mace|flail|hammer)$/.test(n)) { a.weapon = still(await loadModel(n), mat); a.weapon.position.set(.024, -.078, .004); a.b.handR.add(a.weapon); } else if (/^(round|heater|kite|tower)$/.test(n)) { a.shield = still(await loadModel(n), mat); a.shield.position.set(.085, -.12, .02); a.b.foreL.add(a.shield); } }
        if (clip) { const [k, t = '0'] = clip.split(':'), mv = MOVES[name] || MOVES.hero; bend(a, (mv[k] || mv.idle)(+t), 1); }
      }
      a.position.x = (i - (specs.length - 1) / 2) * gap; a.rotation.y = (+turn || 0) * Math.PI / 180; scene.add(a); cast.push(a);
    }
  },
  shot(p, t, fov = 30) { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...p); cam.lookAt(...t); shared.uTime.value = 3; post.render(); },
};
window.ready = true;
