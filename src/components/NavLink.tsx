import { Link, type LinkProps } from 'expo-router';
import { StyleSheet } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function NavLink({ style, ...link }: LinkProps) {
  const theme = useTheme();
  return <Link {...link} style={[styles.link, { color: theme.primary, outlineColor: theme.primary }, style]} />;
}

const styles = StyleSheet.create({
  // 24 line + 10 above and below = 44 touch height.
  link: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24, paddingVertical: 10 },
});
