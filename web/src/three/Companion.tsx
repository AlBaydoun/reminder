import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { TierKey } from '../lib/progress';

/**
 * The companion: something that grows as you do.
 *
 * Each tier mostly adds to the last rather than replacing it, so the climb is
 * visible — a spark gains embers, the embers become a comet's tail, the comet
 * becomes a star, and so on until the whole thing dissolves into a nebula and
 * then resolves into a spiral galaxy. It is the same
 * object getting richer, which is what makes reaching the next tier feel like
 * growth and not a costume change.
 */

const TIERS: TierKey[] = ['spark', 'ember', 'comet', 'star', 'nova', 'pulsar', 'nebula', 'galaxy'];

const PALETTE: Record<TierKey, [string, string]> = {
  spark: ['#ffd36b', '#ff8a3d'],
  ember: ['#ffa14d', '#e2451e'],
  comet: ['#9ff0ff', '#3a8bff'],
  star: ['#fff1a0', '#ffb020'],
  nova: ['#ffb3f7', '#a64dff'],
  pulsar: ['#a8dcff', '#4b5bff'],
  nebula: ['#e3b8ff', '#5b3fd6'],
  galaxy: ['#dcd2ff', '#7ce7ff'],
};

/** How far back the camera sits for each tier, so each fills the frame. */
const DISTANCE = [2.3, 3.1, 4.3, 4.3, 4.5, 4.7, 5.1, 6.2];

/** A soft round glow, drawn once and shared. */
let haloTexture: THREE.Texture | null = null;
function halo(): THREE.Texture {
  if (haloTexture) return haloTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  haloTexture = new THREE.CanvasTexture(canvas);
  return haloTexture;
}

