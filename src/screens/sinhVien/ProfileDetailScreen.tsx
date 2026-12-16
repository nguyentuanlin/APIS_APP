/**
 * Tự nhập hồ sơ — tương ứng /congsinhvien/profile/tunhaphoso (menu CSV.TNHS).
 * Theo IUNEW-SinhVien profile/tunhaphoso/_components/profile-form.tsx + web cũ tunhaphoso.js:
 * chọn kế hoạch → nhóm thông tin (tab) → trường động (TEXT/NUMBER/DATE/LIST/TINH/HUYEN/XA/FILE),
 * lưu theo tab, đổi ảnh đại diện. Trường FILE: đính kèm tệp như web cũ (SV_Files, userId + id trường).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Image,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import StudentHeader from '../../components/StudentHeader';
import profileService, {
  type ProfileDanhMucItem,
  type ProfileField,
  type ProfilePlan,
  type ProfileTab,
  type SelfProfileStudent,
} from '../../services/sinhVien/profileService';
import {
  hsCheckFile,
  hsPickDocuments,
  hsPickImages,
  type HsPickedFile,
  type HsStoredFile,
} from '../../services/sinhVien/hsUploadService';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

type Issue = { id: string; label: string; message: string };

const DATE_RE = /^([0-2][0-9]|3[0-1])\/(0[1-9]|1[0-2])\/\d{4}$/;
const SELECT_TYPES = ['LIST', 'TINH', 'HUYEN', 'XA'];
const INPUT_TYPES = ['TEXT', 'NUMBER', 'DATE', 'LIST', 'FILE', 'TINH', 'HUYEN', 'XA'];

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Web cũ getGiaTri: kế hoạch tự nhập → TRUONGTHONGTIN_GIATRI, ngược lại THONGTINXACMINH */
const giaTri = (f: ProfileField | undefined, selfInput: boolean) => (!f ? '' : selfInput ? f.value : f.confirmedValue);

const initValues = (fields: ProfileField[], selfInput: boolean) =>
  Object.fromEntries(fields.map((f) => [f.id, giaTri(f, selfInput)]));

/** Chỉ giữ tab có ít nhất 1 trường */
const visibleTabsOf = (tabs: ProfileTab[], fields: ProfileField[]) =>
  tabs.filter((t) => fields.some((f) => f.tabId === t.id));

/** Gom theo THUOCNHOM, rỗng → THÔNG TIN CHUNG */
function groupFields(items: ProfileField[]) {
  const groups: { key: string; name: string; items: ProfileField[] }[] = [];
  const map = new Map<string, (typeof groups)[number]>();
  for (const f of items) {
    let key = f.group.normalize('NFC').replace(/\s+/g, ' ').trim().toUpperCase();
    let name = f.group.trim();
    if (!key) {
      key = 'THONG_TIN_CHUNG';
      name = 'THÔNG TIN CHUNG';
    }
    let g = map.get(key);
    if (!g) {
      g = { key, name, items: [] };
      map.set(key, g);
      groups.push(g);
    }
    g.items.push(f);
  }
  return groups;
}

