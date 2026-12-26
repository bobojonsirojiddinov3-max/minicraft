import { World } from './world';
import type { Body } from './physics';

/** Mutable per-frame state, kept outside React so it never causes re-renders. */
export const world = new World(20260);

export const player: Body = {
  pos: world.findSpawn(),
  vel: { x: 0, y: 0, z: 0 },
  half: 0.3,
  height: 1.8,
  onGround: false,
  hitWall: false,
};

export const creatureBodies: Body[] = [];

export const clock = { time: 0.08 }; // 0 = sunrise, 0.25 = noon, 0.5 = sunset

export const bursts: { x: number; y: number; z: number; color: string }[] = [];

export const RENDER_RADIUS = 5;
