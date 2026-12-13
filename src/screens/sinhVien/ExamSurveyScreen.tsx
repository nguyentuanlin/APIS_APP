/**
 * Khảo sát sau ca thi — cổng SV web /congsinhvien/khaosatthi
 * (IUNEW-SinhVien: khaosatthi/_components/khaosatthi-client.tsx, src/lib/khaosat-thi.ts).
 *
 * Danh sách phiếu khảo sát của các ca thi đã kết thúc (SV được cán bộ giám sát chọn) → trả lời từng câu
 * (Có/Không, thang 1–5, tự luận) → "Gửi phiếu" (gửi xong không sửa lại được).
 * Số phiếu chưa trả lời cho trang chủ: demPhieuChuaTraLoi() trong examSurveyService.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import {
  getPendingSurveys,
  submitSurvey,
  type SurveyForm,
  type SurveyQuestion,
} from '../../services/sinhVien/examSurveyService';

const BLUE = '#1E40AF';
type Answer = { value: number | null; text: string };
const EMPTY: Answer = { value: null, text: '' };

function isAnswered(q: SurveyQuestion, a: Answer | undefined): boolean {
  if (!a) return false;
  return q.type === 3 ? a.text.trim().length > 0 : a.value != null;
}

function QuestionCard({
  q,
  index,
  answer,
  onChange,
  showMissing,
  disabled,
}: {
  q: SurveyQuestion;
  index: number;
  answer: Answer;
  onChange: (a: Answer) => void;
  showMissing: boolean;
  disabled: boolean;
}) {
  const missing = showMissing && q.required && !isAnswered(q, answer);
  return (
    <View style={[styles.card, missing && styles.cardMissing]}>
      <Text style={styles.questionText}>
        {index + 1}. {q.text}
        {q.required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {q.type === 1 ? (
        <View style={styles.choiceRow}>
          {[
            { v: 1, label: 'Có' },
            { v: 0, label: 'Không' },
          ].map((o) => {
            const on = answer.value === o.v;
            return (
              <TouchableOpacity
                key={o.v}
                style={[styles.choiceBtn, { flex: 1 }, on && styles.choiceBtnOn]}
                onPress={() => onChange({ ...answer, value: on ? null : o.v })}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{o.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : q.type === 2 ? (
        <>
          <View style={styles.choiceRow}>
            {[1, 2, 3, 4, 5].map((v) => {
              const on = answer.value === v;
              return (
                <TouchableOpacity
                  key={v}
                  style={[styles.choiceBtn, styles.scaleBtn, on && styles.choiceBtnOn]}
                  onPress={() => onChange({ ...answer, value: on ? null : v })}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`Mức ${v}`}
                >
                  <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{v}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.hint}>1 = Rất không hài lòng · 5 = Rất hài lòng</Text>
        </>
      ) : (
        <TextInput
          style={styles.textArea}
          value={answer.text}
          onChangeText={(t) => onChange({ ...answer, text: t })}
          placeholder="Nhập ý kiến của bạn…"
          placeholderTextColor="#9CA3AF"
          multiline
          maxLength={2000}
          editable={!disabled}
        />
      )}
      {missing ? <Text style={styles.missingText}>Câu này bắt buộc trả lời.</Text> : null}
    </View>
  );
}

const ExamSurveyScreen = () => {
  const navigation = useNavigation();
  const [forms, setForms] = useState<SurveyForm[]>([]);
  const [activeId, setActiveId] = useState('');
  const [answers, setAnswers] = useState<Record<string, Record<string, Answer>>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [doneCount, setDoneCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const r = await getPendingSurveys();
      if (!r.ok) {
        setError(r.message);
        setForms([]);
        return;
      }
      setError('');
      setForms(r.forms);
      setActiveId((cur) => (r.forms.some((f) => f.id === cur) ? cur : r.forms[0]?.id ?? ''));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Không lấy được phiếu khảo sát');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const form = forms.find((f) => f.id === activeId) ?? null;
  const formAnswers = (form && answers[form.id]) || {};
  const requiredLeft = useMemo(
    () => (form ? form.questions.filter((q) => q.required && !isAnswered(q, formAnswers[q.id])).length : 0),
    [form, formAnswers],
  );
  const answeredCount = form ? form.questions.filter((q) => isAnswered(q, formAnswers[q.id])).length : 0;

  const setAnswer = (qid: string, a: Answer) => {
    if (!form) return;
    setAnswers((cur) => ({ ...cur, [form.id]: { ...(cur[form.id] ?? {}), [qid]: a } }));
  };

  const doSubmit = async (f: SurveyForm) => {
    setSubmitting(true);
    try {
      const fa = answers[f.id] ?? {};
      const r = await submitSurvey(
        f.id,
        f.questions.map((q) => ({ questionId: q.id, value: fa[q.id]?.value ?? null, text: fa[q.id]?.text ?? '' })),
      );
      if (!r.success) {
        Alert.alert('Thông báo', r.message || 'Không gửi được phiếu');
        return;
      }
      Alert.alert('Thành công', r.message || 'Đã gửi phiếu khảo sát. Cảm ơn bạn!');
      setShowMissing(false);
      setDoneCount((n) => n + 1);
      setAnswers((cur) => {
        const next = { ...cur };
        delete next[f.id];
        return next;
      });
      const rest = forms.filter((x) => x.id !== f.id);
      setForms(rest);
      setActiveId(rest[0]?.id ?? '');
    } catch (e) {
      Alert.alert('Lỗi', e instanceof Error && e.message ? e.message : 'Không gửi được phiếu');
    } finally {
      setSubmitting(false);
    }
  };

  const submit = () => {
    if (!form) return;
    if (form.questions.length === 0) {
      Alert.alert('Thông báo', 'Phiếu chưa có câu hỏi. Vui lòng liên hệ phòng khảo thí.');
      return;
    }
    if (requiredLeft > 0) {
      setShowMissing(true);
      Alert.alert('Thông báo', `Bạn còn ${requiredLeft} câu bắt buộc chưa trả lời.`);
      return;
    }
    Alert.alert('Xác nhận', 'Gửi phiếu khảo sát? Gửi xong không sửa lại được.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Gửi phiếu', onPress: () => void doSubmit(form) },
    ]);
  };

  const formMeta = (f: SurveyForm) =>
    [f.examDate, f.shift, f.time, f.room ? `Phòng ${f.room}` : ''].filter(Boolean).join(' · ');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', BLUE]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Khảo sát sau ca thi</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải phiếu khảo sát…</Text>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
          >
            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {!error && forms.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialIcons name={doneCount > 0 ? 'task-alt' : 'assignment'} size={56} color={doneCount > 0 ? '#16A34A' : '#9CA3AF'} />
                <Text style={styles.emptyTitle}>
                  {doneCount > 0 ? 'Bạn đã hoàn thành tất cả phiếu khảo sát' : 'Không có phiếu khảo sát nào cần trả lời'}
                </Text>
                <Text style={styles.emptyText}>
                  {doneCount > 0
                    ? 'Cảm ơn bạn đã dành thời gian đánh giá buổi thi.'
                    : 'Phiếu chỉ hiện sau khi ca thi bạn được chọn khảo sát kết thúc.'}
                </Text>
              </View>
            ) : null}

            {forms.length > 1 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Phiếu cần trả lời ({forms.length})</Text>
                {forms.map((f) => {
                  const on = f.id === activeId;
                  return (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.formItem, on && styles.formItemOn]}
                      onPress={() => {
                        setActiveId(f.id);
                        setShowMissing(false);
                      }}
                      disabled={submitting}
                    >
                      <MaterialIcons name={on ? 'radio-button-checked' : 'radio-button-unchecked'} size={20} color={on ? '#3B82F6' : '#9CA3AF'} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.formName}>
                          {f.subjectName || 'Ca thi'}
                          {f.subjectCode ? ` (${f.subjectCode})` : ''}
                        </Text>
                        <Text style={styles.hint}>{formMeta(f)}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {form ? (
              <>
                <View style={styles.formHead}>
                  <Text style={styles.formHeadTitle}>
                    {form.subjectName || 'Ca thi'}
                    {form.subjectCode ? ` (${form.subjectCode})` : ''}
                  </Text>
                  <View style={styles.metaRow}>
                    <MaterialIcons name="event" size={14} color="#6B7280" />
                    <Text style={styles.hint}>{formMeta(form) || '—'}</Text>
                  </View>
                  {form.questions.length > 0 ? (
                    <>
                      <View style={styles.progressTrack}>
                        <View
                          style={[styles.progressFill, { width: `${Math.round((answeredCount / form.questions.length) * 100)}%` }]}
                        />
                      </View>
                      <Text style={styles.hint}>
                        Đã trả lời {answeredCount}/{form.questions.length} câu
                      </Text>
                    </>
                  ) : null}
                </View>

                {form.questions.length === 0 ? (
                  <Text style={styles.emptyInline}>Phiếu chưa có câu hỏi. Vui lòng liên hệ phòng khảo thí.</Text>
                ) : (
                  form.questions.map((q, i) => (
                    <QuestionCard
                      key={q.id}
                      q={q}
                      index={i}
                      answer={formAnswers[q.id] ?? EMPTY}
                      onChange={(a) => setAnswer(q.id, a)}
                      showMissing={showMissing}
                      disabled={submitting}
                    />
                  ))
                )}
              </>
            ) : null}
          </ScrollView>
          {form && form.questions.length > 0 ? (
            <View style={styles.footer}>
              <Text style={[styles.hint, { marginBottom: 8, color: requiredLeft > 0 ? '#B45309' : '#16A34A' }]}>
                {requiredLeft > 0 ? `Còn ${requiredLeft} câu bắt buộc chưa trả lời` : 'Đã đủ các câu bắt buộc'} · Gửi xong không sửa lại được.
              </Text>
              <TouchableOpacity style={[styles.primaryBtn, submitting && styles.disabled]} onPress={submit} disabled={submitting}>
                {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <MaterialIcons name="send" size={18} color="#FFFFFF" />}
                <Text style={styles.primaryBtnText}>Gửi phiếu</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  listContent: { padding: 12, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardMissing: { borderColor: '#F87171', backgroundColor: '#FEF2F2' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: BLUE, marginBottom: 8 },
  formItem: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 8 },
  formItemOn: { backgroundColor: '#EFF6FF' },
  formName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  formHead: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: '#3B82F6' },
  formHeadTitle: { fontSize: 16, fontWeight: '700', color: BLUE },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  progressTrack: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, marginTop: 10, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: '#3B82F6' },
  questionText: { fontSize: 14, color: '#111827', fontWeight: '600', lineHeight: 20, marginBottom: 10 },
  required: { color: '#DC2626' },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 10,
    minHeight: 44,
    backgroundColor: '#FFFFFF',
  },
  scaleBtn: { flex: 1 },
  choiceBtnOn: { borderColor: '#3B82F6', backgroundColor: '#3B82F6' },
  choiceText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  choiceTextOn: { color: '#FFFFFF' },
  textArea: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 10,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#111827',
  },
  missingText: { color: '#DC2626', fontSize: 12, marginTop: 6 },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    minHeight: 44,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.5 },
  footer: { padding: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { marginTop: 12, color: '#111827', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  emptyText: { marginTop: 6, color: '#6B7280', fontSize: 13, textAlign: 'center' },
  emptyInline: { paddingVertical: 12, color: '#9CA3AF', fontStyle: 'italic', fontSize: 13, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    padding: 12,
    marginBottom: 12,
    borderRadius: 6,
  },
  errorText: { color: '#991B1B', marginLeft: 8, flex: 1, fontSize: 13 },
});

export default ExamSurveyScreen;