/** Ô chọn có tìm kiếm */
const SelectField = ({
  label,
  value,
  options,
  placeholder,
  loading,
  disabled,
  hasError,
  onChange,
}: {
  label: string;
  value: string;
  options: ProfileDanhMucItem[];
  placeholder: string;
  loading?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  onChange: (v: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = options.find((o) => o.id === value);
  const shown = q.trim()
    ? options.filter((o) => o.ten.toLowerCase().includes(q.trim().toLowerCase()))
    : options;
  return (
    <>
      <TouchableOpacity
        disabled={disabled}
        style={[styles.selectBox, hasError && styles.inputError, disabled && styles.inputReadonly]}
        onPress={() => {
          if (disabled) return;
          setQ('');
          setOpen(true);
        }}
      >
        <Text style={[styles.selectText, !current && { color: '#9CA3AF' }]} numberOfLines={2}>
          {current ? current.ten : loading ? 'Đang tải…' : placeholder}
        </Text>
        <MaterialIcons name="arrow-drop-down" size={24} color="#6B7280" />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle} numberOfLines={2}>
              {label}
            </Text>
            <TextInput
              style={[styles.input, { marginHorizontal: 12, marginBottom: 8 }]}
              value={q}
              onChangeText={setQ}
              placeholder="Tìm kiếm…"
              placeholderTextColor="#9CA3AF"
            />
            <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
              <TouchableOpacity
                style={styles.sheetItem}
                onPress={() => {
                  setOpen(false);
                  onChange('');
                }}
              >
                <Text style={[styles.sheetItemText, { color: '#6B7280' }]}>{placeholder}</Text>
              </TouchableOpacity>
              {shown.map((o) => (
                <TouchableOpacity
                  key={o.id}
                  style={[styles.sheetItem, o.id === value && styles.sheetItemActive]}
                  onPress={() => {
                    setOpen(false);
                    onChange(o.id);
                  }}
                >
                  <Text style={[styles.sheetItemText, o.id === value && { color: '#1E40AF', fontWeight: '700' }]}>
                    {o.ten}
                  </Text>
                </TouchableOpacity>
              ))}
              {shown.length === 0 ? <Text style={styles.emptyText}>Không có dữ liệu</Text> : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

/** Trường FILE: tệp đã lưu + thêm / xoá (lưu ngay, có xác nhận) */
const FileField = ({ field }: { field: ProfileField }) => {
  const [files, setFiles] = useState<HsStoredFile[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await profileService.getProfileFieldFiles(field.id);
      setFiles(r ?? []);
      setLoadError(r === null);
    } catch {
      setFiles([]);
      setLoadError(true);
    }
  }, [field.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = (picked: HsPickedFile[]) => {
    if (picked.length === 0) return;
    const bad = picked.map((f) => hsCheckFile(f)).find((x) => x);
    if (bad) {
      Alert.alert('Thông báo', bad);
      return;
    }
    Alert.alert('Xác nhận', `Tải lên ${picked.length} tệp cho "${field.label}"?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Tải lên',
        onPress: async () => {
          setBusy(true);
          try {
            const r = await profileService.attachProfileFieldFiles(field.id, picked);
            if (r.failed.length === 0) Alert.alert('Thành công', `Đã lưu ${r.attached} tệp`);
            else Alert.alert('Thông báo', `Đã lưu ${r.attached} tệp. Lỗi: ${r.failed[0].message}`);
            await load();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không tải được tệp lên'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const pick = () => {
    if (!field.editable) return;
    Alert.alert('Đính kèm tệp', 'PDF, Word, Excel, PowerPoint hoặc ảnh; mỗi tệp tối đa 5MB.', [
      {
        text: 'Chọn tài liệu',
        onPress: async () => {
          try {
            upload(await hsPickDocuments(true));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chọn được tệp.'));
          }
        },
      },
      {
        text: 'Thư viện ảnh',
        onPress: async () => {
          try {
            upload(await hsPickImages('library', true));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chọn được ảnh.'));
          }
        },
      },
      {
        text: 'Chụp ảnh',
        onPress: async () => {
          try {
            upload(await hsPickImages('camera', false));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chụp được ảnh.'));
          }
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const remove = (f: HsStoredFile) => {
    Alert.alert('Xác nhận', `Xoá tệp "${f.name}"? Tệp đã xoá không khôi phục được.`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xoá',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            const r = await profileService.deleteProfileFieldFile(f.id);
            if (!r.success) Alert.alert('Thông báo', r.message);
            await load();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Xoá tệp không thành công'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.fileBox}>
      {files === null ? (
        <ActivityIndicator size="small" color="#3B82F6" />
      ) : (
        <>
          {loadError ? <Text style={styles.fileError}>Không tải được danh sách tệp đã nộp.</Text> : null}
          {files.length === 0 && !loadError ? <Text style={styles.mutedNote}>Chưa có tệp</Text> : null}
          {files.map((f) => (
            <View key={f.id} style={styles.fileRow}>
              <MaterialIcons name="insert-drive-file" size={16} color="#1E40AF" />
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => Linking.openURL(f.url).catch(() => Alert.alert('Thông báo', 'Không mở được tệp.'))}
              >
                <Text style={styles.fileName} numberOfLines={1}>
                  {f.name}
                </Text>
              </TouchableOpacity>
              {field.editable ? (
                <TouchableOpacity onPress={() => remove(f)} disabled={busy} style={{ padding: 4 }}>
                  <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
          {field.editable ? (
            <TouchableOpacity style={styles.attachBtn} onPress={pick} disabled={busy}>
              {busy ? (
                <ActivityIndicator size="small" color="#1E40AF" />
              ) : (
                <MaterialIcons name="attach-file" size={16} color="#1E40AF" />
              )}
              <Text style={styles.attachText}>Đính kèm tệp</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </View>
  );
};

const ProfileDetailScreen = () => {
  useTheme();
  const navigation = useNavigation();

  const [student, setStudent] = useState<SelfProfileStudent | null>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [plans, setPlans] = useState<ProfilePlan[]>([]);
  const [planId, setPlanId] = useState('');
  const [planOpen, setPlanOpen] = useState(false);
  const [tabs, setTabs] = useState<ProfileTab[]>([]);
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [catalogs, setCatalogs] = useState<Record<string, ProfileDanhMucItem[]>>({});
  const [tinhThanh, setTinhThanh] = useState<ProfileDanhMucItem[] | null>(null);
  const [activeTab, setActiveTab] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [errorIds, setErrorIds] = useState<Set<string>>(new Set());
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reqSeq = useRef(0);
  const tinhRequested = useRef(false);

  const plan = plans.find((p) => p.id === planId);
  const selfInput = !!plan && !plan.confirmationEnabled;
  const visibleTabs = useMemo(() => visibleTabsOf(tabs, fields), [tabs, fields]);
  const currentTabId = visibleTabs.some((t) => t.id === activeTab) ? activeTab : visibleTabs[0]?.id ?? '';
  const tabFields = useMemo(
    () => (currentTabId ? fields.filter((f) => f.tabId === currentTabId) : []),
    [fields, currentTabId],
  );
  const groups = useMemo(() => groupFields(tabFields), [tabFields]);
  const tabDirty = tabFields.some((f) => f.rawType !== 'FILE' && (values[f.id] ?? '') !== giaTri(f, selfInput));

  // ---- Tỉnh/huyện/xã — tải 1 lần khi cần ----
  const needsTinhThanh = fields.some((f) => f.rawType === 'TINH' || f.rawType === 'HUYEN' || f.rawType === 'XA');
  useEffect(() => {
    if (!needsTinhThanh || tinhRequested.current) return;
    tinhRequested.current = true;
    (async () => {
      try {
        setTinhThanh(await profileService.getTinhThanh());
      } catch (e) {
        tinhRequested.current = false;
        setTinhThanh([]);
        Alert.alert('Thông báo', errMsg(e, 'Không tải được danh mục tỉnh/thành.'));
      }
    })();
  }, [needsTinhThanh]);

  const loadPlan = useCallback(async (id: string, plansList: ProfilePlan[]) => {
    const seq = ++reqSeq.current;
    setPlanLoading(true);
    try {
      const data = await profileService.getProfilePlanData(id);
      const codes = Array.from(
        new Set(data.fields.filter((f) => f.rawType === 'LIST' && f.listCode).map((f) => f.listCode)),
      );
      const lists = await Promise.all(codes.map((c) => profileService.getProfileCatalog(c).catch(() => [])));
      if (seq !== reqSeq.current) return;
      const p = plansList.find((x) => x.id === id);
      setTabs(data.tabs);
      setFields(data.fields);
      setCatalogs(Object.fromEntries(codes.map((c, i) => [c, lists[i]])));
      setActiveTab(visibleTabsOf(data.tabs, data.fields)[0]?.id ?? '');
      setValues(initValues(data.fields, !!p && !p.confirmationEnabled));
      setErrorIds(new Set());
      setError(null);
    } catch (e) {
      if (seq === reqSeq.current) setError(errMsg(e, 'Không tải được dữ liệu hồ sơ'));
    } finally {
      if (seq === reqSeq.current) setPlanLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [s, ps] = await Promise.all([
        profileService.getSelfProfileStudent().catch(() => null),
        profileService.getProfilePlans(),
      ]);
      setStudent(s);
      setAvatarUrl(s?.avatarUrl ?? '');
      setPlans(ps);
      const id = ps.some((p) => p.id === planId) ? planId : ps[0]?.id ?? '';
      setPlanId(id);
      if (id) await loadPlan(id, ps);
      setError(null);
    } catch (e) {
      setError(errMsg(e, 'Không tải được kế hoạch nhập hồ sơ.'));
    }
  }, [loadPlan, planId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
    // chỉ tải lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmDiscard = (then: () => void) => {
    if (!tabDirty) {
      then();
      return;
    }
    Alert.alert(
      'Bỏ thay đổi chưa lưu?',
      'Nhóm thông tin hiện tại có thay đổi chưa lưu. Nếu tiếp tục, các thay đổi này sẽ bị bỏ.',
      [
        { text: 'Ở lại', style: 'cancel' },
        { text: 'Bỏ thay đổi', style: 'destructive', onPress: then },
      ],
    );
  };

  const onRefresh = () =>
    confirmDiscard(async () => {
      setRefreshing(true);
      await loadAll();
      setRefreshing(false);
    });

  const onPlanChange = (id: string) => {
    setPlanOpen(false);
    if (!id || id === planId) return;
    confirmDiscard(() => {
      setPlanId(id);
      void loadPlan(id, plans);
    });
  };

  const onTabClick = (id: string) => {
    if (id === currentTabId) return;
    confirmDiscard(() => {
      setActiveTab(id);
      setValues(initValues(fields, selfInput));
      setErrorIds(new Set());
    });
  };

  // ---- Cascading (trong phạm vi tab hiện tại, như web cũ) ----
  const firstOfNhom = (type: string, nhom: string) => tabFields.find((x) => x.rawType === type && x.nhom === nhom);
  const listParentOf = (f: ProfileField) =>
    tabFields.find((p) => p.rawType === 'LIST' && !!p.listCode && p.childFieldId === f.id);

  const optionsFor = (f: ProfileField, vals: Record<string, string>): { options: ProfileDanhMucItem[]; placeholder: string } => {
    const tt = tinhThanh ?? [];
    switch (f.rawType) {
      case 'TINH':
        return { options: tt.filter((x) => x.parentId === null), placeholder: 'Chọn tỉnh thành' };
      case 'HUYEN': {
        const tinh = firstOfNhom('TINH', f.nhom);
        const paired = firstOfNhom('HUYEN', f.nhom)?.id === f.id;
        const tv = tinh ? vals[tinh.id] : '';
        return {
          options: tinh && paired && tv ? tt.filter((x) => x.parentId === tv) : [],
          placeholder: 'Chọn quận/huyện',
        };
      }
      case 'XA': {
        const tinh = firstOfNhom('TINH', f.nhom);
        const huyen = firstOfNhom('HUYEN', f.nhom);
        const paired = firstOfNhom('XA', f.nhom)?.id === f.id;
        const hv = huyen ? vals[huyen.id] : '';
        return {
          options: tinh && huyen && paired && hv ? tt.filter((x) => x.parentId === hv) : [],
          placeholder: 'Chọn phường/xã',
        };
      }
      case 'LIST': {
        const parent = listParentOf(f);
        if (parent) {
          const src = catalogs[parent.listCode] ?? [];
          const pv = vals[parent.id] ?? '';
          return { options: pv ? src.filter((x) => x.parentId === pv) : src, placeholder: `Chọn ${f.label}` };
        }
        const all = f.listCode ? catalogs[f.listCode] ?? [] : [];
        const tinhLink = tabFields.find((t) => t.rawType === 'TINH' && t.linkFieldId === f.id);
        const tv = tinhLink ? vals[tinhLink.id] : '';
        const options = tv
          ? all.filter((x) => x.parentId === tv)
          : f.childFieldId || f.linkFieldId
            ? all.filter((x) => x.parentId === null)
            : all;
        const ten = all[0]?.tenDanhMuc;
        return { options, placeholder: ten ? `Chọn ${ten.toLowerCase()}` : '— Chọn —' };
      }
      default:
        return { options: [], placeholder: '— Chọn —' };
    }
  };

  const keepIfValid = (f: ProfileField | undefined, next: Record<string, string>) => {
    if (!f) return;
    const def = giaTri(f, selfInput);
    const { options } = optionsFor(f, next);
    next[f.id] = def && options.some((o) => o.id === def) ? def : '';
  };

  const setValue = (f: ProfileField, v: string) => {
    setValues((prev) => {
      const next = { ...prev, [f.id]: v };
      if (f.rawType === 'TINH') {
        keepIfValid(firstOfNhom('HUYEN', f.nhom), next);
        keepIfValid(firstOfNhom('XA', f.nhom), next);
        if (f.linkFieldId && tabFields.some((x) => x.id === f.linkFieldId)) next[f.linkFieldId] = '';
      } else if (f.rawType === 'HUYEN') {
        if (firstOfNhom('HUYEN', f.nhom)?.id === f.id) keepIfValid(firstOfNhom('XA', f.nhom), next);
      } else if (f.rawType === 'LIST' && f.childFieldId) {
        keepIfValid(
          tabFields.find((x) => x.id === f.childFieldId),
          next,
        );
      }
      return next;
    });
    if (errorIds.has(f.id)) {
      setErrorIds((prev) => {
        const n = new Set(prev);
        n.delete(f.id);
        return n;
      });
    }
  };

  // ---- Lưu ----
  const validate = (): Issue[] => {
    const out: Issue[] = [];
    for (const f of tabFields) {
      if (!f.required || f.rawType === 'FILE' || !INPUT_TYPES.includes(f.rawType)) continue;
      const v = values[f.id] ?? '';
      if (v === '') {
        out.push({ id: f.id, label: f.label, message: 'bắt buộc' });
        continue;
      }
      if (f.length && v.length !== f.length) out.push({ id: f.id, label: f.label, message: `sai độ dài (${f.length})` });
      if (f.rawType === 'NUMBER' && Number.isNaN(Number(v))) out.push({ id: f.id, label: f.label, message: 'sai kiểu số' });
      if (f.rawType === 'DATE' && !DATE_RE.test(v))
        out.push({ id: f.id, label: f.label, message: 'sai định dạng ngày (dd/mm/yyyy)' });
    }
    return out;
  };

  const onSubmit = () => {
    if (saving || planLoading) return;
    if (!planId) {
      Alert.alert('Thông báo', 'Vui lòng chọn kế hoạch');
      return;
    }
    const found = validate();
    if (found.length > 0) {
      setErrorIds(new Set(found.map((x) => x.id)));
      setIssues(found);
      return;
    }
    const items = tabFields.filter((f) => f.rawType !== 'FILE' && INPUT_TYPES.includes(f.rawType));
    if (items.length === 0) return;
    Alert.alert('Xác nhận', 'Lưu thông tin của nhóm này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Lưu thông tin',
        onPress: async () => {
          setSaving(true);
          try {
            const results = await Promise.all(
              items.map((f) => profileService.saveProfileField(planId, f, values[f.id] ?? '', selfInput)),
            );
            const failed = results.filter((r) => !r.success);
            if (failed.length === 0) {
              Alert.alert('Thành công', 'Cập nhật thành công');
              await loadPlan(planId, plans);
            } else {
              // Không tải lại — giữ giá trị đang nhập để sửa rồi lưu lại
              Alert.alert(
                'Thông báo',
                `Lưu ${results.length - failed.length}/${results.length} trường. ${failed[0].label}: ${failed[0].message}`,
              );
            }
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Lưu thất bại'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  // ---- Ảnh đại diện ----
  const doUploadAvatar = async (picked: HsPickedFile[]) => {
    const f = picked[0];
    if (!f) return;
    const bad = hsCheckFile(f, true);
    if (bad) {
      Alert.alert('Thông báo', bad);
      return;
    }
    setAvatarBusy(true);
    const prev = avatarUrl;
    setAvatarUrl(f.uri);
    try {
      const r = await profileService.uploadAvatar(f);
      if (r.success) {
        setAvatarUrl(r.url || prev);
        Alert.alert('Thành công', r.message);
      } else {
        setAvatarUrl(prev);
        Alert.alert('Thông báo', r.message);
      }
    } catch (e) {
      setAvatarUrl(prev);
      Alert.alert('Lỗi', errMsg(e, 'Lưu ảnh đại diện thất bại'));
    } finally {
      setAvatarBusy(false);
    }
  };

  const changeAvatar = () => {
    if (avatarBusy) return;
    Alert.alert('Đổi ảnh đại diện', 'Ảnh JPG, PNG, GIF, BMP, WEBP; tối đa 5MB. Ảnh mới sẽ thay ảnh hiện tại.', [
      {
        text: 'Thư viện ảnh',
        onPress: async () => {
          try {
            await doUploadAvatar(await hsPickImages('library', false));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chọn được ảnh.'));
          }
        },
      },
      {
        text: 'Chụp ảnh',
        onPress: async () => {
          try {
            await doUploadAvatar(await hsPickImages('camera', false));
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Không chụp được ảnh.'));
          }
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  // ---- Giao diện ----
  const renderField = (f: ProfileField) => {
    if (!INPUT_TYPES.includes(f.rawType)) return null;
    const hasError = errorIds.has(f.id);
    let control: React.ReactNode;
    if (f.rawType === 'FILE') {
      control = <FileField field={f} />;
    } else if (SELECT_TYPES.includes(f.rawType)) {
      const o = optionsFor(f, values);
      control = (
        <SelectField
          label={f.label}
          value={values[f.id] ?? ''}
          options={o.options}
          placeholder={o.placeholder}
          loading={f.rawType !== 'LIST' && tinhThanh === null}
          disabled={!f.editable}
          hasError={hasError}
          onChange={(v) => setValue(f, v)}
        />
      );
    } else {
      control = (
        <TextInput
          style={[
            styles.input,
            hasError && styles.inputError,
            !f.editable && styles.inputReadonly,
            f.height ? { minHeight: Math.min(Math.max(f.height, 60), 200), textAlignVertical: 'top' } : null,
          ]}
          value={values[f.id] ?? ''}
          onChangeText={(v) => setValue(f, v)}
          editable={f.editable}
          multiline={!!f.height}
          placeholder={f.rawType === 'DATE' ? 'dd/mm/yyyy' : undefined}
          placeholderTextColor="#9CA3AF"
          keyboardType={f.rawType === 'NUMBER' ? 'decimal-pad' : f.rawType === 'DATE' ? 'numbers-and-punctuation' : 'default'}
          maxLength={f.length && f.rawType !== 'DATE' ? f.length : undefined}
        />
      );
    }
    return (
      <View key={f.id} style={styles.fieldWrap}>
        <Text style={styles.fieldLabel}>
          {f.label}
          {f.required ? <Text style={{ color: '#DC2626' }}> *</Text> : null}
        </Text>
        {control}
        {f.confirmationStatus ? <Text style={styles.confirmStatus}>{f.confirmationStatus}</Text> : null}
      </View>
    );
  };

  const info = (label: string, value: string) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '—'}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Tự nhập hồ sơ"
        onBack={() => confirmDiscard(() => navigation.goBack())}
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={loading || refreshing}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} />
          ) : (
            <>
              <View style={[styles.card, styles.studentCard]}>
                <TouchableOpacity onPress={changeAvatar} disabled={avatarBusy}>
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} style={styles.avatar} onError={() => setAvatarUrl('')} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarEmpty]}>
                      <MaterialIcons name="person" size={40} color="#9CA3AF" />
                    </View>
                  )}
                  <View style={styles.cameraBadge}>
                    {avatarBusy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="photo-camera" size={16} color="#FFFFFF" />
                    )}
                  </View>
                </TouchableOpacity>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.studentName}>{student?.fullName || '—'}</Text>
                  {info('Ngày sinh', student?.birthDate ?? '')}
                  {info('CMND/CCCD', student?.cmnd ?? '')}
                  {info('Mã SV', student?.studentCode ?? '')}
                  {info('Ngành học', student?.major ?? '')}
                  {info('Lớp quản lý', student?.managingClass ?? '')}
                </View>
              </View>

              <Text style={styles.fieldLabel}>Kế hoạch nhập hồ sơ</Text>
              <TouchableOpacity
                style={styles.selectBox}
                onPress={() => setPlanOpen(true)}
                disabled={plans.length === 0 || planLoading || saving}
              >
                <Text style={[styles.selectText, !plan && { color: '#9CA3AF' }]} numberOfLines={2}>
                  {plan ? plan.label : plans.length === 0 ? '— Chưa có kế hoạch nhập hồ sơ —' : 'Chọn kế hoạch'}
                </Text>
                {planLoading ? (
                  <ActivityIndicator size="small" color="#3B82F6" />
                ) : (
                  <MaterialIcons name="arrow-drop-down" size={24} color="#6B7280" />
                )}
              </TouchableOpacity>

              {error ? (
                <View style={styles.errorBox}>
                  <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {visibleTabs.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar}>
                  {visibleTabs.map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.tab, currentTabId === t.id && styles.tabActive]}
                      onPress={() => onTabClick(t.id)}
                      disabled={planLoading || saving}
                    >
                      <Text style={[styles.tabText, currentTabId === t.id && styles.tabTextActive]}>{t.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}

              {!planId ? (
                <View style={styles.emptyBox}>
                  <MaterialIcons name="assignment" size={44} color="#9CA3AF" />
                  <Text style={styles.emptyText}>Chưa có nhóm thông tin nào để nhập</Text>
                </View>
              ) : planLoading && tabFields.length === 0 ? (
                <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 32 }} />
              ) : visibleTabs.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MaterialIcons name="inbox" size={44} color="#9CA3AF" />
                  <Text style={styles.emptyText}>
                    Kế hoạch này chưa có nhóm thông tin nào để nhập. Vui lòng chọn kế hoạch khác hoặc liên hệ nhà trường.
                  </Text>
                </View>
              ) : (
                <View style={planLoading ? { opacity: 0.6 } : undefined} pointerEvents={planLoading ? 'none' : 'auto'}>
                  {groups.map((g) => (
                    <View key={g.key} style={styles.card}>
                      <View style={styles.groupHead}>
                        <MaterialIcons name="folder-open" size={18} color="#1E40AF" />
                        <Text style={styles.groupTitle}>{g.name}</Text>
                        <Text style={styles.groupCount}>{g.items.length} trường</Text>
                      </View>
                      {g.items.map(renderField)}
                    </View>
                  ))}
                  <TouchableOpacity
                    style={[styles.saveButton, (saving || planLoading) && { opacity: 0.6 }]}
                    onPress={onSubmit}
                    disabled={saving || planLoading || tabFields.length === 0}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="save" size={20} color="#FFFFFF" />
                    )}
                    <Text style={styles.saveButtonText}>{saving ? 'Đang lưu…' : 'Lưu thông tin'}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Chọn kế hoạch */}
      <Modal visible={planOpen} transparent animationType="fade" onRequestClose={() => setPlanOpen(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlanOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Kế hoạch nhập hồ sơ</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {plans.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.sheetItem, p.id === planId && styles.sheetItemActive]}
                  onPress={() => onPlanChange(p.id)}
                >
                  <Text style={styles.sheetItemText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Thông báo trường thông tin lỗi */}
      <Modal visible={!!issues} transparent animationType="fade" onRequestClose={() => setIssues(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIssues(null)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Thông báo</Text>
            <ScrollView style={{ maxHeight: 360, paddingHorizontal: 16 }}>
              {(issues ?? []).map((it) => (
                <Text key={it.id} style={styles.issueText}>
                  Trường thông tin {it.message}: <Text style={{ fontWeight: '700' }}>{it.label}</Text>
                </Text>
              ))}
            </ScrollView>
            <TouchableOpacity style={[styles.saveButton, { margin: 12 }]} onPress={() => setIssues(null)}>
              <Text style={styles.saveButtonText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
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
  body: { flex: 1, padding: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  studentCard: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 84, height: 112, borderRadius: 8 },
  avatarEmpty: { backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1E40AF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  studentName: { fontSize: 16, fontWeight: '700', color: '#1E40AF', marginBottom: 4 },
  infoRow: { flexDirection: 'row', paddingVertical: 1 },
  infoLabel: { width: 90, fontSize: 12, color: '#6B7280' },
  infoValue: { flex: 1, fontSize: 12, color: '#111827', fontWeight: '500' },
  fieldLabel: { fontSize: 12, color: '#374151', fontWeight: '600', marginBottom: 6 },
  fieldWrap: { marginBottom: 12 },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  selectText: { flex: 1, fontSize: 14, color: '#111827' },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  inputError: { borderColor: '#DC2626' },
  inputReadonly: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  confirmStatus: { fontSize: 11, color: '#059669', marginTop: 4, fontStyle: 'italic' },
  tabBar: { marginBottom: 12, flexGrow: 0 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  tabActive: { backgroundColor: '#1E40AF', borderColor: '#1E40AF' },
  tabText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF' },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  groupTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1E40AF', marginLeft: 6 },
  groupCount: { fontSize: 11, color: '#6B7280' },
  fileBox: { borderWidth: 1, borderColor: '#E5E7EB', borderStyle: 'dashed', borderRadius: 8, padding: 10 },
  fileRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  fileName: { fontSize: 13, color: '#1E40AF', marginLeft: 6 },
  fileError: { fontSize: 12, color: '#DC2626', marginBottom: 4 },
  attachBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  attachText: { color: '#1E40AF', fontWeight: '600', marginLeft: 6, fontSize: 13 },
  mutedNote: { fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 4,
  },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15, marginLeft: 6 },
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
  emptyBox: { backgroundColor: '#FFFFFF', padding: 28, alignItems: 'center', borderRadius: 12 },
  emptyText: { color: '#9CA3AF', fontSize: 14, marginTop: 8, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 8 },
  sheetTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', paddingHorizontal: 16, paddingVertical: 10 },
  sheetItem: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  sheetItemActive: { backgroundColor: '#EFF6FF' },
  sheetItemText: { fontSize: 14, color: '#111827' },
  issueText: { fontSize: 13, color: '#111827', paddingVertical: 4 },
}));

export default ProfileDetailScreen;
