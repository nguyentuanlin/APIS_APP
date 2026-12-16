/**
 * Đăng ký mua / tham gia đồng phục - bảo hiểm — tương ứng trang web
 * /congsinhvien/tinhhinhhocphi/dongphuc (IUNEW-SinhVien dongphuc/_components/dongphuc-client.tsx).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import StudentHeader from '../../components/StudentHeader';
import uniformRegistrationService, {
  DotDangKy,
  KetQuaDangKy,
  MatHang,
  moneyOf,
} from '../../services/sinhVien/uniformRegistrationService';
import { errorText, formatMoney } from '../../services/sinhVien/financeMhClient';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

/** Số lượng phải là số nguyên dương (1.5 / 0 / rỗng → null) */
const parseSoLuong = (raw: string | undefined): number | null => {
  const v = (raw ?? '1').trim();
  return /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : null;
};

const UniformRegistrationScreen = () => {
  useTheme();
  const navigation = useNavigation();

  const [dotList, setDotList] = useState<DotDangKy[]>([]);
  const [dotId, setDotId] = useState('');
  const [loadingDot, setLoadingDot] = useState(true);
  const [errorDot, setErrorDot] = useState<string | null>(null);
  const [dotPickerOpen, setDotPickerOpen] = useState(false);

  const [matHang, setMatHang] = useState<MatHang[]>([]);
  const [loadingMH, setLoadingMH] = useState(false);
  const [errorMH, setErrorMH] = useState<string | null>(null);
  const [soLuongMap, setSoLuongMap] = useState<Record<string, string>>({});

  const [ketQua, setKetQua] = useState<KetQuaDangKy[]>([]);
  const [loadingKQ, setLoadingKQ] = useState(false);
  const [errorKQ, setErrorKQ] = useState<string | null>(null);
  const [selectedKQ, setSelectedKQ] = useState<Set<string>>(new Set());

  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [khongMuaRow, setKhongMuaRow] = useState<MatHang | null>(null);
  const [lyDo, setLyDo] = useState('');
  const [minhChung, setMinhChung] = useState('');

  const dot = dotList.find((d) => d.id === dotId);
  /** "Mô tả loại đăng ký" — dùng cho chữ động (tham gia / mua / …) */
  const moTaLoai = dot?.moTa || 'tham gia';

  const loadDot = useCallback(async () => {
    setErrorDot(null);
    try {
      const list = await uniformRegistrationService.getDotDangKy();
      setDotList(list);
      setDotId((cur) => (list.some((d) => d.id === cur) ? cur : list[0]?.id ?? ''));
    } catch (e) {
      setErrorDot(errorText(e, 'Không lấy được danh sách đợt đăng ký.'));
    }
  }, []);

  const loadMatHang = useCallback(async (id: string) => {
    if (!id) {
      setMatHang([]);
      setErrorMH(null);
      return;
    }
    setLoadingMH(true);
    try {
      const items = await uniformRegistrationService.getMatHang(id);
      setMatHang(items);
      setErrorMH(null);
      const sl: Record<string, string> = {};
      items.forEach((r) => (sl[r.id] = '1'));
      setSoLuongMap(sl);
    } catch (e) {
      setMatHang([]);
      setErrorMH(errorText(e, 'Không lấy được danh sách mặt hàng đăng ký.'));
    } finally {
      setLoadingMH(false);
    }
  }, []);

  const loadKetQua = useCallback(async (id: string) => {
    if (!id) {
      setKetQua([]);
      setErrorKQ(null);
      return;
    }
    setLoadingKQ(true);
    setSelectedKQ(new Set());
    try {
      setKetQua(await uniformRegistrationService.getKetQua(id));
      setErrorKQ(null);
    } catch (e) {
      setKetQua([]);
      setErrorKQ(errorText(e, 'Không lấy được kết quả đã đăng ký.'));
    } finally {
      setLoadingKQ(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoadingDot(true);
      await loadDot();
      setLoadingDot(false);
    })();
  }, [loadDot]);

  // Tự tải khi đổi đợt
  useEffect(() => {
    void loadMatHang(dotId);
    void loadKetQua(dotId);
  }, [dotId, loadMatHang, loadKetQua]);

  const reloadAll = async () => {
    await Promise.all([loadMatHang(dotId), loadKetQua(dotId)]);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDot();
    await reloadAll();
    setRefreshing(false);
  };

  /** Trạng thái đã chọn của mặt hàng (khớp theo tên khoản thu trong kết quả) */
  const trangThaiOf = (row: MatHang): 'DANG_KY' | 'KHONG' | null => {
    const kq = ketQua.find((k) => k.tenKhoanThu === row.tenKhoanThu);
    if (!kq || !kq.tinhTrangCode) return null;
    return kq.tinhTrangCode === 'DANG_KY' ? 'DANG_KY' : 'KHONG';
  };

  const doiSoLuong = (row: MatHang, delta: number) =>
    setSoLuongMap((m) => {
      const cur = parseSoLuong(m[row.id]) ?? 1;
      return { ...m, [row.id]: String(Math.max(1, cur + delta)) };
    });

  const onMua = (row: MatHang) => {
    const sl = parseSoLuong(soLuongMap[row.id]);
    if (sl === null) {
      Alert.alert('Thông báo', 'Số lượng phải là số nguyên dương (1, 2, 3…)');
      return;
    }
    Alert.alert(
      `Xác nhận ${moTaLoai}`,
      `Bạn đã chọn ${moTaLoai}: ${row.tenKhoanThu}\nSố lượng: ${sl} · Đơn giá: ${formatMoney(
        moneyOf(row.donGia),
      )} đ\nThành tiền: ${formatMoney(moneyOf(row.donGia) * sl)} đ\n\nLưu ý: Nếu bạn bấm Đồng ý, hệ thống sẽ phát sinh khoản phí phải đóng tương ứng.`,
      [
        { text: 'Đóng', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            setSaving(true);
            try {
              const r = await uniformRegistrationService.xacNhanMua({
                dotId,
                khoanThuId: row.khoanThuId,
                matHangId: row.id,
                soLuong: sl,
              });
              if (!r.success) {
                Alert.alert('Thông báo', r.message || `Xác nhận ${moTaLoai} không thành công`);
                return;
              }
              Alert.alert('Thành công', `Xác nhận ${moTaLoai} thành công`);
              await reloadAll();
            } catch (e) {
              Alert.alert('Lỗi', errorText(e, `Xác nhận ${moTaLoai} không thành công`));
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const openKhongMua = (row: MatHang) => {
    setKhongMuaRow(row);
    setLyDo('');
    setMinhChung('');
  };

  const submitKhongMua = () => {
    const row = khongMuaRow;
    if (!row) return;
    if (!lyDo.trim()) {
      Alert.alert('Thông báo', `Vui lòng nhập lý do không ${moTaLoai}`);
      return;
    }
    Alert.alert('Xác nhận', `Xác nhận không ${moTaLoai}: ${row.tenKhoanThu}?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Đồng ý',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await uniformRegistrationService.xacNhanKhongMua({
              dotId,
              khoanThuId: row.khoanThuId,
              lyDo: lyDo.trim(),
              minhChung: minhChung.trim(),
            });
            if (!r.success) {
              Alert.alert('Thông báo', r.message || `Xác nhận không ${moTaLoai} không thành công`);
              return;
            }
            setKhongMuaRow(null);
            Alert.alert('Thành công', `Xác nhận không ${moTaLoai} thành công`);
            await reloadAll();
          } catch (e) {
            Alert.alert('Lỗi', errorText(e, `Xác nhận không ${moTaLoai} không thành công`));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const toggleKQ = (id: string) =>
    setSelectedKQ((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allKQ = ketQua.length > 0 && ketQua.every((r) => selectedKQ.has(r.id));
  const toggleAllKQ = () => setSelectedKQ(allKQ ? new Set() : new Set(ketQua.map((r) => r.id)));

  const bulkHuy = () => {
    if (selectedKQ.size === 0) {
      Alert.alert('Thông báo', 'Vui lòng chọn ít nhất 1 bản ghi để hủy');
      return;
    }
    const ids = Array.from(selectedKQ);
    Alert.alert('Hủy đăng ký', `Hủy đăng ký ${ids.length} bản ghi?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Hủy đăng ký',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          let ok = 0;
          let fail = 0;
          let firstErr = '';
          for (const id of ids) {
            try {
              const r = await uniformRegistrationService.huyDangKy(id, dotId);
              if (r.success) ok++;
              else {
                fail++;
                if (!firstErr) firstErr = r.message || '';
              }
            } catch (e) {
              fail++;
              if (!firstErr) firstErr = errorText(e, '');
            }
          }
          setSaving(false);
          const lines: string[] = [];
          if (ok > 0) lines.push(`Đã hủy ${ok}/${ok + fail} bản ghi.`);
          if (fail > 0) lines.push(`${fail} bản ghi hủy không thành công${firstErr ? `: ${firstErr}` : ''}`);
          Alert.alert(fail > 0 ? 'Thông báo' : 'Thành công', lines.join('\n'));
          await reloadAll();
        },
      },
    ]);
  };

  const tongDaDangKy = useMemo(
    () => ketQua.reduce((sum, r) => sum + (r.tinhTrangCode === 'DANG_KY' ? moneyOf(r.soTienPhaiNop) : 0), 0),
    [ketQua],
  );

  // ================== Giao diện ==================
  const renderMatHang = () => {
    if (loadingMH) return <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />;
    if (!dotId) return <Empty icon="search" text="Vui lòng chọn đợt đăng ký" />;
    if (errorMH) return <Empty icon="error-outline" color="#DC2626" title="Không tải được danh sách mặt hàng" text={errorMH} />;
    if (matHang.length === 0) return <Empty icon="checkroom" text="Không tìm thấy mặt hàng đăng ký khả dụng trong đợt này" />;
    return matHang.map((r, i) => {
      const tt = trangThaiOf(r);
      const sl = parseSoLuong(soLuongMap[r.id]);
      return (
        <View key={r.id} style={styles.itemCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.itemTitle}>
                {i + 1}. {r.tenKhoanThu}
              </Text>
              {tt === 'DANG_KY' ? (
                <Text style={[styles.badge, styles.badgeOk]}>Đã đăng ký</Text>
              ) : tt === 'KHONG' ? (
                <Text style={[styles.badge, styles.badgeNo]}>Đã chọn không đăng ký</Text>
              ) : null}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.metaLabel}>Đơn giá</Text>
              <Text style={styles.metaValue}>{formatMoney(moneyOf(r.donGia))} đ</Text>
            </View>
          </View>
          <View style={[styles.rowBetween, { marginTop: 10 }]}>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => doiSoLuong(r, -1)}
                disabled={!((sl ?? 1) > 1)}
              >
                <MaterialIcons name="remove" size={18} color={(sl ?? 1) > 1 ? '#374151' : '#D1D5DB'} />
              </TouchableOpacity>
              <TextInput
                style={styles.stepInput}
                keyboardType="number-pad"
                value={soLuongMap[r.id] ?? '1'}
                onChangeText={(v) => setSoLuongMap((m) => ({ ...m, [r.id]: v.replace(/\D/g, '') }))}
              />
              <TouchableOpacity style={styles.stepBtn} onPress={() => doiSoLuong(r, 1)}>
                <MaterialIcons name="add" size={18} color="#374151" />
              </TouchableOpacity>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.metaLabel}>Thành tiền</Text>
              <Text style={styles.amount}>{sl === null ? '—' : `${formatMoney(moneyOf(r.donGia) * sl)} đ`}</Text>
            </View>
          </View>
          <View style={[styles.rowBetween, { marginTop: 10, gap: 8 }]}>
            <TouchableOpacity
              style={[styles.btn, styles.btnSuccess, saving && styles.disabled]}
              onPress={() => onMua(r)}
              disabled={saving}
            >
              <MaterialIcons name="check" size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>Đăng ký</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnOutlineDanger, saving && styles.disabled]}
              onPress={() => openKhongMua(r)}
              disabled={saving}
            >
              <MaterialIcons name="close" size={16} color="#DC2626" />
              <Text style={[styles.btnText, { color: '#DC2626' }]}>Không đăng ký</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    });
  };

  const renderKetQua = () => {
    if (!dotId) return null;
    if (loadingKQ) return <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 16 }} />;
    if (errorKQ) return <Empty icon="error-outline" color="#DC2626" title="Không tải được kết quả đã đăng ký" text={errorKQ} />;
    if (ketQua.length === 0) return <Empty icon="inbox" text="Chưa có bản ghi nào" />;
    return (
      <>
        <TouchableOpacity style={styles.selectAll} onPress={toggleAllKQ}>
          <MaterialIcons
            name={allKQ ? 'check-box' : 'check-box-outline-blank'}
            size={20}
            color={allKQ ? '#1E40AF' : '#9CA3AF'}
          />
          <Text style={styles.selectAllText}>Chọn tất cả</Text>
        </TouchableOpacity>
        {ketQua.map((r, i) => {
          const isDangKy = r.tinhTrangCode === 'DANG_KY';
          const on = selectedKQ.has(r.id);
          return (
            <TouchableOpacity
              key={r.id}
              style={[styles.kqRow, on && styles.kqRowActive]}
              onPress={() => toggleKQ(r.id)}
            >
              <MaterialIcons
                name={on ? 'check-box' : 'check-box-outline-blank'}
                size={20}
                color={on ? '#1E40AF' : '#9CA3AF'}
              />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.itemTitle}>
                  {i + 1}. {r.tenKhoanThu}
                </Text>
                {isDangKy ? (
                  <Text style={styles.metaLabel}>
                    SL {r.soLuong || '—'} × {formatMoney(moneyOf(r.donGia))} đ ={' '}
                    <Text style={styles.amountSmall}>{formatMoney(moneyOf(r.soTienPhaiNop))} đ</Text>
                  </Text>
                ) : r.lyDoKhongMua ? (
                  <Text style={styles.metaLabel}>Lý do: {r.lyDoKhongMua}</Text>
                ) : null}
              </View>
              {isDangKy ? (
                <Text style={[styles.badge, styles.badgeOk]}>Đăng ký</Text>
              ) : r.tinhTrangCode ? (
                <Text style={[styles.badge, styles.badgeNo]}>Không đăng ký</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
        {tongDaDangKy > 0 ? (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Tổng tiền đã đăng ký</Text>
            <Text style={styles.amount}>{formatMoney(tongDaDangKy)} đ</Text>
          </View>
        ) : null}
        <TouchableOpacity
          style={[styles.btn, styles.btnDanger, { marginTop: 10 }, (saving || selectedKQ.size === 0) && styles.disabled]}
          onPress={bulkHuy}
          disabled={saving || selectedKQ.size === 0}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <MaterialIcons name="delete-outline" size={18} color="#FFFFFF" />
          )}
          <Text style={styles.btnText}>
            Hủy đăng ký{selectedKQ.size > 0 ? ` (${selectedKQ.size})` : ''}
          </Text>
        </TouchableOpacity>
      </>
    );
  };

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Đồng phục - Bảo hiểm"
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={loadingDot || refreshing}
      />

      {loadingDot ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải đợt đăng ký…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Đợt đăng ký</Text>
            {errorDot ? (
              <Empty icon="error-outline" color="#DC2626" title="Không tải được đợt đăng ký" text={errorDot} />
            ) : dotList.length === 0 ? (
              <Empty icon="event-busy" text="Hiện chưa có đợt đăng ký nào dành cho bạn" />
            ) : (
              <>
                <TouchableOpacity style={styles.dropdownTrigger} onPress={() => setDotPickerOpen(true)}>
                  <MaterialIcons name="event-note" size={18} color="#1E40AF" />
                  <Text style={styles.dropdownText} numberOfLines={2}>
                    {dot ? dot.ten || dot.moTa || '(chưa có tên)' : 'Chọn đợt đăng ký'}
                  </Text>
                  <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
                </TouchableOpacity>
                {dot?.ghiChu ? <Text style={styles.hint}>{dot.ghiChu}</Text> : null}
              </>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin đăng ký</Text>
            {dotId ? <Text style={styles.subTitle}>{moTaLoai}</Text> : null}
            {renderMatHang()}
          </View>

          {dotId ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Kết quả đã đăng ký {moTaLoai}</Text>
              {renderKetQua()}
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Chọn đợt */}
      <Modal visible={dotPickerOpen} transparent animationType="fade" onRequestClose={() => setDotPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDotPickerOpen(false)} />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Chọn đợt đăng ký</Text>
            <FlatList
              data={dotList}
              keyExtractor={(d) => d.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    setDotPickerOpen(false);
                    setDotId(item.id);
                  }}
                >
                  <Text style={[styles.modalItemText, item.id === dotId && styles.modalItemActive]}>
                    {item.ten || item.moTa || '(chưa có tên)'}
                  </Text>
                  {item.id === dotId ? <MaterialIcons name="check" size={18} color="#1E40AF" /> : null}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
            />
          </View>
        </View>
      </Modal>

      {/* Xác nhận không mua */}
      <Modal visible={!!khongMuaRow} transparent animationType="slide" onRequestClose={() => setKhongMuaRow(null)}>
        <KeyboardAvoidingView style={styles.sheetBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={{ flex: 1, width: '100%' }} onPress={() => setKhongMuaRow(null)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Xác nhận không {moTaLoai}</Text>
              <TouchableOpacity onPress={() => setKhongMuaRow(null)}>
                <MaterialIcons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <Text style={styles.itemTitle}>{khongMuaRow?.tenKhoanThu}</Text>
            <Text style={styles.fieldLabel}>
              Mô tả lý do <Text style={{ color: '#DC2626' }}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
              multiline
              placeholder="Nhập lý do…"
              placeholderTextColor="#94A3B8"
              value={lyDo}
              onChangeText={setLyDo}
            />
            <Text style={styles.fieldLabel}>Minh chứng (đường dẫn file)</Text>
            <TextInput
              style={styles.input}
              placeholder="URL hoặc đường dẫn file minh chứng"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              value={minhChung}
              onChangeText={setMinhChung}
            />
            <TouchableOpacity
              style={[styles.btn, styles.btnSuccess, { marginTop: 16 }, saving && styles.disabled]}
              onPress={submitKhongMua}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialIcons name="check" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.btnText}>Đồng ý</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const Empty = ({
  icon,
  text,
  title,
  color = '#9CA3AF',
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  text: string;
  title?: string;
  color?: string;
}) => (
  <View style={styles.emptyBox}>
    <MaterialIcons name={icon} size={36} color={color} />
    {title ? <Text style={[styles.emptyTitle, { color }]}>{title}</Text> : null}
    <Text style={styles.emptyText}>{text}</Text>
  </View>
);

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
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 13 },
  body: { flex: 1, padding: 12 },
  section: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF', marginBottom: 8 },
  subTitle: { fontSize: 12, color: '#6B7280', marginBottom: 10, marginTop: -4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  dropdownText: { flex: 1, fontSize: 14, color: '#111827' },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 8, lineHeight: 17 },
  itemCard: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, marginBottom: 10 },
  itemTitle: { fontSize: 14, color: '#111827', fontWeight: '600' },
  metaLabel: { fontSize: 12, color: '#6B7280' },
  metaValue: { fontSize: 13, color: '#111827', fontWeight: '600' },
  amount: { fontSize: 15, color: '#EA580C', fontWeight: '700' },
  amountSmall: { color: '#EA580C', fontWeight: '700' },
  badge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  badgeOk: { backgroundColor: '#D1FAE5', color: '#047857' },
  badgeNo: { backgroundColor: '#FFE4E6', color: '#BE123C' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  stepInput: {
    width: 48,
    height: 36,
    textAlign: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#D1D5DB',
    fontSize: 14,
    color: '#111827',
    padding: 0,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  btnSuccess: { backgroundColor: '#059669' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnOutlineDanger: { borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FFFFFF' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.5 },
  selectAll: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  selectAllText: { marginLeft: 4, fontSize: 13, color: '#374151' },
  kqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    marginBottom: 6,
  },
  kqRowActive: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
    marginTop: 4,
  },
  totalLabel: { fontSize: 13, fontWeight: '700', color: '#111827' },
  emptyBox: { paddingVertical: 20, paddingHorizontal: 8, alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '600', marginTop: 8, textAlign: 'center' },
  emptyText: { color: '#6B7280', fontSize: 12, marginTop: 4, textAlign: 'center', lineHeight: 17 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  modalSheet: { backgroundColor: '#FFFFFF', borderRadius: 12, maxHeight: '70%', padding: 12 },
  modalTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', marginBottom: 8 },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  modalItemText: { flex: 1, fontSize: 14, color: '#111827' },
  modalItemActive: { color: '#1E40AF', fontWeight: '700' },
  modalSeparator: { height: 1, backgroundColor: '#F3F4F6' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sheetTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#1E40AF' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: '#111827',
  },
}));

export default UniformRegistrationScreen;
