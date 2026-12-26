import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D } from 'three';
import { bursts } from '../game/state';

const MAX = 240;

export default function Particles() {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const color = useMemo(() => new Color(), []);
  const next = useRef(0);
  const parts = useMemo(
    () => Array.from({ length: MAX }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })),
    [],
  );
  const ready = useRef(false);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(delta, 0.05);
    if (!ready.current) {
      // Give every instance a colour up front so the shader is built with colour support.
      for (let i = 0; i < MAX; i++) m.setColorAt(i, color);
      ready.current = true;
    }

    for (const b of bursts.splice(0)) {
      for (let n = 0; n < 24; n++) {
        const i = next.current++ % MAX;
        Object.assign(parts[i], {
          life: 0.4 + Math.random() * 0.4,
          x: b.x + Math.random() - 0.5,
          y: b.y + Math.random() - 0.5,
          z: b.z + Math.random() - 0.5,
          vx: (Math.random() - 0.5) * 4,
          vy: Math.random() * 4,
          vz: (Math.random() - 0.5) * 4,
        });
        m.setColorAt(i, color.set(b.color));
      }
      m.instanceColor!.needsUpdate = true;
    }

    parts.forEach((p, i) => {
      p.life -= dt;
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.life > 0 ? 0.11 : 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}
