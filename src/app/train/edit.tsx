import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { TrainForm } from '../../components/TrainForm';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme';

/**
 * 编辑动车记录（params: id）。新建入口在底部「添加」页动车模式，
 * 行程页动车 + 也指向那里；此页只负责编辑已有记录，表单与添加页共用。
 */
export default function TrainEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { trainTrips } = useApp();
  const existing = params.id ? trainTrips.find((t) => t.id === params.id) : undefined;

  return (
    <ScrollView
      style={styles.safe}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TrainForm
        existing={existing}
        onSaved={() => router.back()}
        onDeleted={() => router.back()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
  },
});
