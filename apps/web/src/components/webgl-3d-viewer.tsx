'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Pause, Play, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui';

export type WebglSceneMode = 'supply_chain' | 'profitability' | 'funnel';

interface Webgl3DViewerProps {
  mode: WebglSceneMode;
  onModeChange: (next: WebglSceneMode) => void;
  revenueB: number;
  cogsPct: number;
  tradePct: number;
  opexPct: number;
  ebitMargin: number;
  step1Pct: number;
  step2Pct: number;
  endToEndCvr: number;
  industryLabel: string;
  scenarioLabel: string;
}

export function Webgl3DViewer({
  mode,
  onModeChange,
  revenueB,
  cogsPct,
  tradePct,
  opexPct,
  ebitMargin,
  step1Pct,
  step2Pct,
  endToEndCvr,
  industryLabel,
  scenarioLabel,
}: Webgl3DViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 640;
    const height = el.clientHeight || 380;

    // Renderer with ACES filmic tone mapping & soft shadow map for photorealistic ceramic/glass studio feel
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(6.8, 5.4, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.1;

    // 3-Point Architectural Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xfdfcf8, 0x2c3e32, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
    keyLight.position.set(8, 12, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa4c5a4, 0.75);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    // Shared PBR Materials (Editorial Forest Minimalism: Sage Green, Ceramic Ivory, Warm Charcoal, Brushed Brass, Frosted Glass)
    const matIvoryCeramic = new THREE.MeshStandardMaterial({
      color: 0xf4f5ef,
      roughness: 0.35,
      metalness: 0.05,
    });
    const matSageMatte = new THREE.MeshStandardMaterial({
      color: 0x3b5d46,
      roughness: 0.42,
      metalness: 0.08,
    });
    const matSageLight = new THREE.MeshStandardMaterial({
      color: 0x6f987a,
      roughness: 0.38,
      metalness: 0.08,
    });
    const matCharcoal = new THREE.MeshStandardMaterial({
      color: 0x242c26,
      roughness: 0.48,
      metalness: 0.18,
    });
    const matBrass = new THREE.MeshStandardMaterial({
      color: 0xc5a35a,
      roughness: 0.24,
      metalness: 0.82,
    });
    const matDanger = new THREE.MeshStandardMaterial({
      color: 0xa44545,
      roughness: 0.4,
      metalness: 0.1,
    });
    const matFrostedGlass = new THREE.MeshPhysicalMaterial({
      color: 0xd9e8dc,
      roughness: 0.15,
      metalness: 0.05,
      transmission: 0.58,
      thickness: 0.6,
      transparent: true,
      opacity: 0.86,
    });

    // Architectural Studio Pedestal Plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.95, 0.38, 48), matIvoryCeramic);
    plinth.position.y = -0.2;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(4.72, 0.035, 16, 64), matBrass);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = -0.01;
    scene.add(brassTrim);

    // Subtle architectural grid lines on pedestal
    const grid = new THREE.GridHelper(6.6, 12, 0x3b5d46, 0xcbd3cb);
    grid.position.y = 0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

    const animators: Array<(t: number) => void> = [];

    if (mode === 'supply_chain') {
      // 1. Factory Complex (Left Back)
      const factoryGroup = new THREE.Group();
      factoryGroup.position.set(-2.3, 0, -1.6);
      const factoryBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.3), matIvoryCeramic);
      factoryBase.position.y = 0.45;
      factoryBase.castShadow = true;
      factoryBase.receiveShadow = true;
      factoryGroup.add(factoryBase);

      const roofBand = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 1.34), matSageMatte);
      roofBand.position.y = 0.94;
      roofBand.castShadow = true;
      factoryGroup.add(roofBand);

      // Two cylindrical silos
      for (const sx of [-0.45, 0.05]) {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.45, 24), matCharcoal);
        silo.position.set(sx, 0.72, -0.35);
        silo.castShadow = true;
        factoryGroup.add(silo);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24), matBrass);
        cap.position.set(sx, 1.47, -0.35);
        factoryGroup.add(cap);
      }

      // Spinning Eco-Turbine on factory
      const turbineHub = new THREE.Group();
      turbineHub.position.set(0.55, 1.55, 0.25);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.65, 12), matCharcoal);
      pole.position.set(0.55, 1.22, 0.25);
      factoryGroup.add(pole);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.015), matBrass);
        blade.position.y = 0.21;
        const pivot = new THREE.Group();
        pivot.rotation.z = (b * Math.PI * 2) / 3;
        pivot.add(blade);
        turbineHub.add(pivot);
      }
      factoryGroup.add(turbineHub);
      scene.add(factoryGroup);
      animators.push((t) => {
        turbineHub.rotation.z = t * 2.4;
      });

      // 2. Automated Central Distribution Hub (Center)
      const hubGroup = new THREE.Group();
      hubGroup.position.set(0, 0, 0);
      const hubBody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.8, 8), matSageMatte);
      hubBody.position.y = 0.4;
      hubBody.castShadow = true;
      hubBody.receiveShadow = true;
      hubGroup.add(hubBody);

      const hubDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        matFrostedGlass
      );
      hubDome.position.y = 0.8;
      hubGroup.add(hubDome);

      const hubRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.035, 12, 48), matBrass);
      hubRing.rotation.x = Math.PI / 2;
      hubRing.position.y = 0.82;
      hubGroup.add(hubRing);
      scene.add(hubGroup);
      animators.push((t) => {
        hubRing.position.y = 0.82 + Math.sin(t * 2) * 0.05;
      });

      // 3. Modern Trade Proximity Store (Right Front)
      const mtGroup = new THREE.Group();
      mtGroup.position.set(2.3, 0, 1.2);
      const mtBuilding = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 1.1), matIvoryCeramic);
      mtBuilding.position.y = 0.425;
      mtBuilding.castShadow = true;
      mtGroup.add(mtBuilding);
      const mtGlass = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.45, 0.06), matFrostedGlass);
      mtGlass.position.set(0, 0.35, 0.56);
      mtGroup.add(mtGlass);
      const mtAwning = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.1, 0.35), matSageMatte);
      mtAwning.position.set(0, 0.68, 0.65);
      mtGroup.add(mtAwning);
      scene.add(mtGroup);

      // 4. E-Commerce Fulfillment Tower (Right Back)
      const ecGroup = new THREE.Group();
      ecGroup.position.set(2.1, 0, -1.7);
      const ecTower = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.75, 1.05), matCharcoal);
      ecTower.position.y = 0.875;
      ecTower.castShadow = true;
      ecGroup.add(ecTower);
      for (let floor = 0; floor < 3; floor++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 1.08), matFrostedGlass);
        band.position.y = 0.4 + floor * 0.46;
        ecGroup.add(band);
      }
      const ecCrown = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 1.1), matBrass);
      ecCrown.position.y = 1.78;
      ecGroup.add(ecCrown);
      scene.add(ecGroup);

      // Curved Logistics Lanes + 6 Animated Delivery Vehicles
      const routes = [
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-1.6, 0.08, -1.2),
          new THREE.Vector3(-0.9, 0.08, -0.4),
          new THREE.Vector3(-0.3, 0.08, -0.1)
        ),
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0.4, 0.08, 0.2),
          new THREE.Vector3(1.2, 0.08, 0.9),
          new THREE.Vector3(1.8, 0.08, 1.1)
        ),
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0.4, 0.08, -0.2),
          new THREE.Vector3(1.1, 0.08, -1.1),
          new THREE.Vector3(1.65, 0.08, -1.4)
        ),
      ];

      routes.forEach((curve, rIdx) => {
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 32, 0.055, 8, false),
          matSageLight
        );
        scene.add(tube);

        for (let k = 0; k < 2; k++) {
          const truck = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.16, 0.16),
            k === 0 ? matBrass : matCharcoal
          );
          truck.castShadow = true;
          scene.add(truck);
          const offset = (k * 0.5 + rIdx * 0.2) % 1;
          animators.push((t) => {
            const u = (t * 0.26 + offset) % 1;
            const pos = curve.getPointAt(u);
            const tan = curve.getTangentAt(u);
            truck.position.set(pos.x, pos.y + 0.1, pos.z);
            truck.lookAt(pos.x + tan.x, pos.y + 0.1, pos.z + tan.z);
          });
        }
      });
    } else if (mode === 'profitability') {
      // Real-time 3D Waterfall Towers driven by live Revenue / COGS / Trade / OPEX / EBIT sliders
      const ebitNorm = Math.max(0.45, Math.min(3.4, (Math.abs(ebitMargin) / 30) * 3.0));
      const columns = [
        { x: -2.6, h: Math.max(1.2, (revenueB / 2500) * 3.4 + 0.8), mat: matSageMatte },
        { x: -1.3, h: Math.max(0.6, (cogsPct / 80) * 2.8), mat: matCharcoal },
        { x: 0.0, h: Math.max(0.45, (tradePct / 30) * 2.3), mat: matBrass },
        { x: 1.3, h: Math.max(0.45, (opexPct / 30) * 2.2), mat: matSageLight },
        { x: 2.6, h: ebitNorm, mat: ebitMargin >= 0 ? matSageMatte : matDanger },
      ];

      columns.forEach((col, idx) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.82, col.h, 0.82), col.mat);
        mesh.position.set(col.x, col.h / 2, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);

        // Frosted glass outer sleeve + brass crown
        const glassSleeve = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, col.h * 0.32, 0.92),
          matFrostedGlass
        );
        glassSleeve.position.set(col.x, col.h * 0.84, 0);
        scene.add(glassSleeve);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.86), matBrass);
        cap.position.set(col.x, col.h + 0.05, 0);
        scene.add(cap);

        animators.push((t) => {
          cap.position.y = col.h + 0.08 + Math.sin(t * 2 + idx) * 0.04;
        });
      });

      // MECE Structural Bridge Bar behind towers
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 0.18), matIvoryCeramic);
      bridge.position.set(0, 0.12, -1.1);
      scene.add(bridge);
    } else {
      // 3D Concentric Conversion Funnel & Risk Guardrail Sculpture with 36 cascading data spheres
      const ringSpecs = [
        { y: 2.85, r: 2.05, mat: matFrostedGlass },
        { y: 2.0, r: Math.max(0.75, (step1Pct / 100) * 1.9), mat: matSageLight },
        { y: 1.15, r: Math.max(0.55, ((step1Pct * step2Pct) / 10000) * 1.85), mat: matSageMatte },
        { y: 0.35, r: Math.max(0.4, (endToEndCvr / 100) * 1.7 + 0.32), mat: matCharcoal },
      ];

      ringSpecs.forEach((rs, idx) => {
        const torus = new THREE.Mesh(new THREE.TorusGeometry(rs.r, 0.14, 20, 64), rs.mat);
        torus.rotation.x = Math.PI / 2;
        torus.position.y = rs.y;
        torus.castShadow = true;
        scene.add(torus);
        animators.push((t) => {
          torus.rotation.z = t * (0.25 + idx * 0.12) * (idx % 2 === 0 ? 1 : -1);
        });
      });

      // Outer Tilted Brass Risk Guardrail Ring
      const guardrail = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.04, 16, 72), matBrass);
      guardrail.position.y = 1.65;
      guardrail.rotation.x = Math.PI / 2.6;
      scene.add(guardrail);
      animators.push((t) => {
        guardrail.rotation.z = t * 0.4;
      });

      // 36 Animated Cascading Conversion Data Spheres
      for (let p = 0; p < 36; p++) {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 14, 14),
          p % 3 === 0 ? matBrass : matSageMatte
        );
        scene.add(sphere);
        const angleBase = (p / 36) * Math.PI * 2;
        const phase = (p % 12) / 12;
        animators.push((t) => {
          const progress = (t * 0.28 + phase) % 1;
          const y = 3.1 - progress * 2.85;
          const radius = 1.95 * (1 - progress * 0.72);
          const angle = angleBase + t * 0.8 + progress * 2.5;
          sphere.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        });
      }
    }

    // ResizeObserver for crisp responsive rendering
    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || 640;
      const h = el.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      controls.autoRotate = autoRotateRef.current;
      controls.update();
      for (const fn of animators) fn(t);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [mode, revenueB, cogsPct, tradePct, opexPct, ebitMargin, step1Pct, step2Pct, endToEndCvr, resetTick]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-ink">
            Studio WebGL 3D Siêu chân thực (Kéo chuột xoay 360° · Cuộn phóng to/nhỏ)
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'supply_chain' as const, label: 'Chuỗi cung ứng 3D' },
            { id: 'profitability' as const, label: 'Thác nước P&L 3D' },
            { id: 'funnel' as const, label: 'Phễu & Rủi ro 3D' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`rounded-input border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                mode === m.id
                  ? 'border-primary bg-primary text-primary-fg'
                  : 'border-border bg-surface text-muted hover:text-ink'
              }`}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-input border border-border bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink"
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{autoRotate ? 'Dừng xoay' : 'Tự xoay'}</span>
          </button>
          <button
            type="button"
            onClick={() => setResetTick((v) => v + 1)}
            aria-label="Đặt lại góc nhìn 3D"
            className="inline-flex items-center gap-1 rounded-input border border-border bg-subtle px-2 py-1 text-[11px] font-medium text-ink"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-panel border border-border bg-gradient-to-b from-bg to-subtle/70">
        <div
          ref={containerRef}
          className="h-[340px] w-full cursor-grab active:cursor-grabbing sm:h-[380px]"
          aria-label="Mô hình WebGL 3D tương tác xoay 360 độ"
        />
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="primary">Three.js WebGL PBR</Badge>
          <Badge tone="neutral">{industryLabel}</Badge>
        </div>
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span>Kịch bản: {scenarioLabel}</span>
          <span>Giữ chuột trái kéo xoay 360° · Lăn chuột để Zoom</span>
        </div>
      </div>
    </div>
  );
}
