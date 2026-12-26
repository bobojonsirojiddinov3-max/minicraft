import { useSyncExternalStore } from 'react';
import { HOTBAR } from './blocks';

export interface UIState {
  locked: boolean;
  selected: number;
  counts: number[];
  underwater: boolean;
  night: boolean;
}

let state: UIState = {
  locked: false,
  selected: 0,
  counts: HOTBAR.map(() => 32),
  underwater: false,
  night: false,
};
const listeners = new Set<() => void>();

export const getState = () => state;

export function setState(patch: Partial<UIState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function addCount(slot: number, n: number) {
  const counts = [...state.counts];
  counts[slot] = Math.max(0, Math.min(999, counts[slot] + n));
  setState({ counts });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useUI = () => useSyncExternalStore(subscribe, getState);
