// Glossy 3D objects on glass stands: a graduation cap, a certificate shield and a school bus.
// mountGlossy(canvas, THREE) works with three.js r128 and later. Returns a stop function.
export function mountGlossy(canvas, T) {
  let R;
  try {R = new T.WebGLRenderer({canvas, antialias: true, alpha: true});} catch (e) {return () => {};}
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(32, 1, .1, 100);
  scene.add(new T.HemisphereLight(0xffffff, 0x5566ff, 1));
  const key = new T.DirectionalLight(0xffffff, 1.3); key.position.set(4, 8, 6); scene.add(key);
  const rim = new T.PointLight(0x8fa2ff, 1.6, 30); rim.position.set(-5, 3, 4); scene.add(rim);
  const shine = (c, r = .22) => new T.MeshPhysicalMaterial({color: c, metalness: .15, roughness: r, clearcoat: 1, clearcoatRoughness: .12});
  const glass = new T.MeshPhysicalMaterial({color: 0xa9b8ff, metalness: 0, roughness: .08, transparent: true, opacity: .5, clearcoat: 1});
  const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => {const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o;};

  const items = [];
  const stand = (x, h) => {
    const g = new T.Group(); g.position.x = x; scene.add(g);
    mesh(new T.BoxGeometry(1.7, h, 1.7), glass, 0, h / 2, 0, g);
    for (let i = -1; i <= 1; i += 2) mesh(new T.BoxGeometry(.02, h, 1.7), shine(0xc9d3ff, .1), i * .42, h / 2, .86, g);
    mesh(new T.BoxGeometry(1.8, .08, 1.8), shine(0xdfe5ff, .1), 0, h + .04, 0, g);
    const top = new T.Group(); top.position.y = h + .9; g.add(top); items.push(top);
    return top;
  };
  // graduation cap
  const cap = stand(-2.7, 1.6);
  mesh(new T.CylinderGeometry(.5, .6, .45, 32), shine(0x1b2a8f), 0, -.15, 0, cap);
  const board = mesh(new T.BoxGeometry(1.6, .1, 1.6), shine(0x22339f), 0, .12, 0, cap); board.rotation.y = Math.PI / 4;
  mesh(new T.SphereGeometry(.07, 16, 12), shine(0xffc83d), 0, .19, 0, cap);
  const cord = mesh(new T.CylinderGeometry(.02, .02, .55, 8), shine(0xffc83d), .55, -.08, .2, cap); cord.rotation.z = .2;
  mesh(new T.CylinderGeometry(.06, .1, .2, 12), shine(0xffc83d), .6, -.4, .2, cap);
  cap.rotation.x = .25;
  // certificate shield with a check mark
  const shield = stand(0, 2.3);
  const s = new T.Shape();
  s.moveTo(0, 1); s.quadraticCurveTo(.5, .85, .85, .85); s.lineTo(.85, .1); s.quadraticCurveTo(.8, -.7, 0, -1.05); s.quadraticCurveTo(-.8, -.7, -.85, .1); s.lineTo(-.85, .85); s.quadraticCurveTo(-.5, .85, 0, 1);
  const sg = new T.ExtrudeGeometry(s, {depth: .28, bevelEnabled: true, bevelThickness: .1, bevelSize: .08, bevelSegments: 5, curveSegments: 24}); sg.center();
  mesh(sg, shine(0x2f45e0, .18), 0, .1, 0, shield).scale.setScalar(.85);
  const tick = new T.CatmullRomCurve3([new T.Vector3(-.32, .1, 0), new T.Vector3(-.08, -.16, 0), new T.Vector3(.36, .38, 0)], false, 'catmullrom', 0);
  mesh(new T.TubeGeometry(tick, 24, .075, 12, false), shine(0xffffff, .3), 0, .1, .26, shield);
  // school bus
  const bus = stand(2.7, 1.2);
  mesh(new T.BoxGeometry(1.5, .7, .8), shine(0xffc83d), 0, 0, 0, bus);
  mesh(new T.BoxGeometry(1.4, .08, .75), shine(0xffdb70), 0, .38, 0, bus);
  for (let i = 0; i < 3; i++) mesh(new T.BoxGeometry(.32, .24, .82), shine(0x22339f, .1), -.45 + i * .42, .12, 0, bus);
  mesh(new T.BoxGeometry(1.52, .08, .82), shine(0x1b1b2b), 0, -.22, 0, bus);
  [[-.48, .4], [.48, .4], [-.48, -.4], [.48, -.4]].forEach(([x, z]) => {const w = mesh(new T.CylinderGeometry(.15, .15, .1, 20), shine(0x1b1b2b, .4), x, -.36, z, bus); w.rotation.x = Math.PI / 2;});
  bus.rotation.y = -.5;

  let mx = 0, my = 0, run = true;
  const onMove = e => {mx = e.clientX / window.innerWidth - .5; my = e.clientY / window.innerHeight - .5;};
  window.addEventListener('pointermove', onMove, {passive: true});
  const fit = () => {const w = canvas.clientWidth || 600, h = canvas.clientHeight || 300; R.setSize(w, h, false); cam.aspect = w / h; cam.position.set(0, 2.6, w < 500 ? 13 : 10.5); cam.lookAt(0, 1.7, 0); cam.updateProjectionMatrix();};
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null; ro ? ro.observe(canvas) : fit(); fit();
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const loop = () => {
    if (!run) return;
    const t = (performance.now() - t0) / 1000;
    items.forEach((it, n) => {it.position.y = it.userData.y0 ?? (it.userData.y0 = it.position.y); it.position.y = it.userData.y0 + (still ? 0 : Math.sin(t * 1.4 + n) * .12); it.rotation.y = (n === 2 ? -.5 : 0) + (still ? 0 : Math.sin(t * .6 + n) * .35) + mx * .6;});
    scene.rotation.x = my * .08;
    R.render(scene, cam);
    if (!still) requestAnimationFrame(loop);
  };
  loop();
  return () => {run = false; window.removeEventListener('pointermove', onMove); ro && ro.disconnect(); R.dispose();};
}
