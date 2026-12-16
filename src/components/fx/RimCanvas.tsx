import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RIM_FINISHES, type RimDesign } from './rimData';

interface RimCanvasProps {
  design: RimDesign;
  finishId: string;
  spinTick: number;
  resetTick: number;
  onFail: () => void;
}

interface Rig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  spin: THREE.Group;
  rimGroupHolder: THREE.Group;
  rimMat: THREE.MeshPhysicalMaterial;
  targetColor: THREE.Color;
  state: {
    yaw: number;
    pitch: number;
    yawVel: number;
    spinVel: number;
    pop: number;
    idle: number;
  };
}

const BASE_YAW = -0.55;
const BASE_PITCH = 0.12;

function makeLogoTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#18181b';
  g.beginPath();
  g.arc(128, 128, 126, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fce500';
  g.beginPath();
  g.arc(128, 128, 108, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#18181b';
  g.font = '900 150px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('M', 128, 140);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTreadTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#000000';
  g.lineWidth = 12;
  for (const y of [86, 170]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  g.lineWidth = 6;
  const n = 96;
  for (let i = 0; i < n; i += 1) {
    const x = (i / n) * c.width;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 18, 86);
    g.moveTo(x + 18, 86);
    g.lineTo(x, 170);
    g.moveTo(x, 170);
    g.lineTo(x + 18, 256);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function extrudeSpoke(shape: THREE.Shape, depth = 0.06) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function poly(points: Array<[number, number]>) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

const R0 = 0.13;
const R1 = 0.6;
const SPOKE_TILT = Math.atan((0.24 - 0.03) / (R1 - R0));

function addSpoke(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  angle: number,
  offsetX = 0,
) {
  const holder = new THREE.Group();
  holder.rotation.z = angle;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = SPOKE_TILT;
  mesh.position.set(offsetX, 0, 0.03 - R0 * Math.sin(SPOKE_TILT));
  holder.add(mesh);
  parent.add(holder);
}

function buildRim(design: RimDesign, rimMat: THREE.MeshPhysicalMaterial, extras: {
  chrome: THREE.Material;
  logo: THREE.Texture;
}) {
  const group = new THREE.Group();

  // Barrel + lips
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.585, 0.585, 0.5, 128, 1, true).rotateX(Math.PI / 2),
    rimMat,
  );
  (barrel.material as THREE.Material).side = THREE.DoubleSide;
  group.add(barrel);
  for (const z of [0.25, -0.25]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.612, 0.03, 18, 128), rimMat);
    lip.position.z = z;
    group.add(lip);
  }

  // Dark inner well so nothing "see-through" shows behind the spokes
  const well = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 64),
    new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 }),
  );
  well.position.z = -0.2;
  well.rotation.y = Math.PI;
  group.add(well);

  // Brake disc, hat & red caliper
  const discMat = new THREE.MeshStandardMaterial({ color: 0x3b3d41, metalness: 0.55, roughness: 0.6 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 96).rotateX(Math.PI / 2), discMat);
  disc.position.z = -0.06;
  group.add(disc);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 48).rotateX(Math.PI / 2), discMat);
  hat.position.z = -0.02;
  group.add(hat);

  const cs = new THREE.Shape();
  cs.absarc(0, 0, 0.56, -0.34, 0.34, false);
  cs.absarc(0, 0, 0.4, 0.34, -0.34, true);
  cs.closePath();
  const caliper = new THREE.Mesh(
    new THREE.ExtrudeGeometry(cs, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 3,
    }),
    new THREE.MeshPhysicalMaterial({ color: 0x9e0d12, metalness: 0.1, roughness: 0.45, clearcoat: 0.5 }),
  );
  caliper.position.z = -0.15;
  caliper.rotation.z = 0.65;
  group.add(caliper);

  // Spokes by design
  const spokes = new THREE.Group();
  group.add(spokes);

  if (design === 'five') {
    const geo = extrudeSpoke(
      poly([[-0.055, R0], [0.055, R0], [0.12, 0.4], [0.155, R1], [-0.155, R1], [-0.12, 0.4]]),
      0.07,
    );
    for (let k = 0; k < 5; k += 1) addSpoke(spokes, geo, rimMat, (k / 5) * Math.PI * 2);
  } else if (design === 'ten') {
    const geo = extrudeSpoke(poly([[-0.03, R0], [0.03, R0], [0.058, R1], [-0.058, R1]]), 0.06);
    for (let k = 0; k < 10; k += 1) addSpoke(spokes, geo, rimMat, (k / 10) * Math.PI * 2);
  } else if (design === 'twin') {
    const geo = extrudeSpoke(poly([[-0.026, R0], [0.026, R0], [0.04, R1], [-0.04, R1]]), 0.06);
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2;
      addSpoke(spokes, geo, rimMat, a, -0.05);
      addSpoke(spokes, geo, rimMat, a, 0.05);
    }
  } else if (design === 'mesh') {
    const lean = 0.22;
    const gA = extrudeSpoke(poly([[-0.017, R0], [0.017, R0], [0.017 + lean, R1], [-0.017 + lean, R1]]), 0.05);
    const gB = extrudeSpoke(poly([[-0.017, R0], [0.017, R0], [0.017 - lean, R1], [-0.017 - lean, R1]]), 0.05);
    const n = 14;
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2;
      addSpoke(spokes, gA, rimMat, a);
      addSpoke(spokes, gB, rimMat, a);
    }
  } else {
    const disc2 = new THREE.Shape();
    disc2.absarc(0, 0, 0.6, 0, Math.PI * 2, false);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.085, 0, Math.PI * 2, true);
      disc2.holes.push(hole);
    }
    const mesh = new THREE.Mesh(extrudeSpoke(disc2, 0.05), rimMat);
    mesh.position.z = 0.15;
    spokes.add(mesh);
  }

  // Hub, logo & lug nuts
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.09, 56).rotateX(Math.PI / 2), rimMat);
  cap.position.z = 0.07;
  group.add(cap);
  const logo = new THREE.Mesh(
    new THREE.CircleGeometry(0.062, 48),
    new THREE.MeshBasicMaterial({ map: extras.logo, transparent: true }),
  );
  logo.position.z = 0.1175;
  group.add(logo);
  const nutGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6).rotateX(Math.PI / 2);
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
    const nut = new THREE.Mesh(nutGeo, extras.chrome);
    nut.position.set(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.11);
    group.add(nut);
  }

  return group;
}

