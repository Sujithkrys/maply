import * as THREE from 'three';
const m = await import('/home/user/maply/apps/web/.dbg-pillow.mjs');
const which = process.argv[2] || 'sedan';
const D = which === 'sedan' ? m.SD : m.SU;
const b = which === 'sedan' ? m.sedanBody() : m.suvBody();
const opts = JSON.parse(process.argv[3]);
opts.dense = [[D.zf - 0.4, D.zf + 0.4, 0.1], [D.zr - 0.4, D.zr + 0.4, 0.1]];
const g = b.geo("x", opts);
const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
const rc = new THREE.Raycaster();
let bad = 0;
for (const dir of [1, -1]) for (let y = 0.25; y <= 1.1; y += 0.025) for (let x = 0.02; x <= 0.85; x += 0.03) {
  rc.set(new THREE.Vector3(x, y, dir * 5), new THREE.Vector3(0, 0, -dir));
  const h = rc.intersectObject(mesh)[0];
  if (h && h.face.normal.z * dir < 0) { bad++; if (bad < 12) console.log('fold', dir, x.toFixed(2), y.toFixed(3)); }
}
// top-down + side
for (let z = -2.3; z <= 2.3; z += 0.02) for (let x = 0.02; x <= 0.85; x += 0.04) {
  rc.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
  const h = rc.intersectObject(mesh)[0];
  if (h && h.face.normal.y < 0) { bad++; if (bad < 20) console.log('foldTop', x.toFixed(2), z.toFixed(2)); }
}
console.log(which, 'bad', bad, 'tris', g.index.count / 3);
