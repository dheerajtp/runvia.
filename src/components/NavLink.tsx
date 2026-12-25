import { Link, type LinkProps } from 'expo-router';
import { StyleSheet } from 'react-native';

import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function NavLink({ style, busy, ...link }: LinkProps & { busy?: boolean }) {
  const theme = useTheme();
  return (
    <Link
      {...link}
      aria-disabled={busy}
      disabled={busy}
      // The web link is a real anchor, which `disabled` alone does not stop.
      onPress={busy ? (event) => event.preventDefault() : undefined}
      style={[styles.link, { color: theme.primary, outlineColor: theme.primary }, busy && styles.busy, style]}
    />
  );
}

const styles = StyleSheet.create({
  // 24 line + 10 above and below = 44 touch height.
  busy: { opacity: 0.45 },
  link: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24, paddingVertical: 10 },
});
