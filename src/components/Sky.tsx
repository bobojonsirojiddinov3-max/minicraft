import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Color, DirectionalLight, Fog, HemisphereLight, MathUtils, Mesh, Object3D, Points,
  PointsMaterial, Vector3,
} from 'three';
import { CHUNK, mulberry32 } from '../game/world';
import { RENDER_RADIUS, clock, player } from '../game/state';
import { getState, setState } from '../game/store';

const DAY_SECONDS = 480;
const DAY = new Color('#8fc4ff');
const NIGHT = new Color('#070b1c');
const DUSK = new Color('#f2955c');

export default function Sky() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const ambient = useRef<HemisphereLight>(null);
  const sunDisc = useRef<Mesh>(null);
  const moonDisc = useRef<Mesh>(null);
  const stars = useRef<Points>(null);
  const target = useMemo(() => new Object3D(), []);
  const dir = useMemo(() => new Vector3(), []);
  const sky = useMemo(() => new Color(), []);

  const starPositions = useMemo(() => {
    const r = mulberry32(9);
    const out = new Float32Array(600 * 3);
    const v = new Vector3();
    for (let i = 0; i < 600; i++) {
      v.set(r() - 0.5, r() * 0.5 + 0.03, r() - 0.5).normalize().multiplyScalar(300);
      out.set([v.x, v.y, v.z], i * 3);
    }
    return out;
  }, []);

  useEffect(() => {
    scene.background = sky;
    scene.fog = new Fog(sky, RENDER_RADIUS * CHUNK * 0.55, RENDER_RADIUS * CHUNK * 0.95);
  }, [scene, sky]);

  useFrame(({ camera }, delta) => {
    if (getState().locked) clock.time = (clock.time + delta / DAY_SECONDS) % 1;
    const angle = clock.time * Math.PI * 2;
    dir.set(Math.cos(angle), Math.sin(angle), 0.35).normalize();

    const day = MathUtils.smoothstep(dir.y, -0.15, 0.3);
    const dusk = Math.max(0, 1 - Math.abs(dir.y) / 0.3);
    sky.copy(NIGHT).lerp(DAY, day).lerp(DUSK, dusk * 0.55);
    (scene.fog as Fog | null)?.color.copy(sky);

    const isNight = dir.y < 0;
    if (isNight !== getState().night) setState({ night: isNight });

    if (sun.current) {
      // The same light serves as sun or moon, whichever is up.
      const s = isNight ? -1 : 1;
      const x = Math.round(player.pos.x);
      const y = Math.round(player.pos.y);
      const z = Math.round(player.pos.z);
      target.position.set(x, y, z);
      target.updateMatrixWorld();
      sun.current.position.set(x + dir.x * s * 80, y + dir.y * s * 80, z + dir.z * s * 80);
      const fade = Math.min(1, Math.abs(dir.y) * 5);
      sun.current.intensity = fade * (isNight ? 0.35 : 1.9);
      sun.current.color.set(isNight ? '#9db4ff' : dusk > 0.3 ? '#ffc38a' : '#fff4e0');
    }
    if (ambient.current) ambient.current.intensity = 0.45 + day * 1.05;

    sunDisc.current?.position.copy(camera.position).addScaledVector(dir, 250);
    sunDisc.current?.lookAt(camera.position);
    moonDisc.current?.position.copy(camera.position).addScaledVector(dir, -250);
    moonDisc.current?.lookAt(camera.position);
    if (stars.current) {
      stars.current.position.copy(camera.position);
      (stars.current.material as PointsMaterial).opacity = 1 - day;
    }
  });

  return (
    <>
      <hemisphereLight ref={ambient} args={['#dfeaff', '#6b5a48', 1]} />
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <mesh ref={sunDisc}>
        <circleGeometry args={[14, 8]} />
        <meshBasicMaterial color="#ffe9a0" fog={false} />
      </mesh>
      <mesh ref={moonDisc}>
        <circleGeometry args={[9, 6]} />
        <meshBasicMaterial color="#cfd8f5" fog={false} />
      </mesh>
      <points ref={stars} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={1.6} sizeAttenuation={false} transparent fog={false} color="#ffffff" />
      </points>
    </>
  );
}
