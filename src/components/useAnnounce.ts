import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export function useAnnounce(message: string | null) {
  // Tells VoiceOver: iOS ignores live regions and does not read a new alert by itself.
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
