import { useEffect } from 'react';
import { Vibration } from 'react-native';

/** One buzz when something that needs an answer appears, for someone reading further down. */
export function useBuzz() {
  useEffect(() => Vibration.vibrate(), []);
}
