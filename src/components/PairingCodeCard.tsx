import { Platform, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { code: string | null; minutes: number; expired: boolean };

export function PairingCodeCard({ code, minutes, expired }: Props) {
  const theme = useTheme();
  const text = [styles.step, { color: theme.textPrimary }];
  const half = Math.ceil((code?.length ?? 0) / 2);
  return (
    <Card>
      <Text style={text}>1. On your Mac, open Terminal in the Runvia folder and run: npm run helper</Text>
      <Text style={text}>2. Type this code into it.</Text>
      {code && (
        <View style={[styles.box, { backgroundColor: theme.background }]}>
          <Text selectable accessibilityLabel={`Code ${code.split('').join(' ')}`} style={[styles.code, { color: theme.textPrimary }]}>
            {`${code.slice(0, half)} ${code.slice(half)}`}
          </Text>
        </View>
      )}
      <Text accessibilityLiveRegion="polite" style={[styles.note, { color: theme.textSecondary }]}>
        {expired ? 'This code has expired. Get a new one.' : code ? `The code works for ${minutes} minutes.` : ''}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  step: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, marginBottom: 8 },
  box: { borderRadius: 12, paddingVertical: 20, alignItems: 'center', marginTop: 8 },
  code: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontWeight: '700', fontSize: 36, letterSpacing: 2 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 12 },
});
