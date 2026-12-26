// Parts that always move together and share a material become one piece: the picture is the same, the phone gets far fewer orders to draw
import * as THREE from 'three';
export function merge(root, skip = new Set()) {
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); }); let before = 0, after = 0;
  // repeated parts get their own copy of the material: sharing one with a single part makes the renderer prepare it again at every switch
  root.traverse(o => { if (!o.isInstancedMesh || Object.hasOwn(o.material, 'onBeforeCompile')) return; o.material = o.material.clone(); if (o.castShadow) o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); });
  for (const g of groups) {
    const sets = new Map(), gone = [];
    for (const o of g.children) {
      if (!o.isMesh || o.isInstancedMesh || o.children.length || skip.has(o) || !o.visible) continue; const G = o.geometry, mats = [].concat(o.material); if (mats.some(m => m.transparent || Object.hasOwn(m, 'onBeforeCompile'))) continue;
      o.updateMatrix(); gone.push(o); const N = G.index ? G.index.count : G.attributes.position.count, parts = Array.isArray(o.material) ? G.groups : [{ start: 0, count: N, materialIndex: 0 }];
      for (const p of parts) { const m = mats[p.materialIndex]; if (!m) continue; before++; const key = [m.uuid, o.castShadow, o.receiveShadow].join(); if (!sets.has(key)) sets.set(key, { m, o, list: [] }); sets.get(key).list.push({ G, M: o.matrix, start: p.start, end: Math.min(N, p.start + p.count) }); }
    }
    for (const { m, o, list } of sets.values()) {
      const pos = [], nor = [], uv = [], ix = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let n = 0;
      for (const { G, M, start, end } of list) { const { position: P, normal: Q, uv: U } = G.attributes, seen = new Map(); nm.getNormalMatrix(M); for (let i = start; i < end; i++) { const k = G.index ? G.index.getX(i) : i; let to = seen.get(k); if (to === undefined) { to = n++; seen.set(k, to); v.fromBufferAttribute(P, k).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); } ix.push(to); } }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix);
      const one = new THREE.Mesh(q, m); one.castShadow = o.castShadow; one.receiveShadow = o.receiveShadow; one.matrixAutoUpdate = false; g.add(one); after++;
    }
    for (const o of gone) { g.remove(o); o.geometry.dispose(); }
  }
  return [before, after];
}
