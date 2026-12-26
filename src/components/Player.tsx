import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BoxGeometry, EdgesGeometry, LineSegments, Vector3 } from 'three';
import { AIR, BLOCKS, HOTBAR, WATER, isSolid } from '../game/blocks';
import { GRAVITY, inWater, moveBody, type Body } from '../game/physics';
import { raycast, type Hit } from '../game/raycast';
import { SEA } from '../game/world';
import { bursts, clock, creatureBodies, player, world } from '../game/state';
import { addCount, getState, setState } from '../game/store';
import { playSound } from '../game/audio';

const EYE = 1.62;

function intersectsBlock(b: Body, x: number, y: number, z: number) {
  return (
    b.pos.x + b.half > x && b.pos.x - b.half < x + 1 &&
    b.pos.y + b.height > y && b.pos.y < y + 1 &&
    b.pos.z + b.half > z && b.pos.z - b.half < z + 1
  );
}

function breakBlock([x, y, z]: Hit['block']) {
  const id = world.get(x, y, z);
  if (y === 0 || id === AIR) return; // the bottom bedrock layer cannot be mined
  // Water next to the hole flows in (single step, no full fluid simulation).
  const wet =
    y <= SEA &&
    [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(
      ([dx, dy, dz]) => world.get(x + dx, y + dy, z + dz) === WATER,
    );
  world.set(x, y, z, wet ? WATER : AIR);
  bursts.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, color: BLOCKS[id].color });
  playSound(BLOCKS[id].sound);
  addCount(HOTBAR.indexOf(id), 1);
}

function placeBlock(hit: Hit) {
  const [x, y, z] = hit.block.map((v, i) => v + hit.normal[i]) as Hit['block'];
  const { selected, counts } = getState();
  const id = HOTBAR[selected];
  if (counts[selected] <= 0 || isSolid(world.get(x, y, z))) return;
  if (isSolid(id) && [player, ...creatureBodies].some((b) => intersectsBlock(b, x, y, z))) return;
  if (!world.set(x, y, z, id)) return;
  playSound(BLOCKS[id].sound, true);
  addCount(selected, -1);
}

export default function Player() {
  const camera = useThree((s) => s.camera);
  const keys = useRef(new Set<string>());
  const mouse = useRef({ left: false, right: false, cooldown: 0 });
  const outline = useRef<LineSegments>(null);
  const forward = useRef(new Vector3());
  const look = useRef(new Vector3());
  const edges = useMemo(() => new EdgesGeometry(new BoxGeometry(1.004, 1.004, 1.004)), []);

  useEffect(() => {
    camera.position.set(player.pos.x, player.pos.y + EYE, player.pos.z);

    const release = () => {
      keys.current.clear();
      mouse.current.left = mouse.current.right = false;
    };
    const keydown = (e: KeyboardEvent) => {
      if (!getState().locked) return;
      e.preventDefault();
      keys.current.add(e.code);
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) setState({ selected: Number(digit[1]) - 1 });
      if (e.code === 'KeyT') clock.time = (clock.time + 0.125) % 1;
    };
    const keyup = (e: KeyboardEvent) => keys.current.delete(e.code);
    const mousedown = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;
      if (e.button === 0) mouse.current.left = true;
      if (e.button === 2) mouse.current.right = true;
      mouse.current.cooldown = 0;
    };
    const mouseup = (e: MouseEvent) => {
      if (e.button === 0) mouse.current.left = false;
      if (e.button === 2) mouse.current.right = false;
    };
    const wheel = (e: WheelEvent) => {
      if (!getState().locked || e.deltaY === 0) return;
      const n = HOTBAR.length;
      setState({ selected: (getState().selected + Math.sign(e.deltaY) + n) % n });
    };
    const menu = (e: Event) => e.preventDefault();
    const lockchange = () => !document.pointerLockElement && release();

    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('mousedown', mousedown);
    window.addEventListener('mouseup', mouseup);
    window.addEventListener('wheel', wheel);
    window.addEventListener('contextmenu', menu);
    window.addEventListener('blur', release);
    document.addEventListener('pointerlockchange', lockchange);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('mousedown', mousedown);
      window.removeEventListener('mouseup', mouseup);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('contextmenu', menu);
      window.removeEventListener('blur', release);
      document.removeEventListener('pointerlockchange', lockchange);
    };
  }, [camera]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { locked, underwater } = getState();
    camera.getWorldDirection(look.current);

    if (locked) {
      const k = keys.current;
      const f = forward.current.set(look.current.x, 0, look.current.z).normalize();
      const ahead = Number(k.has('KeyW')) - Number(k.has('KeyS'));
      const side = Number(k.has('KeyD')) - Number(k.has('KeyA'));
      const swimming = inWater(world, player);
      const sprint = k.has('ShiftLeft') || k.has('ShiftRight');
      const speed = (sprint ? 7.2 : 4.6) * (swimming ? 0.6 : 1);
      const len = Math.hypot(ahead, side) || 1;

      player.vel.x = ((f.x * ahead - f.z * side) / len) * speed;
      player.vel.z = ((f.z * ahead + f.x * side) / len) * speed;

      if (swimming) {
        player.vel.y = Math.max(-3, player.vel.y - 9 * dt);
        if (k.has('Space')) player.vel.y = 3.6;
      } else {
        player.vel.y = Math.max(-40, player.vel.y - GRAVITY * dt);
        if (k.has('Space') && player.onGround) player.vel.y = 8.6;
      }
      moveBody(world, player, dt);
    }

    camera.position.set(player.pos.x, player.pos.y + EYE, player.pos.z);
    const wetEyes = inWater(world, player, EYE);
    if (wetEyes !== underwater) setState({ underwater: wetEyes });

    const hit = raycast(world, camera.position, look.current, 6);
    if (outline.current) {
      outline.current.visible = !!hit && locked;
      if (hit) outline.current.position.set(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5);
    }

    const m = mouse.current;
    m.cooldown -= dt;
    if (locked && hit && m.cooldown <= 0 && (m.left || m.right)) {
      if (m.left) breakBlock(hit.block);
      else placeBlock(hit);
      m.cooldown = 0.25;
    }
  });

  return (
    <lineSegments ref={outline} geometry={edges} visible={false}>
      <lineBasicMaterial color="#111111" />
    </lineSegments>
  );
}