function buildTire() {
  const group = new THREE.Group();
  const rubber = new THREE.MeshStandardMaterial({ color: 0x161617, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });

  const path = new THREE.Path();
  path.moveTo(0.6, -0.27);
  path.quadraticCurveTo(0.8, -0.3, 0.93, -0.2);
  path.quadraticCurveTo(1.0, -0.16, 1.0, -0.1);
  path.lineTo(1.0, 0.1);
  path.quadraticCurveTo(1.0, 0.16, 0.93, 0.2);
  path.quadraticCurveTo(0.8, 0.3, 0.6, 0.27);
  const body = new THREE.Mesh(new THREE.LatheGeometry(path.getPoints(22), 180).rotateX(Math.PI / 2), rubber);
  group.add(body);

  const tread = new THREE.Mesh(
    new THREE.CylinderGeometry(1.004, 1.004, 0.2, 240, 1, true).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x101011,
      roughness: 0.95,
      bumpMap: makeTreadTexture(),
      bumpScale: 2.2,
    }),
  );
  group.add(tread);

  const stripe = new THREE.MeshBasicMaterial({ color: 0xfce500, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.715, 0.735, 128), stripe);
    ring.position.z = 0.283 * side;
    if (side < 0) ring.rotation.y = Math.PI;
    group.add(ring);
  }
  return group;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
}

