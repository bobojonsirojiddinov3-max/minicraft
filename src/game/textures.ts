import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import { BLOCKS } from './blocks';
import { ATLAS_COLS } from './mesher';
import { mulberry32 } from './world';

const SIZE = 16;
type Paint = (x: number, y: number, r: () => number) => [number, number, number, number?];

const tint = (rgb: number[], k: number): [number, number, number] => [rgb[0] * k, rgb[1] * k, rgb[2] * k];
const grain = (rgb: number[], amount: number): Paint => (_x, _y, r) => tint(rgb, 1 - amount / 2 + r() * amount);

const dirt = grain([138, 90, 56], 0.45);
const grass = grain([95, 174, 69], 0.35);

/** Order matches the tile numbers in blocks.ts. */
const TILES: Paint[] = [
  grass,
  (x, y, r) => (y < 3 + ((x * 7) % 3) ? grass(x, y, r) : dirt(x, y, r)),
  dirt,
  (x, y, r) => tint([131, 134, 140], ((x + y * 3) % 11 === 0 ? 0.72 : 0.9) + r() * 0.2),
  (x, _y, r) => tint([122, 90, 50], (x % 4 === 0 ? 0.65 : 0.95) + r() * 0.2),
  (x, y, r) => {
    const ring = Math.floor(Math.hypot(x - 7.5, y - 7.5));
    return tint([184, 146, 90], (ring % 3 === 0 ? 0.7 : 1) + r() * 0.1);
  },
  (_x, _y, r) => (r() < 0.18 ? [0, 0, 0, 0] : tint([60, 138, 58], 0.65 + r() * 0.65)),
  grain([220, 203, 140], 0.2),
  (x, y, r) => tint([59, 120, 216], ((x + y * 2 + Math.floor(y / 4) * 5) % 9 < 2 ? 1.18 : 0.95) + r() * 0.08),
  (_x, _y, r) => tint([90, 90, 98], r() < 0.4 ? 0.4 : 0.7 + r() * 0.6),
  (x, y, r) => {
    const seam = y % 4 === 3 || (x + Math.floor(y / 4) * 6) % 16 === 0;
    return tint([181, 138, 76], (seam ? 0.65 : 0.95) + r() * 0.12);
  },
];

function paintTile(ctx: CanvasRenderingContext2D, tile: number, ox: number, oy: number) {
  const r = mulberry32(tile * 977 + 5);
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [red, green, blue, alpha = 255] = TILES[tile](x, y, r);
      img.data.set([red, green, blue, alpha], (y * SIZE + x) * 4);
    }
  }
  ctx.putImageData(img, ox, oy);
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function makeAtlas() {
  const canvas = makeCanvas(SIZE * ATLAS_COLS, SIZE * ATLAS_COLS);
  const ctx = canvas.getContext('2d')!;
  TILES.forEach((_, i) => paintTile(ctx, i, (i % ATLAS_COLS) * SIZE, Math.floor(i / ATLAS_COLS) * SIZE));
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Data URL of each block's side face, for the hotbar. */
export function blockIcon(id: number): string {
  const canvas = makeCanvas(SIZE, SIZE);
  paintTile(canvas.getContext('2d')!, BLOCKS[id].tiles[1], 0, 0);
  return canvas.toDataURL();
}
