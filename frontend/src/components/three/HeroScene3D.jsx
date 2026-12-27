import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function SpiceRings() {
  const outerRef = useRef();
  const innerRef = useRef();
  const coreRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (outerRef.current) {
      outerRef.current.rotation.x = 0.55 + Math.sin(t * 0.4) * 0.14;
      outerRef.current.rotation.y = t * 0.28;
    }
    if (innerRef.current) {
      innerRef.current.rotation.x = -0.45 + Math.cos(t * 0.5) * 0.18;
      innerRef.current.rotation.z = -t * 0.34;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.2;
      coreRef.current.position.y = Math.sin(t * 1.1) * 0.1;
    }
  });

  return (
    <group>
      <mesh ref={outerRef}>
        <torusGeometry args={[2.15, 0.022, 16, 120]} />
        <meshStandardMaterial
          color="#FF6845"
          emissive="#FF6845"
          emissiveIntensity={0.85}
          metalness={0.7}
          roughness={0.2}
        />
      </mesh>

      <mesh ref={innerRef}>
        <torusGeometry args={[1.65, 0.018, 16, 100]} />
        <meshStandardMaterial
          color="#FFB347"
          emissive="#FFB347"
          emissiveIntensity={0.7}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>

      <mesh ref={coreRef} position={[1.4, 0.85, -0.4]}>
        <icosahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial
          color="#FFB347"
          emissive="#FF6845"
          emissiveIntensity={0.55}
          wireframe
        />
      </mesh>
    </group>
  );
}

function AmbientEmbers({ count = 48 }) {
  const pointsRef = useRef();

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 1.6 + ((i * 37) % 100) / 55;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = (((i * 53) % 100) / 100 - 0.5) * 3.0;
      arr[i * 3 + 2] = Math.sin(angle) * radius * 0.6;
    }
    return arr;
  }, [count]);

  useFrame(({ clock }) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = clock.getElapsedTime() * 0.08;
    }
  });

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [positions]);

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial color="#FFB347" size={0.045} transparent opacity={0.75} sizeAttenuation />
    </points>
  );
}

export default function HeroScene3D() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5.2], fov: 45 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.7} />
      <pointLight position={[3, 3, 4]} intensity={2.2} color="#FF6845" />
      <pointLight position={[-3, -2, 3]} intensity={1.5} color="#FFB347" />
      <SpiceRings />
      <AmbientEmbers />
    </Canvas>
  );
}
