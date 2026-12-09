import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, ListItem, ListSection, type IconName } from '@/components/ui';
import type { DocumentSummary } from '@/db/repositories';
import { borders, createThemedStyles, radius, spacing, useTheme } from '@/theme';

const TILE_SIZE = 36;
const TILE_ICON = 20;

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: borders.rule,
  },
});

const useTileStyles = createThemedStyles((c) => ({
  pending: { backgroundColor: c.highlight, borderColor: c.onHighlight },
  running: { backgroundColor: c.accent, borderColor: c.onAccent },
}));

/** Documents lus dont les rappels restent à régler, puis ceux dont les rappels tournent. */
export interface ReminderDocuments {
  pending: DocumentSummary[];
  running: DocumentSummary[];
}

export function splitReminderDocuments(documents: readonly DocumentSummary[]): ReminderDocuments {
  const pending = documents.filter(
    (document) =>
      !document.remindersStarted && document.sectionCount > 0 && document.readCount >= document.sectionCount,
  );
  const running = documents.filter((document) => document.remindersStarted);
  return { pending, running };
}

function openReminders(documentId: number) {
  router.push({ pathname: '/reminders/[id]', params: { id: String(documentId) } });
}

function Tile({ kind }: { kind: 'pending' | 'running' }) {
  const { colors } = useTheme();
  const tileStyles = useTileStyles();
  const icon: IconName = kind === 'pending' ? 'flag' : 'check';
  const color = kind === 'pending' ? colors.onHighlight : colors.onAccent;
  return (
    <View style={[styles.tile, tileStyles[kind]]}>
      <Icon name={icon} size={TILE_ICON} color={color} />
    </View>
  );
}

interface ReminderGroupProps {
  title: string;
  documents: readonly DocumentSummary[];
  kind: 'pending' | 'running';
}

function ReminderGroup({ title, documents, kind }: ReminderGroupProps) {
  if (documents.length === 0) return null;
  return (
    <View style={styles.group}>
      <AppText variant="headline" accessibilityRole="header">
        {title}
      </AppText>
      <ListSection>
        {documents.map((document) => (
          <ListItem
            key={document.id}
            leading={<Tile kind={kind} />}
            title={document.title}
            subtitle={document.topicName}
            value={kind === 'pending' ? 'À régler' : 'Modifier'}
            accessibilityHint={
              kind === 'pending'
                ? 'Choisis combien de questions reviennent et à quel rythme.'
                : 'Change le nombre de questions ou le rythme des rappels.'
            }
            onPress={() => openReminders(document.id)}
          />
        ))}
      </ListSection>
    </View>
  );
}

export interface RemindersListProps {
  documents: readonly DocumentSummary[];
}

/** La partie « rappels » de Réviser : mise en place après la lecture, puis réglages. */
export function RemindersList({ documents }: RemindersListProps) {
  const { pending, running } = splitReminderDocuments(documents);
  return (
    <>
      <ReminderGroup title="Rappels à mettre en place" documents={pending} kind="pending" />
      <ReminderGroup title="Rappels en cours" documents={running} kind="running" />
    </>
  );
}
