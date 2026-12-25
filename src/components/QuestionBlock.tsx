import { StyleSheet, Text, View } from 'react-native';

import { ChoiceRow } from '@/components/ChoiceRow';
import { Field } from '@/components/Field';
import type { Question, Reply } from '@/services/tasks';
import { fonts } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

type Props = { question: Question; reply: Reply; disabled: boolean; onPick: (option: number) => void; onType: (text: string) => void };

/** One question, its choices, and room for another answer. */
export function QuestionBlock({ question, reply, disabled, onPick, onType }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{question.question}</Text>
      {question.multi && <Text style={[styles.note, { color: theme.textSecondary }]}>You can pick more than one.</Text>}
      {question.options.map((option, i) => (
        <ChoiceRow
          key={i}
          label={option.label}
          description={option.description}
          multi={question.multi}
          chosen={reply.picked.includes(i)}
          disabled={disabled}
          onPress={() => onPick(i)}
        />
      ))}
      <Field label={!question.options.length ? 'Your answer' : question.multi ? 'Add your own answer (optional)' : 'Or type a different answer'} value={reply.other} onChangeText={onType} editable={!disabled} autoCapitalize="sentences" autoCorrect />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: 8 },
  title: { fontFamily: fonts.heading, fontSize: 20, marginBottom: 12 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginBottom: 8 },
});
