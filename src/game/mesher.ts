import { AIR, BLOCKS, LEAVES, WATER, isOpaque } from './blocks';
import { CHUNK, HEIGHT, type World } from './world';

export const ATLAS_COLS = 4;

export interface MeshData {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

type V = [number, number, number];
/** [x, y, z, u, v] per corner; triangles (0,1,2)(2,1,3) face outwards. */
const FACES: { n: V; c: number[][] }[] = [
  { n: [-1, 0, 0], c: [[0,1,0,0,1],[0,0,0,0,0],[0,1,1,1,1],[0,0,1,1,0]] },
  { n: [1, 0, 0], c: [[1,1,1,0,1],[1,0,1,0,0],[1,1,0,1,1],[1,0,0,1,0]] },
  { n: [0, -1, 0], c: [[1,0,1,1,0],[0,0,1,0,0],[1,0,0,1,1],[0,0,0,0,1]] },
  { n: [0, 1, 0], c: [[0,1,1,1,1],[1,1,1,0,1],[0,1,0,1,0],[1,1,0,0,0]] },
  { n: [0, 0, -1], c: [[1,0,0,0,0],[0,0,0,1,0],[1,1,0,0,1],[0,1,0,1,1]] },
  { n: [0, 0, 1], c: [[0,0,1,0,0],[1,0,1,1,0],[0,1,1,0,1],[1,1,1,1,1]] },
];
const SHADE = [0.5, 0.68, 0.84, 1];

const empty = (): MeshData => ({ positions: [], normals: [], uvs: [], colors: [], indices: [] });

/** One merged mesh per chunk containing only the faces that can be seen. */
export function meshChunk(world: World, cx: number, cz: number) {
  const solid = empty();
  const water = empty();
  const data = world.chunk(cx, cz);
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;

  for (let y = 0; y < HEIGHT; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = data[x + CHUNK * (z + CHUNK * y)];
        if (id === AIR) continue;
        const wx = ox + x;
        const wz = oz + z;

        for (let f = 0; f < 6; f++) {
          const { n, c } = FACES[f];
          if (y === 0 && n[1] === -1) continue;
          const other = world.get(wx + n[0], y + n[1], wz + n[2]);
          if (id === WATER ? other !== AIR : isOpaque(other) || (id === LEAVES && other === LEAVES)) continue;

          const out = id === WATER ? water : solid;
          const tile = BLOCKS[id].tiles[n[1] === 1 ? 0 : n[1] === -1 ? 2 : 1];
          const col = tile % ATLAS_COLS;
          const row = Math.floor(tile / ATLAS_COLS);
          const start = out.positions.length / 3;
          const ao = [3, 3, 3, 3];

          c.forEach((corner, i) => {
            if (id !== WATER) {
              // Ambient occlusion from the three blocks touching this corner.
              const [a, b] = [0, 1, 2].filter((axis) => n[axis] === 0);
              const p: V = [wx + n[0], y + n[1], wz + n[2]];
              const s1: V = [...p];
              const s2: V = [...p];
              s1[a] += corner[a] * 2 - 1;
              s2[b] += corner[b] * 2 - 1;
              const d: V = [...s1];
              d[b] += corner[b] * 2 - 1;
              const o1 = isOpaque(world.get(...s1)) ? 1 : 0;
              const o2 = isOpaque(world.get(...s2)) ? 1 : 0;
              ao[i] = o1 && o2 ? 0 : 3 - o1 - o2 - (isOpaque(world.get(...d)) ? 1 : 0);
            }
            const lower = id === WATER && corner[1] === 1 && world.get(wx, y + 1, wz) !== WATER ? 0.12 : 0;
            out.positions.push(x + corner[0], y + corner[1] - lower, z + corner[2]);
            out.normals.push(...n);
            const inset = 0.002;
            const u = corner[3] ? 1 - inset : inset;
            const v = corner[4] ? 1 - inset : inset;
            out.uvs.push((col + u) / ATLAS_COLS, 1 - (row + 1 - v) / ATLAS_COLS);
            const s = SHADE[ao[i]];
            out.colors.push(s, s, s);
          });

          const order = ao[0] + ao[3] > ao[1] + ao[2] ? [0, 1, 3, 0, 3, 2] : [0, 1, 2, 2, 1, 3];
          for (const k of order) out.indices.push(start + k);
        }
      }
    }
  }
  return { solid, water };
}
