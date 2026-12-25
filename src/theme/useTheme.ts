import { useColorScheme } from 'react-native';

import { colors } from '@/theme/colors';

export function useTheme() {
  return colors[useColorScheme() === 'light' ? 'light' : 'dark'];
}
