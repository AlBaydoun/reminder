import { Instance, Instances, OrbitControls, Stars } from '@react-three/drei';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { gardenRadius, type Planted } from '../lib/garden';
import { crystalColour, crystalGeometry } from './crystalGeometry';
import { Nebula } from './Nebula';

/**
 * Every focus session, as a crystal on a floating island.
 *
 * All the crystals are instances of one geometry, so three hundred sessions are
 * one draw call rather than three hundred. The scene renders only when
 * something changes — a drag, a tap — because a garden is something you look
 * at, and nothing in it moves on its own.
 */
export interface GardenSceneProps {
  planted: Planted[];
  selectedId: string | null;
  onSelect(id: string | null): void;
  quality: 'full' | 'balanced';
  theme: 'dark' | 'light';
}

/**
 * Backs the camera off until the whole island fits the frame, across as well
 * as up and down. A fixed distance looks right on a wide screen and leaves a
 * portrait phone looking at three crystals and no island.
 */
function Framing({ island }: { island: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const aspect = width / Math.max(1, height);
    const vertical = THREE.MathUtils.degToRad(camera.fov) / 2;
    const horizontal = Math.atan(Math.tan(vertical) * aspect);
    // Seen from above at an angle the island is an ellipse: its full width
    // across, roughly half its depth up and down.
    const across = island / Math.tan(horizontal);
    const upDown = (island * 0.75) / Math.tan(vertical);
    const distance = Math.max(10, across, upDown) * 1.12;
    const direction = new THREE.Vector3(0, 0.55, 1).normalize();
    camera.position.copy(direction.multiplyScalar(distance));
    camera.lookAt(0, 0.4, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, width, height, island, invalidate]);
  return null;
}

export function GardenScene({ planted, selectedId, onSelect, quality, theme }: GardenSceneProps) {
  const radius = useMemo(() => gardenRadius(planted), [planted]);
  const geometry = useMemo(() => crystalGeometry(), []);
  const island = radius + 1.4;
  const light = theme === 'light';

  const finished = planted.filter((p) => p.finished);
  const unfinished = planted.filter((p) => !p.finished);

  const select = (id: string) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect(id === selectedId ? null : id);
  };

  return (
    <Canvas
      frameloop="demand"
      dpr={quality === 'full' ? [1, 2] : [1, 1.4]}
      camera={{ position: [0, Math.max(6, radius * 0.9), Math.max(9, radius * 1.6)], fov: 45 }}
      gl={{ antialias: quality === 'full', powerPreference: 'high-performance' }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={[light ? '#e4e8f7' : '#05060f']} />
      <Nebula theme={theme} intensity={light ? 1.2 : 0.9} />
      <Stars radius={70} depth={40} count={quality === 'full' ? 2500 : 900} factor={3.5} fade speed={0} />

      <ambientLight intensity={light ? 1 : 0.32} />
      <directionalLight position={[6, 10, 4]} intensity={light ? 1.4 : 1.1} />
      <pointLight position={[0, 4, 0]} intensity={40} distance={radius * 3 + 10} color="#a68bff" />
      <pointLight position={[radius, 1.5, radius]} intensity={20} distance={radius * 2 + 8} color="#7ce7ff" />

      {/* The island: a slab of dark glass with a lit rim. */}
      <group position={[0, -0.06, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[island, island * 0.92, 0.45, 64, 1]} />
          <meshStandardMaterial color={light ? '#cfd6f2' : '#12142b'} roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.23, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[island - 0.12, island, 96]} />
          <meshBasicMaterial color="#7ce7ff" transparent opacity={light ? 0.5 : 0.65} />
        </mesh>
        <mesh position={[0, -0.6, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[island * 0.92, island * 0.9, 48, 1, true]} />
          <meshStandardMaterial color={light ? '#b9c2e8' : '#0b0c1c'} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Finished sessions: tall, lit crystals. */}
      {finished.length > 0 && (
        <Instances geometry={geometry} limit={finished.length} range={finished.length}>
          <meshStandardMaterial roughness={0.22} metalness={0.1} flatShading toneMapped={false} />
          {finished.map((p) => {
            const colour = crystalColour(p.hue, true, p.freshness);
            const selected = p.id === selectedId;
            const s = p.height * (selected ? 1.12 : 1);
            return (
              <Instance
                key={p.id}
                position={[p.x, 0.18, p.z]}
                rotation={[p.lean, p.turn, p.lean * 0.5]}
                scale={[s * 0.9, s, s * 0.9]}
                color={selected ? '#ffffff' : colour}
                onClick={select(p.id)}
              />
            );
          })}
        </Instances>
      )}

      {/* Sessions left early: small and grey, but still here. */}
      {unfinished.length > 0 && (
        <Instances geometry={geometry} limit={unfinished.length} range={unfinished.length}>
          <meshStandardMaterial roughness={0.8} flatShading />
          {unfinished.map((p) => (
            <Instance
              key={p.id}
              position={[p.x, 0.18, p.z]}
              rotation={[p.lean * 2.5, p.turn, p.lean]}
              scale={[p.height * 0.9, p.height, p.height * 0.9]}
              color={p.id === selectedId ? '#ffffff' : crystalColour(p.hue, false, p.freshness)}
              onClick={select(p.id)}
            />
          ))}
        </Instances>
      )}

      <Framing island={island} />
      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={3}
        maxDistance={Math.max(30, island * 5)}
        maxPolarAngle={Math.PI * 0.46}
        target={[0, 0.4, 0]}
      />

      {quality === 'full' && (
        <EffectComposer>
          <Bloom intensity={0.7} luminanceThreshold={0.32} luminanceSmoothing={0.9} mipmapBlur />
          <Vignette eskil={false} offset={0.22} darkness={light ? 0.25 : 0.7} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
