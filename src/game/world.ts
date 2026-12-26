import { createNoise2D } from 'simplex-noise';
import { AIR, BEDROCK, DIRT, GRASS, LEAVES, SAND, STONE, WATER, WOOD } from './blocks';

export const CHUNK = 16;
export const HEIGHT = 64;
export const SEA = 22;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const index = (x: number, y: number, z: number) => x + CHUNK * (z + CHUNK * y);
export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;

export class World {
  private chunks = new Map<string, Uint8Array>();
  /** Player edits survive chunk unloading. */
  private edits = new Map<string, Map<number, number>>();
  /** Chunks whose mesh is out of date. */
  dirty = new Set<string>();
  private continent;
  private hills;
  private detail;
  private seed: number;

  constructor(seed = 1337) {
    this.seed = seed;
    this.continent = createNoise2D(mulberry32(seed));
    this.hills = createNoise2D(mulberry32(seed + 1));
    this.detail = createNoise2D(mulberry32(seed + 2));
  }

  heightAt(x: number, z: number): number {
    const c = this.continent(x / 220, z / 220);
    const h = this.hills(x / 70, z / 70);
    const d = this.detail(x / 24, z / 24);
    const rough = Math.max(0, c + 0.3);
    const y = SEA + 3 + c * 9 + h * (3 + rough * 9) + d * 1.6;
    return Math.max(4, Math.min(HEIGHT - 12, Math.floor(y)));
  }

  private random(x: number, z: number) {
    return mulberry32((Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ this.seed) >>> 0)();
  }

  private generate(cx: number, cz: number): Uint8Array {
    const data = new Uint8Array(CHUNK * CHUNK * HEIGHT);
    const ox = cx * CHUNK;
    const oz = cz * CHUNK;

    for (let x = 0; x < CHUNK; x++) {
      for (let z = 0; z < CHUNK; z++) {
        const h = this.heightAt(ox + x, oz + z);
        const beach = h <= SEA + 1;
        for (let y = 0; y <= Math.max(h, SEA); y++) {
          let id = AIR;
          if (y === 0) id = BEDROCK;
          else if (y < h - 3) id = STONE;
          else if (y < h) id = beach ? SAND : DIRT;
          else if (y === h) id = beach ? SAND : GRASS;
          else id = WATER;
          data[index(x, y, z)] = id;
        }
      }
    }

    // Trees: also scan 2 blocks outside so canopies cross chunk borders.
    const put = (x: number, y: number, z: number, id: number) => {
      if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK || y >= HEIGHT) return;
      const i = index(x, y, z);
      if (id === WOOD || data[i] === AIR) data[i] = id;
    };
    for (let x = -2; x < CHUNK + 2; x++) {
      for (let z = -2; z < CHUNK + 2; z++) {
        const wx = ox + x;
        const wz = oz + z;
        if (this.random(wx, wz) > 0.012) continue;
        const h = this.heightAt(wx, wz);
        if (h <= SEA + 1) continue;
        const trunk = 4 + Math.floor(this.random(wz, wx) * 3);
        const top = h + trunk;
        for (let dy = -2; dy <= 1; dy++) {
          const r = dy < 0 ? 2 : 1;
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r && Math.abs(dz) === r && (r === 2 || dy === 1)) continue;
              put(x + dx, top + dy, z + dz, LEAVES);
            }
          }
        }
        for (let y = h + 1; y <= top; y++) put(x, y, z, WOOD);
      }
    }

    this.edits.get(chunkKey(cx, cz))?.forEach((id, i) => (data[i] = id));
    return data;
  }

  chunk(cx: number, cz: number): Uint8Array {
    const key = chunkKey(cx, cz);
    let data = this.chunks.get(key);
    if (!data) {
      data = this.generate(cx, cz);
      this.chunks.set(key, data);
    }
    return data;
  }

  unloadFar(cx: number, cz: number, radius: number) {
    for (const key of this.chunks.keys()) {
      const [x, z] = key.split(',').map(Number);
      if (Math.abs(x - cx) > radius || Math.abs(z - cz) > radius) this.chunks.delete(key);
    }
  }

  get(x: number, y: number, z: number): number {
    if (y < 0) return BEDROCK;
    if (y >= HEIGHT) return AIR;
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    return this.chunk(cx, cz)[index(x - cx * CHUNK, y, z - cz * CHUNK)];
  }

  set(x: number, y: number, z: number, id: number): boolean {
    if (y <= 0 || y >= HEIGHT) return false;
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const i = index(x - cx * CHUNK, y, z - cz * CHUNK);
    this.chunk(cx, cz)[i] = id;
    const key = chunkKey(cx, cz);
    if (!this.edits.has(key)) this.edits.set(key, new Map());
    this.edits.get(key)!.set(i, id);
    // Neighbours too, because face culling and shading read across borders.
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        this.dirty.add(chunkKey(Math.floor((x + dx) / CHUNK), Math.floor((z + dz) / CHUNK)));
      }
    }
    return true;
  }

  findSpawn() {
    for (let r = 0; r < 400; r += 4) {
      for (let a = 0; a < 16; a++) {
        const x = Math.round(Math.cos((a / 16) * Math.PI * 2) * r);
        const z = Math.round(Math.sin((a / 16) * Math.PI * 2) * r);
        const h = this.heightAt(x, z);
        if (h > SEA + 1 && this.get(x, h + 1, z) === AIR && this.get(x, h + 2, z) === AIR) {
          return { x: x + 0.5, y: h + 1.01, z: z + 0.5 };
        }
      }
    }
    return { x: 0.5, y: HEIGHT - 2, z: 0.5 };
  }
}