/** Deterministic noise, so the same tier always looks the same. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pointsGeometry(count: number, place: (i: number, r: () => number) => [number, number, number]) {
  const random = rng(count * 7 + 13);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = place(i, random);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

function Being({ tier, animate }: { tier: TierKey; animate: boolean }) {
  const level = TIERS.indexOf(tier);
  const [light, deep] = PALETTE[tier];
  const root = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const embers = useRef<THREE.Group>(null);
  const beams = useRef<THREE.Group>(null);
  const cloud = useRef<THREE.Points>(null);
  const rays = useRef<THREE.Group>(null);

  const coreGeometry = useMemo(
    () => (level >= 3 ? new THREE.IcosahedronGeometry(0.42, 0) : new THREE.OctahedronGeometry(0.38, 0)),
    [level],
  );

  const tail = useMemo(
    () =>
      pointsGeometry(260, (i, r) => {
        const t = i / 260;
        const spread = t * 0.35;
        return [-0.4 - t * 1.6, (r() - 0.5) * spread, (r() - 0.5) * spread];
      }),
    [],
  );

  const nebula = useMemo(
    () =>
      pointsGeometry(1600, (_, r) => {
        // A soft, lumpy cloud: gaussian-ish radius, flattened a little.
        const u = r() * Math.PI * 2;
        const v = Math.acos(2 * r() - 1);
        const radius = 0.7 + Math.pow(r(), 0.7) * 1.1;
        return [Math.sin(v) * Math.cos(u) * radius, Math.cos(v) * radius * 0.55, Math.sin(v) * Math.sin(u) * radius];
      }),
    [],
  );

  const spiral = useMemo(
    () =>
      pointsGeometry(3200, (i, r) => {
        const arm = i % 2;
        const t = r();
        const angle = t * Math.PI * 3.2 + arm * Math.PI;
        const radius = 0.3 + t * 1.9;
        const scatter = 0.08 + t * 0.22;
        return [
          Math.cos(angle) * radius + (r() - 0.5) * scatter,
          (r() - 0.5) * 0.12 * (1 - t),
          Math.sin(angle) * radius + (r() - 0.5) * scatter,
        ];
      }),
    [],
  );

  useFrame((state, delta) => {
    if (!animate) return;
    const t = state.clock.elapsedTime;
    if (root.current) {
      root.current.rotation.y += delta * 0.25;
      // A slow bob, so it reads as alive rather than mounted.
      root.current.position.y = Math.sin(t * 1.1) * 0.06;
    }
    if (core.current) {
      core.current.rotation.x += delta * 0.4;
      const pulse = 1 + Math.sin(t * 2.2) * 0.04;
      core.current.scale.setScalar(pulse);
    }
    if (embers.current) embers.current.rotation.y -= delta * 0.9;
    if (beams.current) beams.current.rotation.z += delta * 1.6;
    if (cloud.current) cloud.current.rotation.y += delta * 0.12;
    if (rays.current) {
      const s = 1 + Math.sin(t * 1.6) * 0.12;
      rays.current.scale.setScalar(s);
    }
  });

  const coreColour = useMemo(() => new THREE.Color(light), [light]);
  const deepColour = useMemo(() => new THREE.Color(deep), [deep]);

  return (
    <group ref={root}>
      {/* Tilted so its facets catch the light at different angles — head-on,
          a crystal shape reads as a flat diamond. */}
      <mesh ref={core} geometry={coreGeometry} rotation={[0.55, 0.4, 0.25]}>
        <meshStandardMaterial
          color={coreColour}
          emissive={deepColour}
          emissiveIntensity={0.45}
          roughness={0.15}
          metalness={0.15}
          flatShading
        />
      </mesh>
      <sprite scale={[1.7 + level * 0.12, 1.7 + level * 0.12, 1]}>
        <spriteMaterial map={halo()} color={light} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight intensity={10 + level * 3} distance={6} color={light} />

      {/* Ember and up: sparks in orbit. */}
      {level >= 1 && (
        <group ref={embers}>
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            const r = 0.75 + (i % 3) * 0.12;
            return (
              <mesh key={i} position={[Math.cos(a) * r, Math.sin(a * 3) * 0.18, Math.sin(a) * r]}>
                <sphereGeometry args={[0.035 + (i % 2) * 0.015, 8, 8]} />
                <meshBasicMaterial color={i % 2 ? light : deep} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Comet and up: a tail streaming behind. */}
      {level >= 2 && level < 6 && (
        <points geometry={tail}>
          <pointsMaterial size={0.05} color={light} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
      )}

      {/* Star and up: a halo ring. */}
      {level >= 3 && (
        <mesh rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[0.95, 0.018, 8, 96]} />
          <meshBasicMaterial color={light} toneMapped={false} transparent opacity={0.8} />
        </mesh>
      )}

      {/* Nova and up: rays bursting outward. */}
      {level >= 4 && (
        <group ref={rays}>
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const len = i % 2 ? 0.55 : 0.85;
            return (
              <mesh key={i} position={[Math.cos(a) * (0.55 + len / 2), 0, Math.sin(a) * (0.55 + len / 2)]} rotation={[0, -a, Math.PI / 2]}>
                <cylinderGeometry args={[0.008, 0.02, len, 4]} />
                <meshBasicMaterial color={i % 2 ? deep : light} toneMapped={false} transparent opacity={0.85} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Pulsar: twin beams sweeping round. They go once it becomes a nebula —
          seen through a cloud of stars they read as a stray triangle. */}
      {level === 5 && (
        <group ref={beams}>
          {[1, -1].map((dir) => (
            <mesh key={dir} position={[0, dir * 0.85, 0]} rotation={[dir > 0 ? 0 : Math.PI, 0, 0]}>
              <coneGeometry args={[0.26, 1.2, 24, 1, true]} />
              <meshBasicMaterial color={light} transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
            </mesh>
          ))}
        </group>
      )}

      {/* Nebula: a cloud. Galaxy: the cloud resolves into arms. */}
      {level === 6 && (
        <points ref={cloud} geometry={nebula}>
          <pointsMaterial size={0.035} color={light} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
      )}
      {level >= 7 && (
        <points ref={cloud} geometry={spiral} rotation={[0.45, 0, 0]}>
          <pointsMaterial size={0.03} color={light} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
      )}
    </group>
  );
}

/** Moves the camera when the tier changes; Canvas only reads its camera prop once. */
function Rig({ level }: { level: number }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const d = DISTANCE[level] ?? 4;
    camera.position.set(0, d * 0.26, d);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, invalidate, level]);
  return null;
}

function Pacer({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    if (!active) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') invalidate();
    }, 1000 / 30);
    return () => window.clearInterval(id);
  }, [active, invalidate]);
  return null;
}

export function Companion({ tier, size = 160 }: { tier: TierKey; size?: number }) {
  const animate = useMemo(
    () => !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    [],
  );
  const level = TIERS.indexOf(tier);
  return (
    <div className="companion" style={{ width: size, height: size }}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.6, DISTANCE[level] ?? 4], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[2, 3, 3]} intensity={1.8} />
        <directionalLight position={[-3, -1, 2]} intensity={0.6} color="#7ce7ff" />
        <Rig level={level} />
        <Being tier={tier} animate={animate} />
        <Pacer active={animate} />
      </Canvas>
    </div>
  );
}
