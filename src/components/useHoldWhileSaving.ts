import { usePreventRemove } from 'expo-router';

/** Keeps the reset screen open while a request from its code step is running. */
export function useHoldWhileSaving(form: { step: 'email' | 'code'; busy: boolean }) {
  // A sign-in already sent cannot be taken back, so Back waits for it. `?.` because test stand-ins for the router leave it out.
  usePreventRemove?.(form.step === 'code' && form.busy);
}
