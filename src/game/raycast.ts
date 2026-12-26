import { isSolid } from './blocks';
import type { World } from './world';

export interface Hit {
  block: [number, number, number];
  normal: [number, number, number];
}

/** Voxel traversal (Amanatides & Woo). dir must be normalised. */
export function raycast(
  world: World,
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  reach: number,
): Hit | null {
  const o = [origin.x, origin.y, origin.z];
  const d = [dir.x, dir.y, dir.z];
  const cell = o.map(Math.floor) as [number, number, number];
  const step = d.map(Math.sign);
  const delta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
  const next = d.map((v, i) =>
    v === 0 ? Infinity : (v > 0 ? cell[i] + 1 - o[i] : o[i] - cell[i]) * delta[i],
  );
  const normal: [number, number, number] = [0, 0, 0];

  let t = 0;
  while (t <= reach) {
    if (isSolid(world.get(...cell))) return { block: [...cell], normal: [...normal] };
    const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
    t = next[axis];
    next[axis] += delta[axis];
    cell[axis] += step[axis];
    normal.fill(0);
    normal[axis] = -step[axis];
  }
  return null;
}
