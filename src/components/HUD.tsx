import { useMemo } from 'react';
import { Moon, Play, Sun } from 'lucide-react';
import { BLOCKS, HOTBAR } from '../game/blocks';
import { blockIcon } from '../game/textures';
import { useUI } from '../game/store';

export default function HUD() {
  const { locked, selected, counts, underwater, night } = useUI();
  const icons = useMemo(() => HOTBAR.map(blockIcon), []);
  const Icon = night ? Moon : Sun;

  return (
    <div className="pointer-events-none absolute inset-0 font-mono text-white">
      {underwater && <div className="absolute inset-0 bg-blue-700/40" />}

      <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 mix-blend-difference">
        <div className="absolute left-[9px] h-5 w-0.5 bg-white" />
        <div className="absolute top-[9px] h-0.5 w-5 bg-white" />
      </div>

      <Icon className="absolute right-4 top-4 drop-shadow" size={28} />

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <span className="text-sm font-bold drop-shadow-[0_1px_2px_black]">{BLOCKS[HOTBAR[selected]].name}</span>
        <div className="flex gap-1.5 rounded-2xl bg-slate-900/70 p-2">
          {HOTBAR.map((id, i) => (
            <div
              key={id}
              className={`relative flex h-12 w-12 items-center justify-center rounded-xl ${
                i === selected ? 'bg-amber-400' : 'bg-white/10'
              }`}
            >
              <img src={icons[i]} alt={BLOCKS[id].name} className={`pixelated h-8 w-8 rounded ${counts[i] ? '' : 'opacity-25'}`} />
              <span className="absolute left-1 top-0 text-[10px] drop-shadow-[0_1px_1px_black]">{i + 1}</span>
              <span className="absolute bottom-0 right-1 text-xs font-bold drop-shadow-[0_1px_1px_black]">{counts[i]}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        id="play"
        className={`absolute inset-0 flex cursor-pointer items-center justify-center bg-slate-950/60 ${
          locked ? 'invisible' : 'pointer-events-auto'
        }`}
      >
        <div className="max-w-md rounded-3xl bg-slate-900/95 p-8 text-center">
          <h1 className="text-4xl font-black tracking-widest text-amber-400">CUBEWILD</h1>
          <p className="my-4 flex items-center justify-center gap-2 text-lg font-bold">
            <Play size={20} /> Click to play
          </p>
          <p className="text-sm leading-7 text-slate-300">
            WASD move · Space jump / swim · Shift sprint
            <br />
            Left click mine · Right click place
            <br />
            1-9 or wheel select · T skip time · Esc pause
          </p>
        </div>
      </div>
    </div>
  );
}
