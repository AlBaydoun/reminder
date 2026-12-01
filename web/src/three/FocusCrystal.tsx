import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { crystalGeometry } from './crystalGeometry';

/**
 * A crystal that grows while you focus.
 *
 * Its size is the session's progress, so the screen answers "how far along am
 * I" without a number; a new shard breaks the surface each fifth of the way,
 * which gives the long middle of a session small moments to notice. Pausing
 * stops the growth and dims it. Finishing makes it flare.
 *
 * Rendering is on demand. A focus session is twenty-five minutes of a screen
 * that may be left face-up on a desk, and a full-rate WebGL loop for that long
 * is a real cost on a phone battery — so frames are asked for at a steady low
 * rate while it is turning, and not at all when paused or hidden.
 */

interface CrystalProps {
  progress: number;
  running: boolean;
  finished: boolean;
  colour?: string;
}

/** Where the satellite shards sit, and at what progress each appears. */
const SHARDS = [
  { at: 0.2, angle: 0.4, distance: 0.34, height: 0.45, lean: 0.5 },
  { at: 0.4, angle: 2.6, distance: 0.38, height: 0.55, lean: -0.45 },
  { at: 0.6, angle: 4.4, distance: 0.32, height: 0.4, lean: 0.4 },
  { at: 0.8, angle: 1.5, distance: 0.42, height: 0.62, lean: -0.55 },
  { at: 1.0, angle: 3.5, distance: 0.36, height: 0.5, lean: 0.5 },
];

function Cluster({ progress, running, finished, colour = '#a68bff' }: CrystalProps) {
  const group = useRef<THREE.Group>(null);
  const geometry = useMemo(() => crystalGeometry(), []);
  const base = useMemo(() => new THREE.Color(colour), [colour]);
  const flare = useRef(0);
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  useEffect(() => {
    if (finished) flare.current = 1;
  }, [finished]);

  useFrame((_, delta) => {
    if (!group.current) return;
    if (running && !reducedMotion) group.current.rotation.y += delta * 0.35;
    flare.current = Math.max(0, flare.current - delta * 0.6);
  });

  const grown = 0.25 + Math.min(1, progress) * 0.75;
  const glow = (running ? 0.55 : 0.22) + flare.current * 1.4 + (finished ? 0.5 : 0);

  return (
    <group ref={group} position={[0, -0.75, 0]}>
      <mesh geometry={geometry} scale={[grown * 1.25, grown * 1.6, grown * 1.25]}>
        <meshStandardMaterial color={base} emissive={base} emissiveIntensity={glow} roughness={0.18} metalness={0.1} flatShading />
      </mesh>
      {SHARDS.map((shard, i) => {
        const visible = progress >= shard.at;
        const s = visible ? grown * shard.height : 0.001;
        return (
          <mesh
            key={i}
            geometry={geometry}
            position={[Math.cos(shard.angle) * shard.distance * grown, 0, Math.sin(shard.angle) * shard.distance * grown]}
            rotation={[Math.sin(shard.angle) * shard.lean, shard.angle, Math.cos(shard.angle) * shard.lean]}
            scale={[s, s * 1.4, s]}
          >
            <meshStandardMaterial color={base} emissive={base} emissiveIntensity={glow * 0.85} roughness={0.2} flatShading />
          </mesh>
        );
      })}
      <pointLight position={[0, 1.2, 0]} intensity={4 + glow * 10} distance={6} color={base} />
    </group>
  );
}

/** Requests frames at a modest steady rate, and only while there is motion to show. */
function Pacer({ active, fps = 24 }: { active: boolean; fps?: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    if (!active) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') invalidate();
    }, 1000 / fps);
    return () => window.clearInterval(id);
  }, [active, fps, invalidate]);
  return null;
}

export function FocusCrystal(props: CrystalProps) {
  const flaring = props.finished;
  return (
    <Canvas
      className="focus-crystal"
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.6, 3.2], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[2, 3, 2]} intensity={1.6} />
      <directionalLight position={[-3, 1, -2]} intensity={0.6} color="#7ce7ff" />
      <Cluster {...props} />
      {/* Keep turning while running; keep drawing briefly after finishing so the flare can fade. */}
      <Pacer active={props.running || flaring} />
    </Canvas>
  );
}
