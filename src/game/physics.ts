import { WATER, isSolid } from './blocks';
import type { World } from './world';

export const GRAVITY = 28;

export interface Body {
  /** feet centre */
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  half: number;
  height: number;
  onGround: boolean;
  hitWall: boolean;
}

const EPS = 0.001;

export function overlapsSolid(world: World, b: Body): boolean {
  const { pos, half, height } = b;
  for (let x = Math.floor(pos.x - half); x <= Math.floor(pos.x + half); x++)
    for (let y = Math.floor(pos.y); y <= Math.floor(pos.y + height); y++)
      for (let z = Math.floor(pos.z - half); z <= Math.floor(pos.z + half); z++)
        if (isSolid(world.get(x, y, z))) return true;
  return false;
}

export const inWater = (world: World, b: Body, at = 0.4) =>
  world.get(Math.floor(b.pos.x), Math.floor(b.pos.y + at), Math.floor(b.pos.z)) === WATER;

/** Swept AABB movement, one axis at a time, in steps smaller than a block. */
export function moveBody(world: World, b: Body, dt: number) {
  b.onGround = false;
  b.hitWall = false;
  const longest = Math.max(Math.abs(b.vel.x), Math.abs(b.vel.y), Math.abs(b.vel.z)) * dt;
  const steps = Math.max(1, Math.ceil(longest / 0.4));
  const h = dt / steps;

  for (let s = 0; s < steps; s++) {
    for (const axis of ['y', 'x', 'z'] as const) {
      const d = b.vel[axis] * h;
      if (d === 0) continue;
      b.pos[axis] += d;
      if (!overlapsSolid(world, b)) continue;

      // Snap flush against the block face we ran into.
      const below = axis === 'y' ? 0 : b.half;
      const above = axis === 'y' ? b.height : b.half;
      b.pos[axis] =
        d > 0
          ? Math.floor(b.pos[axis] + above) - above - EPS
          : Math.floor(b.pos[axis] - below) + 1 + below + EPS;

      if (axis === 'y') {
        if (d < 0) b.onGround = true;
      } else {
        b.hitWall = true;
      }
      b.vel[axis] = 0;
    }
  }
}
