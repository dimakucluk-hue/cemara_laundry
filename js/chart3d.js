// ============================================================================
// chart3d.js — grafik batang omzet 3D interaktif (Three.js lokal, dimuat hanya saat dibutuhkan)
// Geser untuk memutar · arahkan/ketuk batang untuk melihat detail.
// Mengembalikan null bila WebGL tidak tersedia → aplikasi otomatis memakai grafik 2D.
// ============================================================================
import * as THREE from './vendor/three.module.min.js';

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

export function create(box, seri, fmt) {
  if (!hasWebGL() || !seri || !seri.length) return null;
  box.innerHTML = '';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Grafik batang 3D omzet harian. Gunakan tombol 2D untuk tampilan datar.');
  box.appendChild(renderer.domElement);
  const labels = document.createElement('div'); box.appendChild(labels);
  const tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true; box.appendChild(tip);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(6, 12, 9); scene.add(sun);

  const n = seri.length, bw = 0.78, gap = 0.34, step = bw + gap, W = n * step;
  const maxV = Math.max(1, ...seri.map((s) => s.omzet)), H = 6;
  const group = new THREE.Group(); scene.add(group);

  // lantai + garis bantu
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.12, 3), new THREE.MeshStandardMaterial({ color: 0xdcebe0, roughness: 0.9 }));
  floor.position.set(0, -0.06, 0); group.add(floor);
  [0.25, 0.5, 0.75, 1].forEach((p) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xb8d3c0 }));
    g.position.set(0, H * p, -1.45); group.add(g);
  });

  const bars = [];
  const today = seri[seri.length - 1].tanggal;
  seri.forEach((s, i) => {
    const h = Math.max(0.06, (s.omzet / maxV) * H);
    const isToday = s.tanggal === today;
    const mat = new THREE.MeshStandardMaterial({ color: isToday ? 0x1565d8 : 0x2e9e3e, roughness: 0.45, metalness: 0.05, emissive: 0x000000 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 1, bw), mat);
    m.position.set(-W / 2 + step / 2 + i * step, 0, 0);
    m.scale.y = reduce ? h : 0.001;
    m.userData = { i, h, s, base: isToday ? 0x1565d8 : 0x2e9e3e };
    group.add(m); bars.push(m);
  });

  // label tanggal (HTML) — tampil tiap ke-k agar tidak berdesakan
  const every = n > 21 ? 5 : n > 12 ? 2 : 1;
  const lbEls = seri.map((s, i) => { const el = document.createElement('span'); el.className = 'chart-lbl'; el.textContent = i % every === 0 || i === n - 1 ? fmt.tgl(s.tanggal) : ''; labels.appendChild(el); return el; });
  const topLbl = document.createElement('span'); topLbl.className = 'chart-lbl'; topLbl.style.transform = 'none'; topLbl.style.left = '10px'; topLbl.style.top = '8px'; topLbl.textContent = 'Tertinggi ' + fmt.rp(maxV); labels.appendChild(topLbl);

  let rotY = -0.42, rotX = 0.22, w = 0, h = 0, growT = reduce ? 1 : 0, raf = 0, dirty = true, hover = -1, drag = null, pinned = -1;
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), v3 = new THREE.Vector3();

  function size() {
    w = box.clientWidth || 600; h = box.clientHeight || 280;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    const dist = Math.max(14, W * 0.95 / Math.tan((camera.fov * Math.PI) / 360) / camera.aspect * 0.55);
    camera.position.set(0, H * 0.75, Math.min(dist, 60)); camera.lookAt(0, H * 0.42, 0); camera.updateProjectionMatrix();
    dirty = true;
  }
  function labelsUpdate() {
    bars.forEach((b, i) => {
      if (!lbEls[i].textContent) return;
      v3.set(b.position.x, 0, 0.55); group.localToWorld(v3); v3.project(camera);
      lbEls[i].style.left = ((v3.x + 1) / 2) * w + 'px'; lbEls[i].style.top = ((1 - v3.y) / 2) * h + 6 + 'px';
    });
  }
  function draw() {
    group.rotation.y = rotY; group.rotation.x = rotX;
    bars.forEach((b, i) => {
      const k = Math.min(1, Math.max(0, growT * 1.4 - (i / n) * 0.4));
      const e = 1 - Math.pow(1 - k, 3);
      b.scale.y = Math.max(0.001, b.userData.h * e); b.position.y = b.scale.y / 2;
      b.material.emissive.setHex(i === hover || i === pinned ? 0x224422 : 0x000000);
    });
    labelsUpdate(); renderer.render(scene, camera); dirty = false;
  }
  function loop(ts) {
    if (growT < 1) { growT = Math.min(1, growT + 0.035); dirty = true; }
    if (dirty) draw();
    raf = requestAnimationFrame(loop);
  }

  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(bars, false)[0];
    return hit ? hit.object.userData.i : -1;
  }
  function showTip(i, ev) {
    if (i < 0) { tip.hidden = true; return; }
    const s = seri[i], r = box.getBoundingClientRect();
    tip.innerHTML = '<b></b><small></small>'; tip.firstChild.textContent = fmt.rp(s.omzet); tip.lastChild.textContent = fmt.tgl(s.tanggal) + ' · ' + s.trx + ' transaksi';
    tip.hidden = false;
    const x = Math.min(Math.max(ev.clientX - r.left, 70), r.width - 70);
    tip.style.left = x + 'px'; tip.style.top = Math.max(ev.clientY - r.top, 50) + 'px';
  }

  const el = renderer.domElement;
  const onDown = (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture && el.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      rotY = Math.max(-1.15, Math.min(1.15, rotY + dx * 0.006));
      rotX = Math.max(0.0, Math.min(0.6, rotX + dy * 0.004));
      drag.x = e.clientX; drag.y = e.clientY; dirty = true; tip.hidden = true; return;
    }
    const i = pick(e); if (i !== hover) { hover = i; dirty = true; } showTip(i, e); el.style.cursor = i >= 0 ? 'pointer' : 'grab';
  };
  const onUp = (e) => {
    if (drag && !drag.moved) { const i = pick(e); pinned = i === pinned ? -1 : i; hover = i; dirty = true; showTip(pinned >= 0 ? pinned : -1, e); }
    drag = null;
  };
  const onLeave = () => { if (!drag) { hover = -1; if (pinned < 0) tip.hidden = true; dirty = true; } };
  el.style.cursor = 'grab';
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointerleave', onLeave);

  const ro = new ResizeObserver(size); ro.observe(box);
  size(); raf = requestAnimationFrame(loop);

  return {
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointerleave', onLeave);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      renderer.dispose(); box.innerHTML = '';
    }
  };
}
