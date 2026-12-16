import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Lightweight Three.js spatial 3D dairy-gold glass geometry backdrop.
 */
export default function ThreeSpatialDroplet({ className = '' }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 240;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 5.2;

    const ambient = new THREE.AmbientLight(0xfff5e4, 0.95);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0xf2b830, 18, 25);
    keyLight.position.set(3.2, 3.2, 4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xb31922, 16, 25);
    rimLight.position.set(-3.5, -2.5, 3);
    scene.add(rimLight);

    // Sculpted iridescent spatial icosahedron (milk pearl) + orbital golden ring
    const pearlGeo = new THREE.IcosahedronGeometry(1.08, 3);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfaf3e6,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.92,
    });
    const pearl = new THREE.Mesh(pearlGeo, pearlMat);
    scene.add(pearl);

    const ringGeo = new THREE.TorusGeometry(1.62, 0.045, 16, 72);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf2b830,
      metalness: 0.85,
      roughness: 0.22,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = 1.1;
    ring.rotation.y = 0.4;
    scene.add(ring);

    // Subtle floating golden dust particles
    const count = 48;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pts[i * 3] = (Math.random() - 0.5) * 6.5;
      pts[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
      pts[i * 3 + 2] = (Math.random() - 0.5) * 3.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xf2b830, size: 0.055, transparent: true, opacity: 0.7 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    let animId = 0;
    let t = 0;
    const animate = () => {
      t += 0.012;
      pearl.rotation.y = t * 0.45;
      pearl.rotation.x = Math.sin(t * 0.5) * 0.18;
      pearl.position.y = Math.sin(t * 1.1) * 0.12;
      ring.rotation.z = t * 0.35;
      ring.rotation.x = 1.1 + Math.sin(t * 0.7) * 0.12;
      particles.rotation.y = t * 0.08;
      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };
    animId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 240;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      pearlGeo.dispose();
      pearlMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={`pointer-events-none ${className}`} />;
}
