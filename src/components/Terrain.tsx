import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial,
} from 'three';
import { makeAtlas } from '../game/textures';
import { meshChunk, type MeshData } from '../game/mesher';
import { CHUNK, chunkKey } from '../game/world';
import { RENDER_RADIUS, player, world } from '../game/state';

function toGeometry(data: MeshData) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(data.normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(data.uvs, 2));
  g.setAttribute('color', new Float32BufferAttribute(data.colors, 3));
  g.setIndex(data.indices);
  return g;
}

/** Offsets sorted nearest first so the ground under you appears first. */
const OFFSETS: [number, number][] = [];
for (let x = -RENDER_RADIUS; x <= RENDER_RADIUS; x++)
  for (let z = -RENDER_RADIUS; z <= RENDER_RADIUS; z++) OFFSETS.push([x, z]);
OFFSETS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

export default function Terrain() {
  const group = useRef<Group>(null);
  const loaded = useRef(new Map<string, Mesh[]>());
  const materials = useMemo(() => {
    const map = makeAtlas();
    return {
      solid: new MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.5 }),
      water: new MeshLambertMaterial({
        map, vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false, side: DoubleSide,
      }),
    };
  }, []);

  const remove = (key: string) => {
    loaded.current.get(key)?.forEach((m) => {
      group.current?.remove(m);
      m.geometry.dispose();
    });
    loaded.current.delete(key);
  };

  useEffect(() => () => [...loaded.current.keys()].forEach(remove), []);

  const build = (cx: number, cz: number) => {
    const key = chunkKey(cx, cz);
    remove(key);
    const data = meshChunk(world, cx, cz);
    const meshes = (['solid', 'water'] as const).map((kind) => {
      const mesh = new Mesh(toGeometry(data[kind]), materials[kind]);
      mesh.position.set(cx * CHUNK, 0, cz * CHUNK);
      mesh.castShadow = kind === 'solid';
      mesh.receiveShadow = true;
      group.current!.add(mesh);
      return mesh;
    });
    loaded.current.set(key, meshes);
    world.dirty.delete(key);
  };

  useFrame(() => {
    if (!group.current) return;
    const pcx = Math.floor(player.pos.x / CHUNK);
    const pcz = Math.floor(player.pos.z / CHUNK);

    // Edited chunks rebuild immediately; new ones are spread over frames.
    for (const key of [...world.dirty]) {
      if (loaded.current.has(key)) {
        const [x, z] = key.split(',').map(Number);
        build(x, z);
      }
      world.dirty.delete(key);
    }

    let budget = 2;
    for (const [dx, dz] of OFFSETS) {
      if (budget === 0) break;
      if (!loaded.current.has(chunkKey(pcx + dx, pcz + dz))) {
        build(pcx + dx, pcz + dz);
        budget--;
      }
    }

    for (const key of [...loaded.current.keys()]) {
      const [x, z] = key.split(',').map(Number);
      if (Math.abs(x - pcx) > RENDER_RADIUS + 1 || Math.abs(z - pcz) > RENDER_RADIUS + 1) remove(key);
    }
    world.unloadFar(pcx, pcz, RENDER_RADIUS + 3);
  });

  return <group ref={group} />;
}
