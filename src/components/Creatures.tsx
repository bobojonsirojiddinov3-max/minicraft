import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group } from 'three';
import { isSolid } from '../game/blocks';
import { GRAVITY, inWater, moveBody, type Body } from '../game/physics';
import { SEA } from '../game/world';
import { creatureBodies, player, world } from '../game/state';

type Box = [size: [number, number, number], pos: [number, number, number], color: string];

/** Three original animals built from boxes. They face +Z. */
const SPECIES: { body: Box[]; legColor: string; legs: [number, number]; speed: number }[] = [
  {
    // Mossback: a slow grazer carrying a little garden
    speed: 1.0,
    legColor: '#5a4a32',
    legs: [0.28, 0.28],
    body: [
      [[0.9, 0.45, 1.0], [0, 0.6, 0], '#7b6a45'],
      [[0.75, 0.2, 0.8], [0, 0.92, -0.05], '#4f8a3c'],
      [[0.18, 0.22, 0.18], [0.18, 1.12, -0.2], '#e8b23a'],
      [[0.45, 0.35, 0.35], [0, 0.62, 0.66], '#a89266'],
      [[0.08, 0.08, 0.02], [-0.12, 0.68, 0.84], '#1b1b1b'],
      [[0.08, 0.08, 0.02], [0.12, 0.68, 0.84], '#1b1b1b'],
    ],
  },
  {
    // Puffling: round, long-eared and quick
    speed: 1.9,
    legColor: '#3f5f86',
    legs: [0.2, 0.2],
    body: [
      [[0.7, 0.65, 0.7], [0, 0.72, 0], '#f3ead7'],
      [[0.42, 0.34, 0.2], [0, 0.8, 0.42], '#6f94c4'],
      [[0.12, 0.5, 0.1], [-0.2, 1.28, 0.1], '#f3ead7'],
      [[0.12, 0.5, 0.1], [0.2, 1.28, 0.1], '#f3ead7'],
      [[0.08, 0.1, 0.02], [-0.1, 0.84, 0.53], '#111111'],
      [[0.08, 0.1, 0.02], [0.1, 0.84, 0.53], '#111111'],
    ],
  },
  {
    // Snoutle: a purple forager with a trunk
    speed: 1.4,
    legColor: '#5b3d6e',
    legs: [0.22, 0.32],
    body: [
      [[0.65, 0.55, 1.05], [0, 0.65, 0], '#8c62a8'],
      [[0.5, 0.45, 0.4], [0, 0.82, 0.68], '#9d74b9'],
      [[0.18, 0.18, 0.4], [0, 0.72, 1.05], '#d9a5c0'],
      [[0.14, 0.14, 0.4], [0, 0.82, -0.68], '#d9a5c0'],
      [[0.08, 0.08, 0.02], [-0.14, 0.92, 0.89], '#111111'],
      [[0.08, 0.08, 0.02], [0.14, 0.92, 0.89], '#111111'],
    ],
  },
];

const COUNT = 18;

interface Critter {
  body: Body;
  kind: number;
  heading: number;
  timer: number;
  walking: boolean;
  step: number;
}

/** Put a creature on dry land 10-40 blocks from the player. */
function relocate(c: Critter) {
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 10 + Math.random() * 30;
    const x = Math.floor(player.pos.x + Math.cos(a) * r);
    const z = Math.floor(player.pos.z + Math.sin(a) * r);
    const h = world.heightAt(x, z);
    if (h <= SEA + 1 || isSolid(world.get(x, h + 1, z)) || isSolid(world.get(x, h + 2, z))) continue;
    c.body.pos = { x: x + 0.5, y: h + 1.01, z: z + 0.5 };
    c.body.vel = { x: 0, y: 0, z: 0 };
    return;
  }
}

function think(c: Critter, dt: number) {
  const b = c.body;
  c.timer -= dt;
  if (c.timer <= 0) {
    c.walking = Math.random() < 0.7;
    c.heading = Math.random() * Math.PI * 2;
    c.timer = 1.5 + Math.random() * 4;
  }
  const speed = c.walking ? SPECIES[c.kind].speed : 0;
  const dx = Math.sin(c.heading);
  const dz = Math.cos(c.heading);

  // Turn back from deep water and tall drops.
  if (c.walking && b.onGround) {
    const x = Math.floor(b.pos.x + dx * 0.9);
    const z = Math.floor(b.pos.z + dz * 0.9);
    const y = Math.floor(b.pos.y);
    const ground = [0, 1, 2, 3].some((d) => isSolid(world.get(x, y - d, z)));
    if (!ground) c.heading += Math.PI;
  }

  b.vel.x = dx * speed;
  b.vel.z = dz * speed;
  if (inWater(world, b)) b.vel.y = 2;
  else b.vel.y = Math.max(-30, b.vel.y - GRAVITY * dt);

  const grounded = b.onGround;
  moveBody(world, b, dt);

  // Hop up one-block ledges; turn away from anything taller.
  if (b.hitWall && c.walking && (grounded || b.onGround)) {
    const x = Math.floor(b.pos.x + dx * (b.half + 0.3));
    const z = Math.floor(b.pos.z + dz * (b.half + 0.3));
    const y = Math.floor(b.pos.y + 0.1);
    if (!isSolid(world.get(x, y + 1, z)) && !isSolid(world.get(x, y + 2, z))) b.vel.y = 8.4;
    else c.heading += Math.PI / 2 + Math.random() * Math.PI;
  }
  if (speed) c.step += dt * speed * 5;
}

export default function Creatures() {
  const groups = useRef<(Group | null)[]>([]);
  const critters = useMemo(() => {
    const list: Critter[] = Array.from({ length: COUNT }, (_, i) => ({
      body: {
        pos: { ...player.pos }, vel: { x: 0, y: 0, z: 0 },
        half: 0.38, height: 1.1, onGround: false, hitWall: false,
      },
      kind: i % SPECIES.length,
      heading: 0,
      timer: 0,
      walking: false,
      step: 0,
    }));
    list.forEach(relocate);
    creatureBodies.length = 0;
    creatureBodies.push(...list.map((c) => c.body));
    return list;
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    critters.forEach((c, i) => {
      const far = Math.hypot(c.body.pos.x - player.pos.x, c.body.pos.z - player.pos.z) > 64;
      if (far) relocate(c);
      else think(c, dt);
      const g = groups.current[i];
      if (!g) return;
      g.position.set(c.body.pos.x, c.body.pos.y, c.body.pos.z);
      g.rotation.y = c.heading;
      // The last four children are the legs.
      g.children.slice(-4).forEach((leg, n) => {
        leg.rotation.x = c.walking ? Math.sin(c.step + (n === 0 || n === 3 ? 0 : Math.PI)) * 0.6 : 0;
      });
    });
  });

  return (
    <>
      {critters.map((c, i) => {
        const s = SPECIES[c.kind];
        const [w, h] = s.legs;
        return (
          <group key={i} ref={(g) => { groups.current[i] = g; }}>
            {s.body.map(([size, pos, color], n) => (
              <mesh key={n} position={pos} castShadow receiveShadow>
                <boxGeometry args={size} />
                <meshLambertMaterial color={color} />
              </mesh>
            ))}
            {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z], n) => (
              <group key={`leg${n}`} position={[x * 0.22, h + 0.08, z * 0.28]}>
                <mesh position={[0, -(h + 0.08) / 2, 0]} castShadow>
                  <boxGeometry args={[w, h + 0.08, w]} />
                  <meshLambertMaterial color={s.legColor} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}
    </>
  );
}
