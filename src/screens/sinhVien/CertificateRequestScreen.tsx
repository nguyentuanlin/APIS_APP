/**
 * Xin giấy xác nhận (Hệ thống một cửa sinh viên) — tương ứng /congsinhvien/thutuchanhchinh/xinxacnhan
 * (IUNEW-SinhVien xinxacnhan-client.tsx, request-cards.tsx, request-form-modal.tsx, message-thread.tsx).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import certificateRequestService, {
  type ChoXuLyItem,
  type DanhGiaLevel,
  type DaXuLyItem,
  type DichVuItem,
  type FormInfo,
  type Overview,
  type PhanLoaiItem,
  type TinNhanItem,
} from '../../services/sinhVien/certificateRequestService';

const TAB_DICHVU = '__dichvu';
const TAB_DAGUI = '__dagui';

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')} đ`;

type FormTarget = {
  danhMucId: string;
  requestId: string;
  title: string;
  initialNhanXet: string;
};

/** Luồng trao đổi dưới mỗi thẻ — tải khi mở */
const MessageThread = ({ threadId }: { threadId: string }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<TinNhanItem[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMessages(await certificateRequestService.getTinNhan(threadId));
    } catch (e) {
      setMessages([]);
      Alert.alert('Thông báo', errMsg(e, 'Không tải được nội dung trao đổi.'));
    } finally {
      setLoading(false);
    }
  }, [threadId]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && messages === null) void load();
  };

  const send = () => {
    const content = text.trim();
    if (!content) {
      Alert.alert('Thông báo', 'Vui lòng nhập nội dung trao đổi.');
      return;
    }
    Alert.alert('Xác nhận', 'Gửi nội dung trao đổi này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Gửi',
        onPress: async () => {
          setBusy(true);
          try {
            const r = await certificateRequestService.addTinNhan(threadId, content);
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Gửi trao đổi không thành công.');
              return;
            }
            setText('');
            await load();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Gửi trao đổi không thành công.'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const remove = (id: string) => {
    Alert.alert('Xác nhận', 'Bạn có chắc chắn xóa nội dung trao đổi này không?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            const r = await certificateRequestService.deleteTinNhan(id);
            if (r.success) Alert.alert('Thông báo', 'Xóa dữ liệu thành công!');
            else Alert.alert('Thông báo', r.message || 'Xóa dữ liệu không thành công.');
            await load();
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Xóa dữ liệu không thành công.'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.thread}>
      <TouchableOpacity style={styles.threadToggle} onPress={toggle}>
        <MaterialIcons name="forum" size={16} color="#1E40AF" />
        <Text style={styles.threadToggleText}>
          Trao đổi{messages ? ` (${messages.length})` : ''}
        </Text>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={20} color="#1E40AF" />
      </TouchableOpacity>
      {open ? (
        loading ? (
          <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 8 }} />
        ) : (
          <View>
            {(messages ?? []).length === 0 ? (
              <Text style={styles.mutedNote}>Chưa có nội dung trao đổi.</Text>
            ) : (
              (messages ?? []).map((m) => (
                <View key={m.id} style={[styles.msg, m.side === 'sv' ? styles.msgSv : styles.msgGv]}>
                  <View style={styles.msgHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.msgAccount} numberOfLines={1}>
                        {m.account || m.fullName}
                      </Text>
                      {m.fullName && m.account ? (
                        <Text style={styles.msgName} numberOfLines={1}>
                          {m.fullName}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity onPress={() => remove(m.id)} disabled={busy} style={{ padding: 4 }}>
                      <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.msgContent}>{m.content}</Text>
                  <Text style={styles.msgDate}>{m.date}</Text>
                </View>
              ))
            )}
            <View style={styles.msgInputRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={text}
                onChangeText={setText}
                placeholder="Nhập thông tin"
                placeholderTextColor="#9CA3AF"
                editable={!busy}
                multiline
              />
              <TouchableOpacity style={styles.sendBtn} onPress={send} disabled={busy}>
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="send" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        )
      ) : null}
    </View>
  );
};

/** Chấm sao 1–5 (mức đánh giá = danh mục có MA = số sao) */
const StarRating = ({ item, levels }: { item: DaXuLyItem; levels: DanhGiaLevel[] }) => {
  const parsed = parseInt(item.ratingMa, 10);
  const [value, setValue] = useState(Number.isFinite(parsed) ? parsed : 0);
  const [saving, setSaving] = useState(false);

  const rate = (n: number) => {
    const level = levels.find((l) => l.ma === String(n));
    if (!level) {
      Alert.alert('Thông báo', 'Chưa có mức đánh giá tương ứng trong danh mục của trường.');
      return;
    }
    Alert.alert('Xác nhận', `Đánh giá ${n} sao${level.ten ? ` – ${level.ten}` : ''}?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Đánh giá',
        onPress: async () => {
          const prev = value;
          setValue(n);
          setSaving(true);
          try {
            const r = await certificateRequestService.saveDanhGia(item.requestId, level.id);
            if (!r.success) {
              setValue(prev);
              Alert.alert('Thông báo', r.message || 'Lưu đánh giá không thành công.');
            }
          } catch (e) {
            setValue(prev);
            Alert.alert('Lỗi', errMsg(e, 'Lưu đánh giá không thành công.'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => rate(n)} disabled={saving || !item.requestId} style={{ padding: 2 }}>
          <MaterialIcons name={n <= value ? 'star' : 'star-border'} size={26} color="#F97316" />
        </TouchableOpacity>
      ))}
      <Text style={styles.starText}>{value} trên 5</Text>
    </View>
  );
};

const CertificateRequestScreen = () => {
  const navigation = useNavigation();

  const [phanLoai, setPhanLoai] = useState<PhanLoaiItem[]>([]);
  const [phanLoaiId, setPhanLoaiId] = useState('');
  const [phanLoaiOpen, setPhanLoaiOpen] = useState(false);
  const [levels, setLevels] = useState<DanhGiaLevel[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [tab, setTab] = useState<string>(TAB_DICHVU);
  const [tabItems, setTabItems] = useState<DaXuLyItem[]>([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState('');

  // Hộp gửi thông tin
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [formInfo, setFormInfo] = useState<FormInfo | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [nhanXet, setNhanXet] = useState('');
  const [saving, setSaving] = useState(false);

  const tabSeq = useRef(0);

  const loadOverview = useCallback(async (pl: string) => {
    try {
      const o = await certificateRequestService.getOverview(pl);
      setOverview(o);
      setError(o.message ?? null);
    } catch (e) {
      setError(errMsg(e, 'Không tải được dữ liệu.'));
    }
  }, []);

  const loadTab = useCallback(async (pl: string, tinhTrangId: string) => {
    const seq = ++tabSeq.current;
    setTabLoading(true);
    setTabError(null);
    try {
      const items = await certificateRequestService.getTheoTinhTrang(pl, tinhTrangId);
      if (seq === tabSeq.current) setTabItems(items);
    } catch (e) {
      if (seq === tabSeq.current) {
        setTabItems([]);
        setTabError(errMsg(e, 'Không tải được danh sách.'));
      }
    } finally {
      if (seq === tabSeq.current) setTabLoading(false);
    }
  }, []);

  const init = useCallback(async () => {
    try {
      const [pl, lv] = await Promise.all([
        certificateRequestService.getPhanLoai(),
        certificateRequestService.getDanhGiaLevels().catch(() => [] as DanhGiaLevel[]),
      ]);
      setPhanLoai(pl.items);
      setLevels(lv);
      const cur = phanLoaiId || pl.defaultId;
      setPhanLoaiId(cur);
      await loadOverview(cur);
      if (tab !== TAB_DICHVU && tab !== TAB_DAGUI) await loadTab(cur, tab);
    } catch (e) {
      setError(errMsg(e, 'Không tải được danh sách phân loại.'));
    }
  }, [loadOverview, loadTab, phanLoaiId, tab]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await init();
      setLoading(false);
    })();
    // chỉ tải lần đầu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await init();
    setRefreshing(false);
  };

  const changePhanLoai = async (id: string) => {
    setPhanLoaiOpen(false);
    setPhanLoaiId(id);
    setTab(TAB_DICHVU);
    setLoading(true);
    await loadOverview(id);
    setLoading(false);
  };

  const selectTab = (id: string) => {
    setTab(id);
    if (id !== TAB_DICHVU && id !== TAB_DAGUI) void loadTab(phanLoaiId, id);
  };

  // ===================== Hộp gửi thông tin =====================

  const openForm = async (t: FormTarget) => {
    setTarget(t);
    setFormInfo(null);
    setFormError(null);
    setNhanXet(t.initialNhanXet);
    setFormLoading(true);
    try {
      const info = await certificateRequestService.getFormInfo(phanLoaiId, t.danhMucId);
      setFormInfo(info);
      setValues(Object.fromEntries(info.fields.map((f) => [f.id, f.value])));
    } catch (e) {
      setFormError(errMsg(e, 'Không tải được thông tin.'));
    } finally {
      setFormLoading(false);
    }
  };

  const openService = (dv: DichVuItem) =>
    void openForm({ danhMucId: dv.id, requestId: '', title: dv.ten, initialNhanXet: '' });

  const editPending = (it: ChoXuLyItem) =>
    void openForm({ danhMucId: it.danhMucId, requestId: it.id, title: it.danhMucTen, initialNhanXet: it.nhanXet });

  const saveForm = () => {
    if (!target || !formInfo || saving) return;
    if (formInfo.showNhanXet && !nhanXet.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập Nội dung.');
      return;
    }
    Alert.alert('Xác nhận', 'Bạn có chắc chắn gửi thông tin này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Gửi thông tin',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await certificateRequestService.saveYeuCau({
              phanLoaiId,
              danhMucId: target.danhMucId,
              requestId: target.requestId,
              nhanXet,
              fields: formInfo.fields.map((f) => ({ id: f.id, value: values[f.id] ?? '' })),
            });
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Gửi thông tin không thành công.');
              return;
            }
            let msg = r.isNew ? 'Thêm mới thành công!' : 'Cập nhật thành công!';
            if (r.fieldErrors) {
              msg += `\nCó ${r.fieldErrors} thông tin chưa lưu được${r.message ? `: ${r.message}` : '.'}`;
            }
            Alert.alert('Thông báo', msg);
            setTarget(null);
            setTab(TAB_DAGUI);
            await loadOverview(phanLoaiId);
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Gửi thông tin không thành công.'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const deletePending = (it: ChoXuLyItem) => {
    if (busyId) return;
    Alert.alert('Xác nhận', 'Bạn có chắc chắn xóa dữ liệu không?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setBusyId(it.id);
          try {
            const r = await certificateRequestService.deleteYeuCau(phanLoaiId, it.id);
            if (r.success) Alert.alert('Thông báo', 'Xóa dữ liệu thành công!');
            else Alert.alert('Thông báo', r.message || 'Xóa dữ liệu không thành công.');
            await loadOverview(phanLoaiId);
          } catch (e) {
            Alert.alert('Lỗi', errMsg(e, 'Xóa dữ liệu không thành công.'));
          } finally {
            setBusyId('');
          }
        },
      },
    ]);
  };

  // ===================== Giao diện =====================

  const pendingCount = overview?.choXuLy.length ?? 0;
  const tabs: { id: string; label: string; count: number | null }[] = [
    { id: TAB_DICHVU, label: 'Các dịch vụ', count: overview?.dichVu.length ?? null },
    { id: TAB_DAGUI, label: 'Thông tin đã gửi', count: pendingCount },
    ...(overview?.tinhTrang ?? []).map((t) => ({ id: t.id, label: t.ten, count: t.count })),
  ];
  const currentPhanLoai = phanLoai.find((p) => p.id === phanLoaiId);

  const renderInfo = (icon: React.ComponentProps<typeof MaterialIcons>['name'], label: string, value: string) => (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={15} color="#6B7280" />
      <Text style={styles.infoText}>
        <Text style={{ color: '#6B7280' }}>{label} </Text>
        {value || '—'}
      </Text>
    </View>
  );

  const renderBody = () => {
    if (!overview) return null;
    if (tab === TAB_DICHVU) {
      if (overview.dichVuError) return <Text style={styles.errorInline}>{overview.dichVuError}</Text>;
      if (overview.dichVu.length === 0) {
        return (
          <View style={styles.emptyBox}>
            <MaterialIcons name="apps" size={44} color="#9CA3AF" />
            <Text style={styles.emptyText}>Chưa có dịch vụ</Text>
          </View>
        );
      }
      return (
        <View style={styles.grid}>
          {overview.dichVu.map((dv) => (
            <TouchableOpacity key={dv.id} style={styles.serviceWrap} onPress={() => openService(dv)}>
              <View style={styles.serviceCard}>
                {dv.imageUrl ? (
                  <Image source={{ uri: dv.imageUrl }} style={styles.serviceImg} resizeMode="contain" />
                ) : (
                  <View style={[styles.serviceImg, styles.serviceImgEmpty]}>
                    <MaterialIcons name="description" size={32} color="#93C5FD" />
                  </View>
                )}
                <Text style={styles.serviceName} numberOfLines={3}>
                  {dv.ten}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      );
    }
    if (tab === TAB_DAGUI) {
      if (overview.choXuLyError) return <Text style={styles.errorInline}>{overview.choXuLyError}</Text>;
      if (overview.choXuLy.length === 0) {
        return (
          <View style={styles.emptyBox}>
            <MaterialIcons name="outbox" size={44} color="#9CA3AF" />
            <Text style={styles.emptyText}>Chưa có thông tin đã gửi</Text>
          </View>
        );
      }
      return overview.choXuLy.map((it) => (
        <View key={it.id} style={styles.card}>
          <View style={styles.cardHead}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => editPending(it)} disabled={busyId === it.id}>
              <Text style={styles.cardTitle}>{it.danhMucTen}</Text>
              <Text style={styles.editHint}>Chạm để sửa thông tin</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deletePending(it)} disabled={busyId === it.id} style={{ padding: 4 }}>
              {busyId === it.id ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <MaterialIcons name="delete-outline" size={22} color="#DC2626" />
              )}
            </TouchableOpacity>
          </View>
          {it.soTien !== null ? renderInfo('payments', 'Số tiền:', formatVnd(it.soTien)) : null}
          {renderInfo('event', 'Thời gian:', it.ngay)}
          {renderInfo('edit-note', 'Mô tả:', it.nhanXet)}
          <MessageThread threadId={it.id} />
        </View>
      ));
    }
    if (tabLoading) return <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 32 }} />;
    if (tabError) return <Text style={styles.errorInline}>{tabError}</Text>;
    if (tabItems.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <MaterialIcons name="inbox" size={44} color="#9CA3AF" />
          <Text style={styles.emptyText}>Không có yêu cầu</Text>
        </View>
      );
    }
    return tabItems.map((it) => (
      <View key={it.id} style={styles.card}>
        <Text style={styles.cardTitle}>{it.danhMucTen}</Text>
        {it.soTien !== null ? renderInfo('payments', 'Số tiền:', formatVnd(it.soTien)) : null}
        {renderInfo('event', 'Thời gian:', it.ngay)}
        {renderInfo('edit-note', 'Mô tả:', it.nhanXet)}
        <StarRating item={it} levels={levels} />
        <MessageThread threadId={it.id} />
      </View>
    ));
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Xin giấy xác nhận
          </Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Hệ thống một cửa sinh viên</Text>
          <Text style={styles.heroSub}>Chọn dịch vụ → điền và gửi yêu cầu → theo dõi và đánh giá</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{overview?.dichVu.length ?? 0}</Text>
              <Text style={styles.heroStatLabel}>Dịch vụ hiện có</Text>
            </View>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{pendingCount}</Text>
              <Text style={styles.heroStatLabel}>Yêu cầu đã gửi</Text>
            </View>
          </View>
        </View>

        <Text style={styles.fieldLabel}>Phân loại dịch vụ</Text>
        <TouchableOpacity style={styles.selectBox} onPress={() => setPhanLoaiOpen(true)} disabled={phanLoai.length === 0}>
          <Text style={[styles.selectText, !currentPhanLoai && { color: '#9CA3AF' }]} numberOfLines={1}>
            {currentPhanLoai ? currentPhanLoai.ten : phanLoai.length > 0 ? 'Chọn phân loại' : '-- Không tìm thấy dữ liệu! --'}
          </Text>
          <MaterialIcons name="arrow-drop-down" size={24} color="#6B7280" />
        </TouchableOpacity>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar}>
          {tabs.map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tab, tab === t.id && styles.tabActive]}
              onPress={() => selectTab(t.id)}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]} numberOfLines={1}>
                {t.label}
                {t.count != null ? ` (${t.count})` : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} /> : renderBody()}
      </ScrollView>

      {/* Chọn phân loại */}
      <Modal visible={phanLoaiOpen} transparent animationType="fade" onRequestClose={() => setPhanLoaiOpen(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPhanLoaiOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Phân loại dịch vụ</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {[{ id: '', ten: 'Chọn phân loại' }, ...phanLoai].map((p) => (
                <TouchableOpacity
                  key={p.id || '__all'}
                  style={[styles.sheetItem, p.id === phanLoaiId && styles.sheetItemActive]}
                  onPress={() => void changePhanLoai(p.id)}
                >
                  <Text style={styles.sheetItemText}>{p.ten}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Hộp gửi thông tin */}
      <Modal visible={!!target} animationType="slide" onRequestClose={() => setTarget(null)}>
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
          <LinearGradient colors={['#3B82F6', '#1E40AF']}>
            <View style={styles.header}>
              <TouchableOpacity onPress={() => setTarget(null)} style={styles.backButton}>
                <MaterialIcons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {target?.title || 'Giấy tờ'}
              </Text>
              <View style={styles.backButton} />
            </View>
          </LinearGradient>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
              {formLoading ? (
                <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 40 }} />
              ) : formError ? (
                <View style={styles.errorBox}>
                  <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : formInfo ? (
                <View style={styles.card}>
                  {formInfo.fields.map((f) => (
                    <View key={f.id} style={{ marginBottom: 12 }}>
                      <Text style={styles.fieldLabel}>{f.ten}</Text>
                      <TextInput
                        style={styles.input}
                        value={values[f.id] ?? ''}
                        onChangeText={(v) => setValues((p) => ({ ...p, [f.id]: v }))}
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                  ))}
                  {formInfo.showNhanXet ? (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={styles.fieldLabel}>
                        Nội dung <Text style={{ color: '#DC2626' }}>*</Text>
                      </Text>
                      <TextInput
                        style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
                        value={nhanXet}
                        onChangeText={setNhanXet}
                        multiline
                        placeholder="Nhập nội dung…"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                  ) : null}
                  {formInfo.fields.length === 0 && !formInfo.showNhanXet ? (
                    <Text style={styles.mutedNote}>Dịch vụ này không cần nhập thêm thông tin.</Text>
                  ) : null}
                  <TouchableOpacity
                    style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
                    onPress={saveForm}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="send" size={18} color="#FFFFFF" />
                    )}
                    <Text style={styles.primaryBtnText}>Gửi thông tin</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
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
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
  body: { flex: 1, padding: 12 },
  hero: { backgroundColor: '#1E40AF', borderRadius: 12, padding: 16, marginBottom: 14 },
  heroTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 4 },
  heroStats: { flexDirection: 'row', marginTop: 12 },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10, padding: 10, marginRight: 8 },
  heroStatValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 },
  fieldLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600', marginBottom: 6 },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  serviceWrap: { width: '50%', paddingHorizontal: 4, marginBottom: 8 },
  serviceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    minHeight: 150,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  serviceImg: { width: '100%', height: 70, borderRadius: 8, marginBottom: 8 },
  serviceImgEmpty: { backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  serviceName: { fontSize: 13, fontWeight: '700', color: '#1E3A8A', textAlign: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF', marginBottom: 6 },
  editHint: { fontSize: 11, color: '#9CA3AF', marginTop: -4, marginBottom: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 2 },
  infoText: { fontSize: 13, color: '#111827', marginLeft: 6, flex: 1 },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: 8,
    paddingTop: 8,
  },
  starText: { fontSize: 13, color: '#6B7280', marginLeft: 8 },
  thread: { borderTopWidth: 1, borderTopColor: '#F3F4F6', marginTop: 8, paddingTop: 6 },
  threadToggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  threadToggleText: { color: '#1E40AF', fontWeight: '600', fontSize: 13, marginLeft: 6, flex: 1 },
  msg: { borderRadius: 10, padding: 10, marginTop: 6, maxWidth: '92%' },
  msgSv: { backgroundColor: '#F3F4F6', alignSelf: 'flex-start' },
  msgGv: { backgroundColor: '#DBEAFE', alignSelf: 'flex-end' },
  msgHead: { flexDirection: 'row', alignItems: 'center' },
  msgAccount: { fontSize: 12, fontWeight: '700', color: '#111827' },
  msgName: { fontSize: 11, color: '#6B7280' },
  msgContent: { fontSize: 13, color: '#111827', marginTop: 4 },
  msgDate: { fontSize: 10, color: '#6B7280', marginTop: 4 },
  msgInputRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  sendBtn: {
    marginLeft: 8,
    backgroundColor: '#1E40AF',
    width: 42,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E40AF',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 6 },
  mutedNote: { fontSize: 13, color: '#6B7280', fontStyle: 'italic', marginVertical: 6 },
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
  errorInline: { color: '#991B1B', fontSize: 13, textAlign: 'center', marginVertical: 24 },
  emptyBox: { backgroundColor: '#FFFFFF', padding: 32, alignItems: 'center', borderRadius: 12 },
  emptyText: { color: '#9CA3AF', fontSize: 14, marginTop: 8, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 8 },
  sheetTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', paddingHorizontal: 16, paddingVertical: 10 },
  sheetItem: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  sheetItemActive: { backgroundColor: '#EFF6FF' },
  sheetItemText: { fontSize: 14, color: '#111827' },
});

export default CertificateRequestScreen;
