import * as THREE from 'three';

/**
 * A quartz crystal: a six-sided prism, narrowing slightly towards a pointed
 * tip, unit height, standing on the origin.
 *
 * Built once and shared — every crystal in the garden is an instance of this
 * one buffer, scaled — and left non-indexed so each face gets its own normal.
 * Flat facets catching the light are what make it read as a crystal rather
 * than a smooth blob; on the galaxy's planets that same look read as a
 * rendering fault, which is why it lives only here.
 */
let shared: THREE.BufferGeometry | null = null;

export function crystalGeometry(): THREE.BufferGeometry {
  if (shared) return shared;

  const sides = 6;
  const baseR = 0.22;
  const shoulderR = 0.19;
  const shoulderY = 0.72;
  const tipY = 1;

  const ring = (r: number, y: number, twist = 0) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2 + twist;
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });

  const bottom = ring(baseR * 0.82, 0);
  const base = ring(baseR, 0.08);
  const shoulder = ring(shoulderR, shoulderY, 0.04);
  const tip = new THREE.Vector3(0, tipY, 0);
  const root = new THREE.Vector3(0, -0.02, 0);

  const positions: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    // A short bevel at the foot, so it sits in the ground rather than on it.
    tri(bottom[i], base[j], base[i]);
    tri(bottom[i], bottom[j], base[j]);
    // The long prism faces.
    tri(base[i], shoulder[j], shoulder[i]);
    tri(base[i], base[j], shoulder[j]);
    // The pyramidal tip.
    tri(shoulder[i], shoulder[j], tip);
    // The underside.
    tri(bottom[j], bottom[i], root);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  shared = geometry;
  return geometry;
}

/** A colour for a session, from its hue, lifted for the glow. */
export function crystalColour(hue: number, finished: boolean, freshness = 1): THREE.Color {
  if (!finished) return new THREE.Color().setHSL(0.66, 0.06, 0.32 + freshness * 0.08);
  return new THREE.Color().setHSL((hue % 360) / 360, 0.72, 0.5 + freshness * 0.12);
}
