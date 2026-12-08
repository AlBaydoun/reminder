import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, Stars } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Nebula } from './Nebula';
import { atmosphereShader, planetShader, planetUniforms, ringShader, seedFrom, sunShader } from './planetShaders';
import type { TreeNode } from '../store/data';
import { colorFromString } from '../lib/text';

/**
 * The Galaxy view: every top-level category is a world, and the tasks inside
 * it orbit as moons. It is not decoration — the size of a world tracks how
 * much is inside it, its ring shows completion, and an overdue world pulses
 * red, so the shape of your workload is readable at a glance from across
 * the room.
 *
 * The worlds circle a sun, and are lit by it: each has a day side and a
 * night side, a surface painted from its category's colour (see
 * planetShaders), and an atmosphere that brightens when you point at it.
 */

/** How far the atmosphere reaches, as a multiple of the world's radius. */
const AIR = 1.22;
const AIR_INNER = Math.sqrt(1 - 1 / (AIR * AIR));
const OVERDUE = new THREE.Color('#ff4d6d');

export interface GalaxyProps {
  nodes: TreeNode[];
  focusedId: string | null;
  onSelect(id: string): void;
  onEnter(id: string): void;
  quality: 'full' | 'balanced';
  theme: 'dark' | 'light';
}

interface WorldLayout {
  node: TreeNode;
  position: THREE.Vector3;
  radius: number;
  color: THREE.Color;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  overdue: boolean;
  progress: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function layoutWorlds(nodes: TreeNode[]): WorldLayout[] {
  const now = Date.now();
  return nodes.map((node, index) => {
    // A phyllotaxis spiral spreads the worlds evenly without clustering,
    // however many there are.
    // …turned by a sixth of a circle, which keeps the first handful of worlds
    // from starting directly behind the sun or directly in front of it.
    const angle = index * GOLDEN_ANGLE - Math.PI / 6;
    // Spacing grows a little faster than the worlds do, so big categories do
    // not collide with their neighbours as the spiral tightens.
    const distance = 6.5 + Math.sqrt(index + 0.5) * 4.9;
    const height = Math.sin(index * 1.7) * 2.8;

    const total = node.totalDescendants;
    const radius = 1.1 + Math.min(1.9, Math.log2(total + 2) * 0.42);
    const progress = total > 0 ? node.doneDescendants / total : node.item.status === 'done' ? 1 : 0;
    const overdue = hasOverdue(node, now);

    return {
      node,
      position: new THREE.Vector3(Math.cos(angle) * distance, height, Math.sin(angle) * distance),
      radius,
      color: new THREE.Color(node.item.color || colorFromString(node.item.title)),
      orbitRadius: radius + 1.5,
      orbitSpeed: 0.16 + (index % 5) * 0.035,
      phase: index * 1.3,
      overdue,
      progress,
    };
  });
}

function hasOverdue(node: TreeNode, now: number): boolean {
  if (node.item.status === 'open' && node.item.dueAt && new Date(node.item.dueAt).getTime() < now) return true;
  return node.children.some((child) => hasOverdue(child, now));
}

function World({
  layout,
  selected,
  onSelect,
  onEnter,
  quality,
  theme,
}: {
  layout: WorldLayout;
  selected: boolean;
  onSelect(id: string): void;
  onEnter(id: string): void;
  quality: 'full' | 'balanced';
  theme: 'dark' | 'light';
}) {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  // One set of uniforms per world, shared by its surface and its air so
  // both answer to the same light, glow and clock.
  const uniforms = useMemo(() => {
    const made = planetUniforms({
      color: layout.color,
      seed: seedFrom(layout.node.item.id),
      // The sun sits at the centre of the scene.
      lightDir: layout.position.clone().negate().normalize(),
      octaves: quality === 'full' ? 5 : 3,
      // On the pale backdrop a black night side would read as a hole.
      // …and on the dark one a world seen from its night side should still show its face.
      ambient: theme === 'light' ? 0.34 : 0.15,
    });
    if (layout.overdue) made.uRim.value = made.uRim.value.clone().lerp(OVERDUE, 0.85);
    return { ...made, uInner: { value: AIR_INNER } };
  }, [layout, quality, theme]);

  const moons = useMemo(
    () =>
      layout.node.children.slice(0, quality === 'full' ? 10 : 5).map((child, i, all) => ({
        child,
        angle: (i / Math.max(1, all.length)) * Math.PI * 2,
        distance: layout.orbitRadius + (i % 3) * 0.42,
        speed: 0.5 + (i % 4) * 0.16,
        size: 0.14 + (child.totalDescendants > 0 ? 0.08 : 0),
        done: child.item.status === 'done',
      })),
    [layout, quality],
  );

  useFrame((state, delta) => {
    if (!group.current || !core.current) return;
    core.current.rotation.y += delta * 0.18;

    // Overdue worlds breathe; a selected one lifts toward the viewer.
    const time = state.clock.elapsedTime;
    const pulse = layout.overdue ? 1 + Math.sin(time * 3 + layout.phase) * 0.055 : 1;
    const target = (hovered || selected ? 1.14 : 1) * pulse;
    const current = group.current.scale.x;
    group.current.scale.setScalar(current + (target - current) * Math.min(1, delta * 8));
    group.current.position.y = layout.position.y + Math.sin(time * 0.5 + layout.phase) * 0.22;

    uniforms.uTime.value = time;
    const glow = (selected ? 0.9 : hovered ? 0.55 : 0) + (layout.overdue ? 0.25 + Math.sin(time * 3 + layout.phase) * 0.2 : 0);
    uniforms.uGlow.value += (glow - uniforms.uGlow.value) * Math.min(1, delta * 6);
  });

  const segments = quality === 'full' ? 64 : 36;
  const ringInner = layout.orbitRadius - 0.26;
  const ringOuter = layout.orbitRadius + 0.26;
  const ringUniforms = useMemo(
    () => ({
      uColor: { value: layout.color },
      uInner: { value: ringInner },
      uOuter: { value: ringOuter },
      uOpacity: { value: theme === 'light' ? 0.55 : 0.4 },
    }),
    [layout.color, ringInner, ringOuter, theme],
  );

  return (
    <group ref={group} position={layout.position}>
      <mesh
        ref={core}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(layout.node.item.id);
        }}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onEnter(layout.node.item.id);
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = '';
        }}
      >
        <sphereGeometry args={[layout.radius, segments, Math.round(segments * 0.75)]} />
        <shaderMaterial uniforms={uniforms} {...planetShader} />
      </mesh>

      {/* The air around it: the inside of a larger sphere, glowing toward the limb. */}
      <mesh scale={AIR} raycast={() => null}>
        <sphereGeometry args={[layout.radius, segments, Math.round(segments * 0.75)]} />
        <shaderMaterial
          uniforms={uniforms}
          {...atmosphereShader}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending}
        />
      </mesh>

      {/* A band of dust where the moons run… */}
      <mesh rotation={[Math.PI / 2.1, 0, 0]} raycast={() => null}>
        <ringGeometry args={[ringInner, ringOuter, 128]} />
        <shaderMaterial uniforms={ringUniforms} {...ringShader} side={THREE.DoubleSide} transparent depthWrite={false} />
      </mesh>
      {/* …and on it the completion ring — how much of this world is finished. */}
      <mesh rotation={[Math.PI / 2.1, 0, 0]} raycast={() => null}>
        <torusGeometry args={[layout.orbitRadius, 0.05, 8, 128, Math.PI * 2 * Math.max(0.02, layout.progress)]} />
        <meshBasicMaterial color={layout.progress >= 1 ? '#3ddc97' : '#ffffff'} transparent opacity={0.95} />
      </mesh>

      {moons.map((moon, index) => (
        <Moon
          key={moon.child.item.id}
          {...moon}
          color={layout.color}
          index={index}
          trails={quality === 'full'}
          onSelect={() => onSelect(moon.child.item.id)}
        />
      ))}

      {/* A constant size on screen: scaled with distance, the names of far
          worlds shrank to specks nobody could read. */}
      <Html
        center
        position={[0, -layout.radius * AIR, 0]}
        style={{ pointerEvents: 'none' }}
        zIndexRange={[8, 0]}
      >
        <div className={`galaxy-label ${selected ? 'is-selected' : ''}`}>
          <span className="galaxy-label__icon">{layout.node.item.icon || '🌐'}</span>
          <span className="galaxy-label__title">{layout.node.item.title}</span>
          {layout.node.totalDescendants > 0 && (
            <span className="galaxy-label__count mono">
              {layout.node.doneDescendants}/{layout.node.totalDescendants}
            </span>
          )}
        </div>
      </Html>
    </group>
  );
}

