import { useEffect } from 'react';
import { keepScreenAwake } from './screenWakeLock';

export function useWakeLock() {
  useEffect(keepScreenAwake, []);
}
