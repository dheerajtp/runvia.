import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { colors } from '@/theme/colors';

export default function Home() {
  const theme = colors[useColorScheme() === 'light' ? 'light' : 'dark'];
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Runvia</Text>
      <Text style={[styles.line, { color: theme.textSecondary }]}>Start coding. Walk away. Stay in control.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  title: { fontSize: 28, fontWeight: '700' },
  line: { fontSize: 16, textAlign: 'center' },
});