function Moon({
  angle,
  distance,
  speed,
  size,
  done,
  color,
  index,
  trails,
  onSelect,
}: {
  angle: number;
  distance: number;
  speed: number;
  size: number;
  done: boolean;
  color: THREE.Color;
  index: number;
  trails: boolean;
  onSelect(): void;
}) {
  const ref = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime * speed + angle;
    ref.current.position.set(
      Math.cos(t) * distance,
      Math.sin(t * 0.7 + index) * 0.35,
      Math.sin(t) * distance,
    );
  });

  return (
    <mesh
      ref={ref}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      <sphereGeometry args={[size, 12, 12]} />
      <meshStandardMaterial
        color={done ? '#3ddc97' : color}
        emissive={done ? '#3ddc97' : color}
        // Open work glows; finished work fades back and stops competing for attention.
        emissiveIntensity={done ? 0.25 : trails ? 0.75 : 0.6}
        roughness={0.5}
        transparent
        opacity={done ? 0.45 : 1}
      />
    </mesh>
  );
}

/** A soft round glow, drawn once, for the sun's corona. */
let coronaTexture: THREE.Texture | null = null;
function corona(): THREE.Texture {
  if (coronaTexture) return coronaTexture;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  coronaTexture = new THREE.CanvasTexture(canvas);
  return coronaTexture;
}

