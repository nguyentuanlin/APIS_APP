// Hồ sơ – Quá trình cá nhân (một nhóm: công tác, đào tạo, chức vụ, lương…) — port các trang
// quatrinh*/quanhegiadinh/khenthuongkyluat/danhhieuhocham/nghithaisan của cổng cán bộ.
// Màn dùng chung, nội dung lấy từ src/config/lecturerProfileConfig.ts.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
  ScrollView,
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';
import {
  findProcessGroup,
  PROCESS_GROUPS,
  type ProcessEntity,
  type ProcessField,
  type ListFilter,
} from '../../config/lecturerProfileConfig';
import {
  deleteProcess,
  fetchDanhMucForEntity,
  fetchProcessList,
  fetchFilterOptions,
  formValuesFromRow,
  pick,
  saveProcess,
  validateForm,
  type DanhMucOption,
  type ProcessRow,
} from '../../services/giangVien/lecturerProfileService';

type RouteParams = { group?: string; chucNangId?: string };

/** Gõ số → tự chèn dấu "/" thành dd/mm/yyyy. */
function maskDate(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function todayDmy(): string {
  const n = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(n.getDate())}/${p(n.getMonth() + 1)}/${n.getFullYear()}`;
}

// ───────────────────────── Ô chọn danh mục ─────────────────────────
function OptionSheet(props: {
  visible: boolean;
  title: string;
  options: DanhMucOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  accent: string;
}) {
  const { visible, title, options, selectedId, onSelect, onClose, accent } = props;
  const insets = useSafeAreaInsets();
  const [kw, setKw] = useState('');
  useEffect(() => {
    if (visible) setKw('');
  }, [visible]);
  const list = useMemo(() => {
    const k = kw.trim().toLowerCase();
    return k ? options.filter((o) => o.ten.toLowerCase().includes(k)) : options;
  }, [options, kw]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <MaterialIcons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          {options.length > 8 && (
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={18} color="#94A3B8" />
              <TextInput
                value={kw}
                onChangeText={setKw}
                placeholder="Tìm nhanh…"
                placeholderTextColor="#94A3B8"
                style={styles.searchInput}
              />
            </View>
          )}
          <FlatList
            data={[{ id: '', ten: '— Không chọn —' }, ...list]}
            keyExtractor={(o) => o.id || '__none'}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 420 }}
            renderItem={({ item }) => {
              const on = item.id === selectedId;
              return (
                <TouchableOpacity
                  style={[styles.optionRow, on && { backgroundColor: `${accent}14` }]}
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                >
                  <Text style={[styles.optionText, !item.id && styles.optionMuted, on && { color: accent, fontWeight: '700' }]}>
                    {item.ten}
                  </Text>
                  {on && <MaterialIcons name="check" size={20} color={accent} />}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={<Text style={styles.emptySmall}>Không có lựa chọn phù hợp</Text>}
          />
        </View>
      </View>
    </Modal>
  );
}

// ───────────────────────── Biểu mẫu thêm / sửa ─────────────────────────
function ProcessForm(props: {
  visible: boolean;
  entity: ProcessEntity;
  row: ProcessRow | null;
  accent: string;
  chucNangId: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const { visible, entity, row, accent, chucNangId, onClose, onSaved } = props;
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [danhMuc, setDanhMuc] = useState<Record<string, DanhMucOption[]>>({});
  const [loadingDm, setLoadingDm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<ProcessField | null>(null);

  useEffect(() => {
    if (!visible) return;
    setValues(formValuesFromRow(entity, row));
    setErrors({});
    setLoadingDm(true);
    fetchDanhMucForEntity(entity)
      .then(setDanhMuc)
      .finally(() => setLoadingDm(false));
  }, [visible, entity, row]);

  const set = (k: string, v: string) => {
    setValues((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: '' }));
  };

  const optionName = (fld: ProcessField): string => {
    const id = values[fld.key];
    if (!id) return '';
    const hit = (danhMuc[fld.danhMuc || ''] || []).find((o) => o.id === id);
    return hit?.ten || (row ? pick(row, fld.rowKeys.map((k) => k.replace(/_ID$/, '_TEN'))) : '') || 'Đã chọn';
  };

  const submit = async () => {
    const errs = validateForm(entity, values);
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const r = await saveProcess(entity, row?.ID ? String(row.ID) : null, values, chucNangId);
      if (r.success) onSaved(r.message);
      else Alert.alert('Không lưu được', r.message);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không lưu được dữ liệu.');
    } finally {
      setSaving(false);
    }
  };

  // Ghép các ô "half" liền nhau thành từng hàng 2 cột
  const rows: ProcessField[][] = [];
  for (const fld of entity.fields) {
    const last = rows[rows.length - 1];
    if (fld.half && last && last.length === 1 && last[0].half) last.push(fld);
    else rows.push([fld]);
  }

  const renderField = (fld: ProcessField) => {
    const err = errors[fld.key];
    const val = values[fld.key] || '';
    return (
      <View key={fld.key} style={[styles.field, fld.half && { flex: 1 }]}>
        <Text style={styles.label}>
          {fld.label}
          {fld.required ? <Text style={{ color: '#DC2626' }}> *</Text> : null}
        </Text>
        {fld.type === 'select' ? (
          <TouchableOpacity
            style={[styles.input, styles.selectInput, !!err && styles.inputError]}
            onPress={() => setPicker(fld)}
            disabled={loadingDm}
          >
            <Text style={[styles.inputText, !val && styles.placeholder]} numberOfLines={1}>
              {loadingDm && !val ? 'Đang tải…' : optionName(fld) || 'Chọn'}
            </Text>
            <MaterialIcons name="expand-more" size={20} color="#94A3B8" />
          </TouchableOpacity>
        ) : fld.type === 'date' ? (
          <View style={[styles.input, styles.selectInput, !!err && styles.inputError]}>
            <TextInput
              value={val}
              onChangeText={(t) => set(fld.key, maskDate(t))}
              placeholder="dd/mm/yyyy"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              maxLength={10}
              style={[styles.inputText, { flex: 1, padding: 0 }]}
            />
            <TouchableOpacity onPress={() => set(fld.key, todayDmy())} hitSlop={8}>
              <MaterialIcons name="today" size={18} color={accent} />
            </TouchableOpacity>
          </View>
        ) : (
          <TextInput
            value={val}
            onChangeText={(t) => set(fld.key, fld.type === 'year' ? t.replace(/\D/g, '').slice(0, 4) : t)}
            placeholder={fld.placeholder || (fld.type === 'year' ? 'yyyy' : '')}
            placeholderTextColor="#94A3B8"
            multiline={fld.type === 'multiline'}
            keyboardType={fld.type === 'number' ? 'decimal-pad' : fld.type === 'year' ? 'number-pad' : 'default'}
            style={[styles.input, styles.inputText, fld.type === 'multiline' && styles.textArea, !!err && styles.inputError]}
          />
        )}
        {!!err && <Text style={styles.errorText}>{err}</Text>}
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.formContainer, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
          <View style={styles.formHeader}>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Text style={styles.formCancel}>Huỷ</Text>
            </TouchableOpacity>
            <Text style={styles.formTitle} numberOfLines={1}>
              {row ? 'Sửa' : 'Thêm'} {entity.title.toLowerCase()}
            </Text>
            <TouchableOpacity onPress={submit} disabled={saving} hitSlop={10}>
              {saving ? <ActivityIndicator color={accent} /> : <Text style={[styles.formSave, { color: accent }]}>Lưu</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
            {rows.map((r, i) => (
              <View key={i} style={r.length > 1 ? styles.fieldRow : undefined}>
                {r.map(renderField)}
              </View>
            ))}
            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: accent }, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : (
                <>
                  <MaterialIcons name="check" size={20} color="#fff" />
                  <Text style={styles.saveBtnText}>{row ? 'Cập nhật' : 'Thêm mới'}</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      <OptionSheet
        visible={!!picker}
        title={picker?.label || ''}
        options={picker ? danhMuc[picker.danhMuc || ''] || [] : []}
        selectedId={picker ? values[picker.key] || '' : ''}
        onSelect={(id) => picker && set(picker.key, id)}
        onClose={() => setPicker(null)}
        accent={accent}
      />
    </Modal>
  );
}

// ───────────────────────── Chi tiết (chế độ chỉ xem) ─────────────────────────
function DetailSheet({ row, entity, accent, onClose }: { row: ProcessRow | null; entity: ProcessEntity; accent: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  if (!row) return null;
  const title = pick(row, entity.titleKeys) || 'Chi tiết';
  const items = [
    ...entity.lines.map((l) => ({ label: l.label, value: pick(row, l.keys) })),
    ...entity.fields.map((fld) => ({ label: fld.label, value: pick(row, fld.rowKeys) })),
  ].filter((x, i, arr) => x.value && x.value !== title && arr.findIndex((y) => y.label === x.label) === i);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12, maxHeight: '85%' }]}>
          <View style={styles.sheetHandle} />
          <View style={[styles.sheetHeader, { paddingHorizontal: 2 }]}>
            <Text style={[styles.sheetTitle, { flex: 1 }]} numberOfLines={3}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <MaterialIcons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          <View style={{ height: 3, width: 40, borderRadius: 2, backgroundColor: accent, marginHorizontal: 18, marginBottom: 4 }} />
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 8 }}>
            {items.length ? (
              items.map((x) => (
                <View key={x.label} style={styles.dRow}>
                  <Text style={styles.dLabel}>{x.label}</Text>
                  <Text style={styles.dValue} selectable>{x.value}</Text>
                </View>
              ))
            ) : (
              <Text style={[styles.muted, { paddingVertical: 16 }]}>Không có thông tin chi tiết.</Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ───────────────────────── Màn chính ─────────────────────────
const LecturerProcessScreen = () => {
  useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const params = (route.params || {}) as RouteParams;
  const group = findProcessGroup(params.group) || PROCESS_GROUPS[0];
  const chucNangId = params.chucNangId || '';

  const [tab, setTab] = useState(0);
  const entity = group.entities[Math.min(tab, group.entities.length - 1)];
  const [data, setData] = useState<Record<string, ProcessRow[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<ProcessRow | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bộ lọc đầu danh sách: giá trị + lựa chọn theo từng mục (entity.key)
  const [fvals, setFvals] = useState<Record<string, Record<string, string>>>({});
  const [fopts, setFopts] = useState<Record<string, Record<string, DanhMucOption[]>>>({});
  const [fpicker, setFpicker] = useState<ListFilter | null>(null);
  const fvalsRef = useRef(fvals);
  fvalsRef.current = fvals;

  const missingFilter = (ent: ProcessEntity, vals: Record<string, string>) =>
    (ent.filters || []).find((x) => x.required && !vals[x.param]);

  const load = useCallback(
    async (ent: ProcessEntity, silent = false, vals?: Record<string, string>) => {
      if (!silent) setLoading(true);
      setError(null);
      const v = vals || fvalsRef.current[ent.key] || {};
      try {
        if (ent.filters?.some((x) => x.required && !v[x.param])) {
          setData((p) => ({ ...p, [ent.key]: [] }));
          return;
        }
        const rows = await fetchProcessList(ent, chucNangId, v);
        setData((p) => ({ ...p, [ent.key]: rows }));
      } catch (e: any) {
        setError(e?.message || 'Không tải được dữ liệu.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [chucNangId],
  );

  useEffect(() => {
    if (data[entity.key]) {
      setLoading(false);
      return;
    }
    if (entity.filters?.length && !fopts[entity.key]) {
      // Tải lựa chọn của các bộ lọc trước, chọn sẵn mặc định rồi mới tải danh sách
      setLoading(true);
      (async () => {
        const opts: Record<string, DanhMucOption[]> = {};
        const vals: Record<string, string> = {};
        await Promise.all(
          (entity.filters || []).map(async (flt) => {
            opts[flt.param] = await fetchFilterOptions(flt, chucNangId).catch(() => []);
            const byMa = flt.defaultMa
              ? opts[flt.param].find((o) => (o.ma || '').toUpperCase() === flt.defaultMa!.toUpperCase())
              : undefined;
            if (byMa) vals[flt.param] = byMa.id;
            else if (flt.defaultFirst && opts[flt.param][0]) vals[flt.param] = opts[flt.param][0].id;
          }),
        );
        setFopts((p) => ({ ...p, [entity.key]: opts }));
        setFvals((p) => ({ ...p, [entity.key]: vals }));
        load(entity, false, vals);
      })();
      return;
    }
    load(entity);
  }, [entity, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFilter = (flt: ListFilter, id: string) => {
    const vals = { ...(fvals[entity.key] || {}), [flt.param]: id };
    setFvals((p) => ({ ...p, [entity.key]: vals }));
    setFpicker(null);
    setQuery('');
    load(entity, false, vals);
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  const confirmDelete = (row: ProcessRow) => {
    const name = pick(row, entity.titleKeys) || 'bản ghi này';
    Alert.alert('Xoá bản ghi', `Xoá "${name}" khỏi ${entity.title.toLowerCase()}?`, [
      { text: 'Huỷ', style: 'cancel' },
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: async () => {
          try {
            const r = await deleteProcess(entity, String(row.ID || ''), chucNangId);
            if (r.success) {
              showToast(r.message);
              load(entity, true);
            } else Alert.alert('Không xoá được', r.message);
          } catch (e: any) {
            Alert.alert('Lỗi', e?.message || 'Không xoá được.');
          }
        },
      },
    ]);
  };

  const allRows = data[entity.key] || [];
  const readOnly = !!entity.readOnly;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter((r) =>
      [...entity.titleKeys, ...entity.lines.flatMap((l) => l.keys)].some((k) =>
        String(r[k] ?? '').toLowerCase().includes(q),
      ),
    );
  }, [allRows, query, entity]);

  const renderCard = ({ item }: { item: ProcessRow }) => {
    const title = pick(item, entity.titleKeys) || 'Không có tiêu đề';
    const from = entity.periodKeys ? pick(item, entity.periodKeys[0]) : '';
    const to = entity.periodKeys ? pick(item, entity.periodKeys[1]) : '';
    const period = from ? (entity.periodKeys && entity.periodKeys[1].length ? `${from} → ${to || 'nay'}` : from) : '';
    const lines = entity.lines
      .map((l) => ({ ...l, value: pick(item, l.keys) }))
      .filter((l) => l.value && l.value !== title);
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.card}
        onPress={() => {
          if (readOnly) {
            setDetail(item);
            return;
          }
          setEditing(item);
          setFormOpen(true);
        }}
      >
        <View style={[styles.cardStripe, { backgroundColor: group.color }]} />
        <View style={{ flex: 1 }}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle} numberOfLines={2}>{title}</Text>
            {readOnly ? (
              <MaterialIcons name="chevron-right" size={20} color="#CBD5E1" style={styles.cardMenu} />
            ) : (
              <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={10} style={styles.cardMenu}>
                <MaterialIcons name="delete-outline" size={20} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
          {!!period && (
            <View style={[styles.periodChip, { backgroundColor: `${group.color}14` }]}>
              <MaterialIcons name="date-range" size={13} color={group.color} />
              <Text style={[styles.periodText, { color: group.color }]}>{period}</Text>
            </View>
          )}
          {lines.map((l) => (
            <View key={l.label} style={styles.lineRow}>
              <MaterialIcons name={l.icon || 'chevron-right'} size={15} color="#94A3B8" />
              <Text style={styles.lineLabel}>{l.label}:</Text>
              <Text style={styles.lineValue} numberOfLines={2}>{l.value}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={[group.color, '#1E293B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
            <MaterialIcons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{group.title}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{group.subtitle}</Text>
          </View>
          <MaterialIcons name={group.icon} size={26} color="rgba(255,255,255,0.85)" />
        </View>
        {group.entities.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {group.entities.map((e, i) => {
              const on = i === tab;
              const n = data[e.key]?.length;
              return (
                <TouchableOpacity key={e.key} onPress={() => { setTab(i); setQuery(''); }} style={[styles.tab, on && styles.tabOn]}>
                  <Text style={[styles.tabText, on && { color: group.color }]}>{e.title}</Text>
                  {n !== undefined && (
                    <View style={[styles.tabBadge, on && { backgroundColor: group.color }]}>
                      <Text style={styles.tabBadgeText}>{n}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </LinearGradient>

      {!!entity.filters?.some((x) => !x.hidden || !fvals[entity.key]?.[x.param]) && fopts[entity.key] && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} style={{ flexGrow: 0 }}>
          {/* Bộ lọc ẩn vẫn hiện nếu không tự chọn được giá trị (danh mục trường khác mã) */}
          {entity.filters!.filter((x) => !x.hidden || !fvals[entity.key]?.[x.param]).map((flt) => {
            const val = fvals[entity.key]?.[flt.param] || '';
            const name = (fopts[entity.key]?.[flt.param] || []).find((o) => o.id === val)?.ten;
            return (
              <TouchableOpacity
                key={flt.param}
                activeOpacity={0.8}
                onPress={() => setFpicker(flt)}
                style={[styles.filterChip, val ? { borderColor: group.color, backgroundColor: `${group.color}10` } : null]}
              >
                <Text style={styles.filterLabel}>{flt.label}</Text>
                <Text style={[styles.filterValue, val ? { color: group.color } : null]} numberOfLines={1}>
                  {name || (flt.required ? 'Chọn…' : 'Tất cả')}
                </Text>
                <MaterialIcons name="expand-more" size={18} color={val ? group.color : '#94A3B8'} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={group.color} />
          <Text style={styles.muted}>Đang tải {entity.title.toLowerCase()}…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <MaterialIcons name="cloud-off" size={44} color="#CBD5E1" />
          <Text style={styles.errorBig}>{error}</Text>
          <TouchableOpacity style={[styles.retryBtn, { borderColor: group.color }]} onPress={() => load(entity)}>
            <Text style={{ color: group.color, fontWeight: '700' }}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r, i) => String(r.ID || i)}
          renderItem={renderCard}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 96 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(entity, true);
              }}
              tintColor={group.color}
            />
          }
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View>
              {!!entity.note && (
                <View style={[styles.noteBox, { borderColor: `${group.color}40`, backgroundColor: `${group.color}0D` }]}>
                  <MaterialIcons name="info-outline" size={16} color={group.color} />
                  <Text style={styles.noteText}>{entity.note}</Text>
                </View>
              )}
              {allRows.length > 6 && (
                <View style={styles.listSearch}>
                  <MaterialIcons name="search" size={18} color="#94A3B8" />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder={`Tìm trong ${entity.title.toLowerCase()}…`}
                    placeholderTextColor="#94A3B8"
                    style={styles.listSearchInput}
                  />
                  {!!query && (
                    <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
                      <MaterialIcons name="close" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
              {allRows.length ? (
                <Text style={styles.countText}>
                  {query ? `${rows.length}/${allRows.length}` : rows.length} bản ghi · {readOnly ? 'chạm để xem chi tiết' : 'chạm để xem / sửa'}
                </Text>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={[styles.emptyIcon, { backgroundColor: `${group.color}14` }]}>
                <MaterialIcons name={group.icon} size={34} color={group.color} />
              </View>
              <Text style={styles.emptyTitle}>
                {missingFilter(entity, fvals[entity.key] || {})
                  ? `Chọn ${missingFilter(entity, fvals[entity.key] || {})!.label.toLowerCase()} để xem dữ liệu`
                  : query
                    ? 'Không tìm thấy kết quả phù hợp'
                    : `Chưa có ${entity.title.toLowerCase()}`}
              </Text>
              {!readOnly && !query && <Text style={styles.muted}>Bấm nút + để thêm bản ghi đầu tiên.</Text>}
            </View>
          }
        />
      )}

      {!readOnly && (
      <TouchableOpacity
        activeOpacity={0.9}
        style={[styles.fab, { backgroundColor: group.color, bottom: insets.bottom + 20 }]}
        onPress={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      >
        <MaterialIcons name="add" size={26} color="#fff" />
        <Text style={styles.fabText}>Thêm</Text>
      </TouchableOpacity>
      )}

      {!!toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 90 }]}>
          <MaterialIcons name="check-circle" size={18} color="#4ADE80" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      <OptionSheet
        visible={!!fpicker}
        title={fpicker?.label || ''}
        options={fpicker ? fopts[entity.key]?.[fpicker.param] || [] : []}
        selectedId={fpicker ? fvals[entity.key]?.[fpicker.param] || '' : ''}
        onSelect={(id) => fpicker && pickFilter(fpicker, id)}
        onClose={() => setFpicker(null)}
        accent={group.color}
      />

      <DetailSheet row={detail} entity={entity} accent={group.color} onClose={() => setDetail(null)} />

      <ProcessForm
        visible={formOpen}
        entity={entity}
        row={editing}
        accent={group.color}
        chucNangId={chucNangId}
        onClose={() => setFormOpen(false)}
        onSaved={(m) => {
          setFormOpen(false);
          showToast(m);
          load(entity, true);
        }}
      />
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  header: { paddingHorizontal: 16, paddingBottom: 14, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  headerBar: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  tabs: { paddingTop: 14, gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)' },
  tabOn: { backgroundColor: '#FFFFFF' },
  tabText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  tabBadge: { marginLeft: 6, minWidth: 18, paddingHorizontal: 5, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  tabBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { color: '#64748B', marginTop: 8, textAlign: 'center' },
  errorBig: { color: '#334155', marginTop: 10, textAlign: 'center', fontSize: 15 },
  retryBtn: { marginTop: 14, borderWidth: 1.5, paddingHorizontal: 20, paddingVertical: 9, borderRadius: 10 },
  countText: { color: '#64748B', fontSize: 12, marginBottom: 10 },
  filterRow: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 300, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingLeft: 12, paddingRight: 8, height: 40 },
  filterLabel: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  filterValue: { flexShrink: 1, color: '#0F172A', fontSize: 13.5, fontWeight: '700' },
  noteBox: { flexDirection: 'row', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 12, alignItems: 'flex-start' },
  noteText: { flex: 1, color: '#334155', fontSize: 12.5, lineHeight: 18 },
  listSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, height: 42, marginBottom: 10 },
  listSearchInput: { flex: 1, color: '#0F172A', fontSize: 14, paddingVertical: 0 },
  dRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0' },
  dLabel: { color: '#64748B', fontSize: 12, fontWeight: '600', marginBottom: 3 },
  dValue: { color: '#0F172A', fontSize: 14.5, lineHeight: 20 },
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, paddingLeft: 0, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#0F172A', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardStripe: { width: 4, borderRadius: 2, marginRight: 12, marginVertical: 2 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A', lineHeight: 21 },
  cardMenu: { marginLeft: 8, padding: 2 },
  periodChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 6 },
  periodText: { fontSize: 12, fontWeight: '700' },
  lineRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6, gap: 5 },
  lineLabel: { color: '#64748B', fontSize: 13 },
  lineValue: { flex: 1, color: '#1E293B', fontSize: 13, fontWeight: '500' },
  emptyBox: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 24 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  fab: { position: 'absolute', right: 20, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 18, height: 52, borderRadius: 26, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  fabText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0F172A', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  toastText: { color: '#fff', fontWeight: '600' },
  // form
  formContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  formHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  formCancel: { color: '#64748B', fontSize: 16 },
  formTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '800', color: '#0F172A', marginHorizontal: 10 },
  formSave: { fontSize: 16, fontWeight: '800' },
  fieldRow: { flexDirection: 'row', gap: 12 },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 9, minHeight: 46 },
  selectInput: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inputText: { fontSize: 15, color: '#0F172A' },
  placeholder: { color: '#94A3B8' },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  inputError: { borderColor: '#DC2626' },
  errorText: { color: '#DC2626', fontSize: 12, marginTop: 4 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 50, borderRadius: 14, marginTop: 8 },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  // sheet
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F1F5F9', borderRadius: 12, paddingHorizontal: 10, marginBottom: 8 },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 15, color: '#0F172A' },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 10, borderRadius: 10 },
  optionText: { flex: 1, fontSize: 15, color: '#1E293B' },
  optionMuted: { color: '#94A3B8', fontStyle: 'italic' },
  emptySmall: { textAlign: 'center', color: '#94A3B8', padding: 20 },
}));

export default LecturerProcessScreen;
