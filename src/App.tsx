import { Canvas } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import Terrain from './components/Terrain';
import Player from './components/Player';
import Creatures from './components/Creatures';
import Sky from './components/Sky';
import Particles from './components/Particles';
import HUD from './components/HUD';
import { setState } from './game/store';
import { unlockAudio } from './game/audio';

export default function App() {
  return (
    <div className="relative h-full w-full">
      <Canvas flat shadows dpr={[1, 1.5]} camera={{ fov: 75, near: 0.1, far: 500 }}>
        <Sky />
        <Terrain />
        <Player />
        <Creatures />
        <Particles />
        <PointerLockControls
          selector="#play"
          onLock={() => {
            unlockAudio();
            setState({ locked: true });
          }}
          onUnlock={() => setState({ locked: false })}
        />
      </Canvas>
      <HUD />
    </div>
  );
}
