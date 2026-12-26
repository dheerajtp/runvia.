import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { MainButton } from '@/components/MainButton';
import { useAnnounce } from '@/components/useAnnounce';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = {
  result: 'waiting' | 'yes' | 'no' | 'no_answer' | 'unknown';
  wanted: string;
  minutes: number;
  onAgain: () => void;
};

const reasons = {
  no: 'The change was refused on your Mac, or the folder could not be used.',
  unknown: 'The request was cleared before your Mac answered. Check the folder here once the helper is running.',
};

/** What came of a request for another main folder. */
export function MainFolderCard({ result, wanted, minutes, onAgain }: Props) {
  const theme = useTheme();
  const [status, tone, title] =
    result === 'waiting' ? (['Waiting', 'warning', 'Type yes on your computer'] as const)
    : result === 'yes' ? (['Changed', 'success', `Now using ${wanted}`] as const)
    : result === 'unknown' ? (['Not known', 'warning', 'We cannot tell if it changed'] as const)
    : (['Not changed', 'error', 'Your folder stayed the same'] as const);
  useAnnounce(`${status}. ${title}`);
  const note = [styles.note, { color: theme.textSecondary }];
  return (
    <Card>
      <View accessibilityLiveRegion="polite">
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: theme[tone] }]} />
          <Text style={[styles.label, { color: theme.textPrimary }]}>{status}</Text>
        </View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
        {result === 'waiting' && (
          <>
            <Text style={note}>
              Go to your Mac and type <Text style={styles.bold}>yes</Text> in the Runvia helper window to use <Text style={styles.bold}>{wanted}</Text>.
            </Text>
            <Text style={[note, styles.more]}>
              You can leave this page. We will keep waiting for {minutes} {minutes === 1 ? 'minute' : 'minutes'}.
            </Text>
          </>
        )}
        {result === 'no_answer' && (
          <Text style={note}>
            Nobody typed <Text style={styles.bold}>yes</Text> on your Mac in time.
          </Text>
        )}
        {(result === 'no' || result === 'unknown') && <Text style={note}>{reasons[result]}</Text>}
      </View>
      {result !== 'waiting' && (
        <View style={styles.button}>
          <MainButton title={result === 'yes' ? 'Choose another' : 'Try again'} busy={false} onPress={onAgain} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 16 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontFamily: fonts.body, fontSize: 16 },
  title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 29, textAlign: 'center', marginBottom: 8 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  more: { marginTop: 12 },
  bold: { fontFamily: fonts.strong },
  button: { marginTop: 24 },
});
