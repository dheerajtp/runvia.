import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { MainButton } from '@/components/MainButton';
import { QuestionBlock } from '@/components/QuestionBlock';
import { useBuzz } from '@/hooks/useBuzz';
import { useQuestion } from '@/hooks/useQuestion';
import type { QuestionRequest } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/** What Claude is asking. `offline`: the Mac cannot collect an answer. */
export function QuestionCard({ request, offline }: { request: QuestionRequest; offline: boolean }) {
  useBuzz();
  const theme = useTheme();
  const { replies, pick, type, send, busy, error, sending, ready } = useQuestion(request);
  const off = busy || sending || offline;
  return (
    <View style={styles.space}>
      <Card>
        {request.questions.map((question, i) => (
          <QuestionBlock key={i} question={question} reply={replies[i]} disabled={off} onPick={(option) => pick(i, option)} onType={(text) => type(i, text)} />
        ))}
        <MainButton title="Send answer" busy={off || !ready} onPress={send} />
        {sending && <Text accessibilityLiveRegion="polite" style={[styles.note, { color: theme.textSecondary }]}>Sending your answer to your Mac…</Text>}
        <ErrorMessage message={error} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  space: { marginTop: 16 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 12 },
});