export default function RimCanvas({ design, finishId, spinTick, resetTick, onFail }: RimCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<Rig | null>(null);
  const extrasRef = useRef<{ chrome: THREE.Material; logo: THREE.Texture } | null>(null);
  const designRef = useRef(design);
  designRef.current = design;
  const finishRef = useRef(finishId);
  finishRef.current = finishId;

  // ---- mount: renderer, scene, loop, interaction
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.style.cursor = 'grab';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 4.9);

    const key = new THREE.DirectionalLight(0xfff2d6, 2.1);
    key.position.set(3, 3.5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x9db8ff, 0.9);
    fill.position.set(-4, -1, 2.5);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));

    const logo = makeLogoTexture();
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, metalness: 1, roughness: 0.18 });
    extrasRef.current = { chrome, logo };

    const initial = RIM_FINISHES.find((f) => f.id === finishRef.current) ?? RIM_FINISHES[0];
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initial.color),
      metalness: initial.metalness,
      roughness: initial.roughness,
      clearcoat: initial.clearcoat,
      clearcoatRoughness: 0.08,
    });

    const wheel = new THREE.Group();
    const spin = new THREE.Group();
    wheel.add(spin);
    spin.add(buildTire());
    const rimGroupHolder = new THREE.Group();
    spin.add(rimGroupHolder);
    rimGroupHolder.add(buildRim(designRef.current, rimMat, { chrome, logo }));
    scene.add(wheel);

    const rig: Rig = {
      renderer,
      scene,
      spin,
      rimGroupHolder,
      rimMat,
      targetColor: new THREE.Color(initial.color),
      state: { yaw: BASE_YAW, pitch: BASE_PITCH, yawVel: 0, spinVel: 0, pop: 1, idle: 0 },
    };
    rigRef.current = rig;

    // sizing
    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 0.9 ? 40 : 32;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // visibility gating
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    // interaction
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let moved = 0;
    const s = rig.state;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      s.idle = 0;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      s.yaw += dx * 0.011;
      s.yawVel = dx * 0.011;
      if (e.pointerType === 'mouse') s.pitch = Math.max(-0.55, Math.min(0.55, s.pitch + dy * 0.006));
      s.idle = 0;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      canvas.style.cursor = 'grab';
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      if (moved < 5) s.spinVel = Math.min(s.spinVel + 9, 26); // tap = kick the wheel
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    // loop
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible || document.hidden) return;

      if (!dragging) {
        s.yaw += s.yawVel;
        s.yawVel *= 0.93;
        s.idle += dt;
      }
      const swayAmt = Math.min(Math.max(s.idle - 2.5, 0) / 2, 1);
      const t = clock.elapsedTime;
      wheel.rotation.y = s.yaw + Math.sin(t * 0.6) * 0.32 * swayAmt;
      wheel.rotation.x = s.pitch + Math.sin(t * 0.45) * 0.05 * swayAmt;

      s.spinVel *= Math.exp(-dt * 0.9);
      if (s.spinVel < 0.02) s.spinVel = 0;
      spin.rotation.z -= (s.spinVel + 0.25) * dt;

      // pop-in easing when design swaps
      s.pop += (1 - s.pop) * Math.min(dt * 9, 1);
      rimGroupHolder.scale.setScalar(s.pop);

      // smooth finish colour change
      rimMat.color.lerp(rig.targetColor, Math.min(dt * 7, 1));

      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      disposeGroup(scene);
      rimMat.dispose();
      chrome.dispose();
      logo.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      rigRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- design swap
  useEffect(() => {
    const rig = rigRef.current;
    const extras = extrasRef.current;
    if (!rig || !extras) return;
    const old = rig.rimGroupHolder.children[0];
    if (old) {
      rig.rimGroupHolder.remove(old);
      disposeGroup(old);
    }
    rig.rimGroupHolder.add(buildRim(design, rig.rimMat, extras));
    rig.state.pop = 0.82;
  }, [design]);

  // ---- finish swap
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const f = RIM_FINISHES.find((x) => x.id === finishId) ?? RIM_FINISHES[0];
    rig.targetColor.set(f.color);
    rig.rimMat.metalness = f.metalness;
    rig.rimMat.roughness = f.roughness;
    rig.rimMat.clearcoat = f.clearcoat;
  }, [finishId]);

  // ---- spin button
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig || spinTick === 0) return;
    rig.state.spinVel = 24;
    rig.state.idle = 0;
  }, [spinTick]);

  // ---- reset view
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig || resetTick === 0) return;
    rig.state.yaw = BASE_YAW;
    rig.state.pitch = BASE_PITCH;
    rig.state.yawVel = 0;
    rig.state.idle = 0;
  }, [resetTick]);

  return <div ref={hostRef} className="absolute inset-0" />;
}
