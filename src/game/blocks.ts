export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const SAND = 6;
export const WATER = 7;
export const BEDROCK = 8;
export const PLANKS = 9;

export type Sound = 'soft' | 'hard' | 'wood' | 'wet';

export interface BlockDef {
  name: string;
  /** atlas tile for [top, side, bottom] */
  tiles: [number, number, number];
  color: string;
  sound: Sound;
}

export const BLOCKS: Record<number, BlockDef> = {
  [GRASS]: { name: 'Grass', tiles: [0, 1, 2], color: '#5fae45', sound: 'soft' },
  [DIRT]: { name: 'Dirt', tiles: [2, 2, 2], color: '#8a5a38', sound: 'soft' },
  [STONE]: { name: 'Stone', tiles: [3, 3, 3], color: '#83868c', sound: 'hard' },
  [WOOD]: { name: 'Oak Wood', tiles: [5, 4, 5], color: '#8b6b3e', sound: 'wood' },
  [LEAVES]: { name: 'Leaves', tiles: [6, 6, 6], color: '#3c8a3a', sound: 'soft' },
  [SAND]: { name: 'Sand', tiles: [7, 7, 7], color: '#dccb8c', sound: 'soft' },
  [WATER]: { name: 'Water', tiles: [8, 8, 8], color: '#3b78d8', sound: 'wet' },
  [BEDROCK]: { name: 'Bedrock', tiles: [9, 9, 9], color: '#45454b', sound: 'hard' },
  [PLANKS]: { name: 'Planks', tiles: [10, 10, 10], color: '#b58a4c', sound: 'wood' },
};

export const HOTBAR = [GRASS, DIRT, STONE, WOOD, LEAVES, SAND, WATER, BEDROCK, PLANKS];

/** Blocks that stop movement and can be targeted. */
export const isSolid = (id: number) => id !== AIR && id !== WATER;
/** Blocks that fully hide the faces behind them. */
export const isOpaque = (id: number) => id !== AIR && id !== WATER && id !== LEAVES;