/** The star everything circles: a churning surface, a corona, and the light the worlds are lit by. */
function Sun({ quality, theme }: { quality: 'full' | 'balanced'; theme: 'dark' | 'light' }) {
  const halo = useRef<THREE.Sprite>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOctaves: { value: quality === 'full' ? 5 : 3 },
      // Against a dark sky the sun can blaze; against a pale one it has to
      // keep its colour or it disappears into the background.
      uGain: { value: theme === 'light' ? 0.82 : 1.5 },
    }),
    [quality, theme],
  );
  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime;
    // The corona breathes, slowly.
    if (halo.current) halo.current.scale.setScalar(13 + Math.sin(state.clock.elapsedTime * 0.7) * 0.6);
  });
  const blending = theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
  return (
    <group>
      <mesh raycast={() => null}>
        <sphereGeometry args={[2.1, 48, 36]} />
        <shaderMaterial uniforms={uniforms} {...sunShader} />
      </mesh>
      <sprite ref={halo} scale={13} raycast={() => null}>
        <spriteMaterial map={corona()} color={theme === 'light' ? '#ff9a1f' : '#ffb655'} transparent opacity={theme === 'light' ? 0.95 : 0.8} depthWrite={false} blending={blending} />
      </sprite>
      <sprite scale={34} raycast={() => null}>
        <spriteMaterial map={corona()} color={theme === 'light' ? '#ffab3d' : '#ff9a5c'} transparent opacity={theme === 'light' ? 0.5 : 0.22} depthWrite={false} blending={blending} />
      </sprite>
      <pointLight intensity={520} decay={2} color="#fff1d6" />
    </group>
  );
}

/**
 * Eases the camera toward a selected world instead of snapping to it, and
 * pulls back far enough to frame however many worlds there are.
 */
