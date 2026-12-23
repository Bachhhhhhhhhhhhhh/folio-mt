'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Compass, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui';

export type LobbyWeatherMood = 'clear' | 'cloudy' | 'rain';

interface Lobby3DSphereProps {
  weatherMood: LobbyWeatherMood;
  cityName: string;
  tempC: number | null;
  dayCanChi: string;
  currentHourBranch: string;
  isAuspiciousNow: boolean;
}

export function Lobby3DSphere({
  weatherMood,
  cityName,
  tempC,
  dayCanChi,
  currentHourBranch,
  isAuspiciousNow,
}: Lobby3DSphereProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 640;
    const height = el.clientHeight || 390;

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

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(5.4, 3.6, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 12.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.15;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.85;

    // 3-Point Editorial Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfefcf6, 0x3b5d46, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      weatherMood === 'rain' ? 0xdbe6ec : 0xfff5df,
      weatherMood === 'rain' ? 1.55 : 2.15
    );
    keyLight.position.set(7, 10, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa4c5a4, 0.95);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const sunPointLight = new THREE.PointLight(0xe5b968, 1.4, 14);
    scene.add(sunPointLight);

    // PBR Materials (Editorial Forest Minimalism: Ceramic Ivory, Sage Green, Brushed Brass, Charcoal)
    const matSageCore = new THREE.MeshPhysicalMaterial({
      color: 0x2f4f3a,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });
    const matSageLight = new THREE.MeshStandardMaterial({
      color: 0x6f9678,
      roughness: 0.38,
      metalness: 0.12,
    });
    const matBrass = new THREE.MeshStandardMaterial({
      color: 0xc5a35e,
      roughness: 0.24,
      metalness: 0.82,
    });
    const matIvoryCeramic = new THREE.MeshStandardMaterial({
      color: 0xf4f2ea,
      roughness: 0.42,
      metalness: 0.04,
    });
    const matCharcoal = new THREE.MeshStandardMaterial({
      color: 0x242c27,
      roughness: 0.48,
      metalness: 0.25,
    });
    const matGlassHalo = new THREE.MeshPhysicalMaterial({
      color: 0xe6efe8,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.55,
      transparent: true,
      opacity: 0.42,
    });
    const matSun = new THREE.MeshStandardMaterial({
      color: 0xf2c972,
      emissive: 0xd99b26,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.3,
    });
    const matMoon = new THREE.MeshStandardMaterial({
      color: 0xf6f7f2,
      emissive: 0xb7c9bc,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.15,
    });

    // Architectural Pedestal Plinth
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = -2.25;
    scene.add(pedestalGroup);

    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 0.24, 64), matIvoryCeramic);
    baseDisc.receiveShadow = true;
    pedestalGroup.add(baseDisc);

    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(2.56, 0.03, 16, 64), matBrass);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.12;
    pedestalGroup.add(brassTrim);

    const innerCompassRing = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.55, 0.12, 48), matCharcoal);
    innerCompassRing.position.y = 0.18;
    innerCompassRing.receiveShadow = true;
    pedestalGroup.add(innerCompassRing);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.75, 32), matBrass);
    stem.position.y = 0.55;
    stem.castShadow = true;
    pedestalGroup.add(stem);

    // 4 Cardinal Compass Nibs on pedestal
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const nib = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), matBrass);
      nib.position.set(Math.cos(a) * 2.15, 0.16, Math.sin(a) * 2.15);
      nib.rotation.z = -Math.PI / 2;
      nib.rotation.y = -a;
      pedestalGroup.add(nib);
    }

    // Center Celestial Armillary Sphere (Hỗn Thiên Nghi 3D)
    const orrery = new THREE.Group();
    orrery.position.y = 0.35;
    scene.add(orrery);

    // Sculpted Core Globe
    const coreGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.92, 48, 48), matSageCore);
    coreGlobe.castShadow = true;
    coreGlobe.receiveShadow = true;
    orrery.add(coreGlobe);

    // Embossed Meridian & Latitude Wireframe Rings on Globe
    const globeRings = new THREE.Group();
    orrery.add(globeRings);
    for (let i = 0; i < 6; i++) {
      const mRing = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.011, 10, 64), matBrass);
      mRing.rotation.y = (i * Math.PI) / 6;
      globeRings.add(mRing);
    }
    [-0.45, 0, 0.45].forEach((latY) => {
      const rad = Math.sqrt(Math.max(0.05, 0.94 * 0.94 - latY * latY));
      const latRing = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.01, 10, 64), matIvoryCeramic);
      latRing.rotation.x = Math.PI / 2;
      latRing.position.y = latY;
      globeRings.add(latRing);
    });

    // Translucent Glass Atmosphere Shell
    const glassShell = new THREE.Mesh(new THREE.SphereGeometry(1.14, 36, 36), matGlassHalo);
    orrery.add(glassShell);

    // Ring 1: Ecliptic Hoàng Đạo Ring (tilted 23.5 deg) with 12 Địa Chi Brass Nodes
    const eclipticGroup = new THREE.Group();
    eclipticGroup.rotation.z = THREE.MathUtils.degToRad(23.5);
    orrery.add(eclipticGroup);

    const eclipticTorus = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.055, 20, 96), matBrass);
    eclipticTorus.rotation.x = Math.PI / 2;
    eclipticTorus.castShadow = true;
    eclipticGroup.add(eclipticTorus);

    const eclipticInner = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.02, 16, 96), matSageLight);
    eclipticInner.rotation.x = Math.PI / 2;
    eclipticGroup.add(eclipticInner);

    // 12 Địa Chi (Zodiac / 12 Hours) Brass Medallions along the Ecliptic
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const isMajor = i % 3 === 0;
      const node = new THREE.Mesh(
        new THREE.OctahedronGeometry(isMajor ? 0.095 : 0.065, 0),
        isMajor ? matIvoryCeramic : matBrass
      );
      node.position.set(Math.cos(angle) * 1.68, 0, Math.sin(angle) * 1.68);
      eclipticGroup.add(node);
    }

    // Ring 2: Equatorial Harmonic Ring
    const equatorialGroup = new THREE.Group();
    equatorialGroup.rotation.x = THREE.MathUtils.degToRad(62);
    orrery.add(equatorialGroup);

    const equatorialTorus = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.032, 16, 96), matCharcoal);
    equatorialTorus.castShadow = true;
    equatorialGroup.add(equatorialTorus);

    // Ring 3: Outer Meridian Brass Ring
    const meridianRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.038, 16, 96), matBrass);
    meridianRing.castShadow = true;
    orrery.add(meridianRing);

    // Polar Axis Rod
    const axisRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.65, 16), matBrass);
    axisRod.rotation.z = THREE.MathUtils.degToRad(23.5);
    orrery.add(axisRod);

    // Orbiting Sun & Moon
    const sunOrbit = new THREE.Group();
    sunOrbit.rotation.z = THREE.MathUtils.degToRad(16);
    orrery.add(sunOrbit);
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 32), matSun);
    sunMesh.position.set(2.45, 0.25, 0);
    sunOrbit.add(sunMesh);

    const moonOrbit = new THREE.Group();
    moonOrbit.rotation.z = THREE.MathUtils.degToRad(-28);
    orrery.add(moonOrbit);
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 24), matMoon);
    moonMesh.position.set(-2.2, 0.45, 0);
    moonOrbit.add(moonMesh);

    // Ambient Weather Particles (Golden starlight motes when clear/cloudy, soft raindrops when rain)
    const particleCount = weatherMood === 'rain' ? 90 : 48;
    const pGeom = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 7.5;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 7.5;
    }
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: weatherMood === 'rain' ? 0x7ea1b2 : 0xc9a962,
      size: weatherMood === 'rain' ? 0.065 : 0.075,
      transparent: true,
      opacity: weatherMood === 'rain' ? 0.65 : 0.72,
    });
    const particles = new THREE.Points(pGeom, pMat);
    scene.add(particles);

    // Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      controls.autoRotate = autoRotateRef.current;
      controls.update();

      // Gentle breathing levitation & celestial rotation
      orrery.position.y = 0.35 + Math.sin(t * 0.9) * 0.08;
      globeRings.rotation.y = t * 0.24;
      coreGlobe.rotation.y = t * 0.16;
      eclipticGroup.rotation.y = t * 0.18;
      equatorialGroup.rotation.z = -t * 0.14;
      sunOrbit.rotation.y = t * 0.42;
      moonOrbit.rotation.y = -t * 0.65;

      const worldSun = new THREE.Vector3();
      sunMesh.getWorldPosition(worldSun);
      sunPointLight.position.copy(worldSun);

      // Update weather particles
      const attr = pGeom.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let py = attr.getY(i);
        if (weatherMood === 'rain') {
          py -= 0.045;
          if (py < -2.4) py = 2.8;
        } else {
          py += Math.sin(t + i) * 0.002;
        }
        attr.setY(i, py);
      }
      attr.needsUpdate = true;

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!el) return;
      const w = el.clientWidth || 640;
      const h = el.clientHeight || 390;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [weatherMood, resetTick]);

  return (
    <div className="relative overflow-hidden rounded-panel border border-border bg-gradient-to-b from-surface via-bg to-subtle shadow-sm">
      {/* Top Floating HUD */}
      <div className="pointer-events-none absolute left-3.5 right-3.5 top-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <Badge tone="primary">
            <Compass className="mr-1 inline h-3 w-3" />
            Thiên Cầu Hoàng Đạo 3D
          </Badge>
          <Badge tone={isAuspiciousNow ? 'success' : 'neutral'}>
            <Sparkles className="mr-1 inline h-3 w-3" />
            {isAuspiciousNow ? `Giờ ${currentHourBranch} · Hoàng Đạo` : `Giờ ${currentHourBranch}`}
          </Badge>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-input border border-border bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur-sm transition-colors hover:bg-subtle"
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{autoRotate ? 'Dừng xoay' : 'Tự xoay'}</span>
          </button>
          <button
            type="button"
            onClick={() => setResetTick((t) => t + 1)}
            title="Đặt lại góc nhìn 3D"
            className="inline-flex items-center gap-1 rounded-input border border-border bg-surface/90 px-2 py-1 text-[11px] font-medium text-ink backdrop-blur-sm transition-colors hover:bg-subtle"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Interactive WebGL Canvas */}
      <div
        ref={containerRef}
        className="h-[360px] w-full cursor-grab active:cursor-grabbing sm:h-[460px] lg:h-[540px]"
        aria-label="Mô hình Thiên Cầu Hoàng Đạo 3D WebGL tương tác xoay 360 độ"
      />

      {/* Bottom Floating Caption */}
      <div className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span className="rounded-input border border-border/70 bg-surface/85 px-2.5 py-1 backdrop-blur-sm">
          <strong className="text-ink">{dayCanChi}</strong> · {cityName}
          {tempC !== null ? ` · ${tempC}°C` : ''}
        </span>
        <span className="rounded-input border border-border/70 bg-surface/85 px-2.5 py-1 backdrop-blur-sm">
          Kéo chuột/tay xoay 360° · Cuộn để zoom
        </span>
      </div>
    </div>
  );
}