function CameraRig({
  target,
  spread,
  steering,
}: {
  target: THREE.Vector3 | null;
  spread: number;
  /** True while the rig is flying the camera somewhere; a drag takes over and clears it. */
  steering: React.MutableRefObject<boolean>;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));

  // Far enough back that the widest ring of worlds fits across the screen —
  // which on a phone held upright is a good deal further than on a desk.
  const home = useMemo(() => {
    const across = (spread + 3) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect);
    const z = Math.min(70, Math.max(20 + spread * 0.9, across * 0.9));
    // Looking down from a fair height: worlds in front of the sun and behind
    // it then sit below and above it on screen rather than on top of it. An
    // upright phone has height to spare, so it looks from higher still.
    return new THREE.Vector3(0, z * (aspect < 1 ? 0.85 : 0.6), z);
  }, [spread, aspect, camera.fov]);
  const desired = useRef(home.clone());

  // A new destination — a world picked, or back to the whole view — starts a flight.
  useEffect(() => {
    steering.current = true;
  }, [target, home, steering]);

  useFrame((_, delta) => {
    if (!steering.current) return;
    if (target) desired.current.set(target.x * 1.45, target.y + 4.5, target.z * 1.45 + 9);
    else desired.current.copy(home);
    camera.position.lerp(desired.current, Math.min(1, delta * 1.6));
    // Arrived: hand the camera back, so an orbit stays where it is put
    // instead of being drawn home again.
    if (camera.position.distanceTo(desired.current) < 0.05) steering.current = false;
  });
  return null;
}

export function GalaxyScene({ nodes, focusedId, onSelect, onEnter, quality, theme }: GalaxyProps) {
  const worlds = useMemo(() => layoutWorlds(nodes), [nodes]);
  const focusTarget = useMemo(
    () => worlds.find((w) => w.node.item.id === focusedId)?.position ?? null,
    [worlds, focusedId],
  );
  const handleMiss = useCallback(() => onSelect(''), [onSelect]);
  const steering = useRef(true);

  // How far the outermost world sits from the centre, used to frame the shot.
  const spread = useMemo(
    () => worlds.reduce((max, w) => Math.max(max, w.position.length() + w.radius), 10),
    [worlds],
  );

  return (
    <Canvas
      camera={{ position: [0, 8, 22], fov: 55 }}
      dpr={quality === 'full' ? [1, 2] : [1, 1.4]}
      gl={{ antialias: quality === 'full', powerPreference: 'high-performance' }}
      onPointerMissed={handleMiss}
    >
      <color attach="background" args={[theme === 'light' ? '#e4e8f7' : '#05060f']} />
      <Nebula theme={theme} intensity={theme === 'light' ? 1.25 : 1} />
      <Stars radius={90} depth={50} count={quality === 'full' ? 3500 : 1200} factor={4} fade speed={0.6} />

      {/* The worlds shade themselves from the sun; these light the moons. */}
      <ambientLight intensity={theme === 'light' ? 1.0 : 0.3} />
      <Sun quality={quality} theme={theme} />

      {worlds.map((layout) => (
        <World
          key={layout.node.item.id}
          layout={layout}
          selected={layout.node.item.id === focusedId}
          onSelect={onSelect}
          onEnter={onEnter}
          quality={quality}
          theme={theme}
        />
      ))}

      <CameraRig target={focusTarget} spread={spread} steering={steering} />
      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={8}
        // Inside the shell of stars, whatever the screen's shape.
        maxDistance={84}
        maxPolarAngle={Math.PI * 0.85}
        onStart={() => {
          steering.current = false;
        }}
      />

      {quality === 'full' && (
        <EffectComposer>
          {/* On the pale backdrop a strong bloom turns the whole scene to haze. */}
          <Bloom
            intensity={theme === 'light' ? 0.3 : 0.85}
            luminanceThreshold={theme === 'light' ? 0.75 : 0.28}
            luminanceSmoothing={0.9}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.2} darkness={theme === 'light' ? 0.3 : 0.8} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
