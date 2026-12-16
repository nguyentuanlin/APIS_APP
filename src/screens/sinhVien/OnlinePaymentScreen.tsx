/**
 * Thanh toán trực tuyến (học phí) — tương ứng trang web /congsinhvien/thanhtoanonline
 * (IUNEW-SinhVien thanhtoanonline/_components/payment-client.tsx, chi-tiet-modal.tsx,
 * nop-truoc-modal.tsx). Toàn bộ gọi API + giữ kết quả vấn tin nằm ở onlinePaymentService.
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
  Alert,
  Modal,
  FlatList,
  TextInput,
  Image,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import * as WebBrowser from 'expo-web-browser';
import QRCode from 'react-native-qrcode-svg';
import StudentHeader from '../../components/StudentHeader';
import onlinePaymentService, {
  Bank,
  KhoanNopTruoc,
  MSG_CHON_KHOAN,
  MSG_CHON_NGAN_HANG,
  PaymentDetail,
  PaymentItem,
  PaymentVanTin,
  QRInfo,
  isQRBank,
} from '../../services/sinhVien/onlinePaymentService';
import { errorText, formatMoney } from '../../services/sinhVien/financeMhClient';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

type QRPayload = {
  code: string;
  qrData: string;
  soTien: number;
  studentCode: string;
  hoTen: string;
  info?: QRInfo;
};

const EMPTY_VANTIN: PaymentVanTin = { student: null, items: [] };

const onlyDigits = (v: string): number => {
  const d = v.replace(/\D/g, '');
  return d ? Number(d) : 0;
};

/** Ảnh QR trả về dạng base64 (PNG); một số ngân hàng có thể trả chuỗi VietQR (000201…) */
const isEmvString = (v: string) => /^0002\d{2}/.test(v.trim());
const toImageUri = (v: string) => {
  const t = v.trim();
  if (t.startsWith('data:')) return t.replace(/base64,\s+/, 'base64,');
  return `data:image/png;base64,${t.replace(/\s/g, '')}`;
};

const OnlinePaymentScreen = () => {
  useTheme();
  const navigation = useNavigation();

  const [banks, setBanks] = useState<Bank[]>([]);
  const [bankCode, setBankCode] = useState('');
  const [vanTin, setVanTin] = useState<PaymentVanTin>(EMPTY_VANTIN);
  const [khoanNopTruoc, setKhoanNopTruoc] = useState<KhoanNopTruoc[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  /** Dòng đã mở "Chi tiết": luôn chọn, không bỏ được (legacy) */
  const [locked, setLocked] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [loadingTable, setLoadingTable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [nopTruocOpen, setNopTruocOpen] = useState(false);
  const [chiTietParent, setChiTietParent] = useState<PaymentItem | null>(null);
  const [qr, setQr] = useState<QRPayload | null>(null);
  const [paid, setPaid] = useState(false);

  const items = vanTin.items;
  const hasRequired = items.some((it) => it.required);
  const selectedBank = banks.find((b) => b.code === bankCode);

  const applyVanTin = useCallback((d: PaymentVanTin) => {
    const c: Record<string, boolean> = {};
    const a: Record<string, number> = {};
    for (const it of d.items) {
      c[it.id] = true; // legacy: mặc định chọn tất cả
      a[it.id] = it.amount;
    }
    setVanTin(d);
    setChecked(c);
    setAmounts(a);
    setLocked(new Set());
  }, []);

  /** Legacy getList_tblThanhToan — vấn tin theo ngân hàng */
  // Ngân hàng của lần vấn tin mới nhất: kết quả về muộn của ngân hàng cũ thì bỏ (không ghi đè bảng)
  const latestBankRef = useRef('');
  const loadTable = useCallback(
    async (bank: string) => {
      if (!bank) return;
      latestBankRef.current = bank;
      setLoadingTable(true);
      try {
        const r = await onlinePaymentService.getVanTin(bank);
        if (latestBankRef.current !== bank) return;
        setLoadError(r.success ? null : r.message || 'Không lấy được đầy đủ thông tin thanh toán.');
        applyVanTin(r.data);
      } catch (e) {
        if (latestBankRef.current === bank) setLoadError(errorText(e, 'Không tải được thông tin thanh toán.'));
      } finally {
        if (latestBankRef.current === bank) setLoadingTable(false);
      }
    },
    [applyVanTin],
  );

  /** Legacy page_load: ngân hàng (chọn ngân hàng đầu) + khoản nộp trước + vấn tin */
  const bootstrap = useCallback(async () => {
    setLoadError(null);
    try {
      const [list, nopTruoc] = await Promise.all([
        onlinePaymentService.getBanks(),
        onlinePaymentService.getKhoanNopTruoc().catch(() => [] as KhoanNopTruoc[]),
      ]);
      setBanks(list);
      setKhoanNopTruoc(nopTruoc);
      const keep = list.some((b) => b.code === bankCode) ? bankCode : list[0]?.code ?? '';
      setBankCode(keep);
      if (keep) await loadTable(keep);
      else applyVanTin(EMPTY_VANTIN);
    } catch (e) {
      setLoadError(errorText(e, 'Không tải được danh sách ngân hàng thanh toán.'));
    }
  }, [bankCode, loadTable, applyVanTin]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await bootstrap();
      setLoading(false);
    })();
    // chỉ chạy khi mở màn
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await bootstrap();
    setRefreshing(false);
  };

  const onPickBank = (code: string) => {
    setBankPickerOpen(false);
    if (code === bankCode) return;
    setBankCode(code);
    void loadTable(code);
  };

  const isChecked = (it: PaymentItem) => it.required || locked.has(it.id) || !!checked[it.id];
  const amountOf = (it: PaymentItem) => amounts[it.id] ?? it.amount;

  const totalSelected = useMemo(
    () =>
      items.reduce(
        (sum, it) =>
          // khoản không cho sửa: số máy chủ (QR cũng gửi số này), không lấy tổng chi tiết đã cộng vào dòng cha
          sum + (it.required || locked.has(it.id) || checked[it.id] ? (it.editable ? amounts[it.id] ?? it.amount : it.amount) : 0),
        0,
      ),
    [items, checked, amounts, locked],
  );

  const selectableAll = items.filter((it) => !it.required && !locked.has(it.id));
  const allChecked = items.length > 0 && selectableAll.every((it) => checked[it.id]);
  const toggleAll = () => {
    const target = !allChecked;
    setChecked((prev) => {
      const next = { ...prev };
      for (const it of selectableAll) next[it.id] = target;
      return next;
    });
  };
  const toggleOne = (it: PaymentItem) => {
    if (it.required || locked.has(it.id)) return;
    setChecked((p) => ({ ...p, [it.id]: !p[it.id] }));
  };

  const selectedIds = () => items.filter(isChecked).map((it) => it.id);

  /** Tạo mã QR (XacNhanThanhToanDonHang + VanTinQRCode) — trả dữ liệu QR, lỗi thì báo và trả null */
  const runQR = async (
    input:
      | { mode: 'bulk'; items: { id: string; amount: number }[] }
      | { mode: 'chitiet'; parentId: string; childIds: string[]; checkedIds: string[] },
  ): Promise<QRPayload | null> => {
    setSubmitting(true);
    try {
      const r = await onlinePaymentService.initQR({ ...input, bankCode });
      if (!r.success || !r.qrData) {
        Alert.alert('Thông báo', r.message || 'Không lấy được mã QR');
        return null;
      }
      return {
        code: r.code ?? '',
        qrData: r.qrData,
        soTien: r.soTien ?? 0,
        studentCode: r.studentCode ?? '',
        hoTen: r.hoTen ?? '',
        info: r.info,
      };
    } catch (e) {
      Alert.alert('Lỗi', errorText(e, 'Không lấy được mã QR'));
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const showQR = (p: QRPayload) => {
    setPaid(false);
    setQr(p);
  };

  const doConnect = async () => {
    const ids = selectedIds();
    setSubmitting(true);
    try {
      const r = await onlinePaymentService.connectVNPAY(
        bankCode,
        ids.map((id) => ({ id, amount: amounts[id] })),
      );
      if (!r.success || !r.url) {
        Alert.alert('Thông báo', r.message || 'Không kết nối được tới cổng thanh toán.');
        return;
      }
      setSubmitting(false);
      await WebBrowser.openBrowserAsync(r.url);
      // Quay lại app sau khi thanh toán → vấn tin lại để cập nhật khoản còn phải nộp
      await loadTable(bankCode);
    } catch (e) {
      Alert.alert('Lỗi', errorText(e, 'Không kết nối được tới cổng thanh toán.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePay = () => {
    if (!bankCode) {
      Alert.alert('Thông báo', MSG_CHON_NGAN_HANG);
      return;
    }
    const ids = selectedIds();
    if (ids.length === 0) {
      Alert.alert('Thông báo', MSG_CHON_KHOAN);
      return;
    }
    if (isQRBank(bankCode)) {
      Alert.alert(
        'Thanh toán bằng mã QR',
        `Tạo mã QR thanh toán ${ids.length} khoản, tổng ${formatMoney(totalSelected)} đ qua ${
          selectedBank?.name || bankCode
        }?`,
        [
          { text: 'Không', style: 'cancel' },
          {
            text: 'Tạo mã QR',
            onPress: async () => {
              const p = await runQR({ mode: 'bulk', items: ids.map((id) => ({ id, amount: amounts[id] ?? 0 })) });
              if (p) showQR(p);
            },
          },
        ],
      );
      return;
    }
    // Legacy: edu.system.confirm("Bạn có chắc chắn thanh toán?")
    Alert.alert('Thông báo', `Bạn có chắc chắn thanh toán ${formatMoney(totalSelected)} đ?`, [
      { text: 'Không', style: 'cancel' },
      { text: 'Có', onPress: () => void doConnect() },
    ]);
  };

  const openChiTiet = (it: PaymentItem) => {
    if (!bankCode) {
      Alert.alert('Thông báo', MSG_CHON_NGAN_HANG);
      return;
    }
    // Legacy: tick + khoá ô chọn của dòng cha ngay khi mở chi tiết
    setLocked((prev) => new Set(prev).add(it.id));
    setChiTietParent(it);
  };

  const confirmChiTiet = async (childIds: string[], total: number): Promise<boolean> => {
    const parent = chiTietParent;
    if (!parent) return false;
    setAmounts((prev) => ({ ...prev, [parent.id]: total }));
    const p = await runQR({ mode: 'chitiet', parentId: parent.id, childIds, checkedIds: selectedIds() });
    if (!p) return false;
    // Đóng hộp chi tiết trước rồi mới mở hộp QR (tránh 2 Modal chuyển cùng lúc trên iOS)
    setChiTietParent(null);
    setTimeout(() => showQR(p), 350);
    return true;
  };

  const handleDelete = () => {
    if (deleting) return;
    const ids = selectedIds();
    if (ids.length === 0) {
      Alert.alert('Thông báo', 'Vui lòng chọn đối tượng cần xóa');
      return;
    }
    Alert.alert('Thông báo', `Bạn có chắc chắn hủy nộp trước ${ids.length} khoản đã chọn không?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            const r = await onlinePaymentService.deleteKhoanNopTruoc(bankCode, ids);
            if (!r.success) Alert.alert('Thông báo', r.message || 'Xóa không thành công.');
            else Alert.alert('Thành công', 'Đã hủy khoản nộp trước.');
          } catch (e) {
            Alert.alert('Lỗi', errorText(e, 'Xóa không thành công.'));
          }
          await loadTable(bankCode);
          setDeleting(false);
        },
      },
    ]);
  };

  const onPaid = useCallback(() => {
    setPaid(true);
    void loadTable(bankCode);
  }, [bankCode, loadTable]);

  // ================== Giao diện ==================
  const renderEmpty = () => {
    if (loadingTable) return <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />;
    if (loadError) {
      return (
        <View style={styles.emptyBox}>
          <MaterialIcons name="error-outline" size={40} color="#DC2626" />
          <Text style={[styles.emptyTitle, { color: '#DC2626' }]}>Không tải được thông tin thanh toán</Text>
          <Text style={styles.emptyText}>{loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={onRefresh}>
            <MaterialIcons name="refresh" size={16} color="#1E40AF" />
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (banks.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <MaterialIcons name="account-balance" size={40} color="#9CA3AF" />
          <Text style={styles.emptyTitle}>Chưa có ngân hàng hỗ trợ thanh toán trực tuyến</Text>
          <Text style={styles.emptyText}>
            Vì vậy chưa tra cứu được các khoản cần thanh toán. Vui lòng thử lại sau hoặc liên hệ phòng Tài chính.
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyBox}>
        <MaterialIcons name="check-circle-outline" size={40} color="#10B981" />
        <Text style={styles.emptyTitle}>Hiện bạn không có khoản nào cần thanh toán</Text>
        <Text style={styles.emptyText}>Khi phát sinh khoản phí mới, thông tin sẽ hiển thị tại đây.</Text>
      </View>
    );
  };

  const st = vanTin.student;

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Thanh toán học phí"
        subtitle={totalSelected > 0 ? `Đã chọn: ${formatMoney(totalSelected)} đ` : 'Thanh toán trực tuyến'}
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={loading || refreshing}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải thông tin thanh toán…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyboardShouldPersistTaps="handled"
        >
          {/* Thông tin cá nhân */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>
            <InfoRow label="Họ tên" value={st?.fullName} />
            <InfoRow label="Mã sinh viên" value={st?.studentCode} />
            <InfoRow label="Ngày sinh" value={st?.birthday} />
            <InfoRow label="Lớp" value={st?.className} />
            <InfoRow label="Ngành" value={st?.major} />
            <InfoRow label="Khóa" value={st?.course} />
          </View>

          {/* Ngân hàng */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ngân hàng thanh toán</Text>
            <TouchableOpacity
              style={[styles.dropdownTrigger, banks.length === 0 && styles.disabled]}
              onPress={() => setBankPickerOpen(true)}
              disabled={banks.length === 0}
            >
              <MaterialIcons name="account-balance" size={18} color="#1E40AF" />
              <Text style={styles.dropdownText} numberOfLines={1}>
                {selectedBank?.name || (banks.length ? 'Chọn ngân hàng' : 'Chưa có ngân hàng')}
              </Text>
              <MaterialIcons name="arrow-drop-down" size={22} color="#6B7280" />
            </TouchableOpacity>
            {bankCode ? (
              <Text style={styles.hint}>
                {isQRBank(bankCode)
                  ? 'Thanh toán bằng mã QR: quét mã bằng ứng dụng ngân hàng, hệ thống tự kiểm tra gạch nợ.'
                  : 'Ngân hàng này chuyển sang cổng thanh toán trực tuyến (mở trình duyệt), xong quay lại ứng dụng.'}
              </Text>
            ) : null}
          </View>

          {/* Danh sách khoản */}
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Thông tin thanh toán</Text>
              {items.length > 0 && !hasRequired ? (
                <TouchableOpacity style={styles.selectAll} onPress={toggleAll}>
                  <MaterialIcons
                    name={allChecked ? 'check-box' : 'check-box-outline-blank'}
                    size={20}
                    color={allChecked ? '#1E40AF' : '#9CA3AF'}
                  />
                  <Text style={styles.selectAllText}>Chọn tất cả</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {loadError && items.length > 0 ? (
              <View style={styles.warnBox}>
                <MaterialIcons name="warning-amber" size={18} color="#B45309" />
                <Text style={styles.warnText}>{loadError}</Text>
              </View>
            ) : null}

            {loadingTable || items.length === 0
              ? renderEmpty()
              : items.map((it, idx) => {
                  const on = isChecked(it);
                  const lockedRow = it.required || locked.has(it.id);
                  return (
                    <View key={it.id} style={[styles.itemCard, on && styles.itemCardActive]}>
                      <TouchableOpacity
                        style={styles.itemTop}
                        onPress={() => toggleOne(it)}
                        activeOpacity={lockedRow ? 1 : 0.7}
                      >
                        <MaterialIcons
                          name={on ? (lockedRow ? 'lock' : 'check-box') : 'check-box-outline-blank'}
                          size={22}
                          color={on ? '#1E40AF' : '#9CA3AF'}
                        />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={styles.itemTitle}>
                            {idx + 1}. {it.content}
                          </Text>
                          {it.note ? <Text style={styles.itemMeta}>{it.note}</Text> : null}
                          {it.required ? <Text style={styles.badgeRequired}>Bắt buộc</Text> : null}
                        </View>
                      </TouchableOpacity>
                      <View style={styles.itemBottom}>
                        {it.editable ? (
                          <TextInput
                            style={styles.amountInput}
                            keyboardType="number-pad"
                            value={formatMoney(amountOf(it))}
                            onChangeText={(v) => setAmounts((p) => ({ ...p, [it.id]: onlyDigits(v) }))}
                          />
                        ) : (
                          <Text style={styles.itemAmount}>{formatMoney(amountOf(it))} đ</Text>
                        )}
                        <TouchableOpacity style={styles.detailBtn} onPress={() => openChiTiet(it)}>
                          <MaterialIcons name="list-alt" size={16} color="#1E40AF" />
                          <Text style={styles.detailText}>Chi tiết</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

            {items.length > 0 && !loadingTable ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Tổng tiền đã chọn</Text>
                <Text style={styles.totalAmount}>{formatMoney(totalSelected)} đ</Text>
              </View>
            ) : null}
          </View>

          {items.length > 0 && !loadingTable ? (
            <TouchableOpacity
              style={[styles.payBtn, submitting && styles.disabled]}
              onPress={handlePay}
              disabled={submitting}
            >
              <MaterialIcons name={isQRBank(bankCode) ? 'qr-code-2' : 'payment'} size={20} color="#FFFFFF" />
              <Text style={styles.payBtnText}>Thực hiện thanh toán</Text>
            </TouchableOpacity>
          ) : null}

          {/* Legacy #zonebtnNopTruoc: chỉ hiện khi có khoản nộp trước */}
          {khoanNopTruoc.length > 0 ? (
            <View style={styles.nopTruocRow}>
              <TouchableOpacity
                style={[styles.outlineBtn, (deleting || items.length === 0) && styles.disabled]}
                onPress={handleDelete}
                disabled={deleting || items.length === 0}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <MaterialIcons name="delete-outline" size={18} color="#DC2626" />
                )}
                <Text style={[styles.outlineText, { color: '#DC2626' }]}>Hủy nộp trước</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, !bankCode && styles.disabled]}
                onPress={() => setNopTruocOpen(true)}
                disabled={!bankCode}
              >
                <MaterialIcons name="add" size={18} color="#1E40AF" />
                <Text style={styles.outlineText}>Nộp trước</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Chọn ngân hàng */}
      <Modal visible={bankPickerOpen} transparent animationType="fade" onRequestClose={() => setBankPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setBankPickerOpen(false)} />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Chọn ngân hàng</Text>
            <FlatList
              data={banks}
              keyExtractor={(b) => b.code}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.modalItem} onPress={() => onPickBank(item.code)}>
                  <Text style={[styles.modalItemText, item.code === bankCode && styles.modalItemActive]}>
                    {item.name || item.code}
                  </Text>
                  {item.code === bankCode ? <MaterialIcons name="check" size={18} color="#1E40AF" /> : null}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
            />
          </View>
        </View>
      </Modal>

      {nopTruocOpen ? (
        <NopTruocModal
          bankCode={bankCode}
          khoanNopTruoc={khoanNopTruoc}
          onClose={() => setNopTruocOpen(false)}
          onSaved={() => loadTable(bankCode)}
        />
      ) : null}

      {chiTietParent ? (
        <ChiTietModal
          parent={chiTietParent}
          bankCode={bankCode}
          onClose={() => setChiTietParent(null)}
          onConfirm={confirmChiTiet}
        />
      ) : null}

      {qr ? (
        <QRModal
          payload={qr}
          paid={paid}
          onPaid={onPaid}
          onClose={() => {
            const daTra = paid;
            const code = qr.code;
            setQr(null);
            setPaid(false);
            if (daTra || !code) return;
            // Đóng mã QR khi hệ thống chưa báo gạch nợ: kiểm tra lại 1 lần để bảng không còn hiện
            // khoản đã chuyển khoản (tránh sinh viên tạo mã mới và trả 2 lần)
            void onlinePaymentService
              .checkGachNo(code)
              .then((r) => {
                if (r.success && r.paid) void loadTable(bankCode);
                else
                  Alert.alert(
                    'Lưu ý',
                    'Hệ thống chưa ghi nhận giao dịch vừa tạo. Nếu bạn đã chuyển khoản, đừng tạo mã thanh toán mới — chờ vài phút rồi kéo xuống để tải lại.',
                  );
              })
              .catch(() => undefined);
          }}
        />
      ) : null}

      {/* Đang xử lý thanh toán (lớp phủ trong màn, không dùng Modal để không chồng Modal) */}
      {submitting && !chiTietParent ? (
        <View style={styles.processingBackdrop}>
          <View style={styles.processingBox}>
            <ActivityIndicator size="large" color="#1E40AF" />
            <Text style={styles.processingTitle}>Đang xử lý thanh toán…</Text>
            <Text style={styles.processingText}>Vui lòng chờ trong giây lát.</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
};

// ================== Thành phần con ==================
const InfoRow = ({ label, value }: { label: string; value?: string }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '-'}</Text>
  </View>
);

/** Legacy #modalKhoanNopTruoc — Them_TaiChinh_PhaiNop_NopTruoc */
const NopTruocModal = ({
  bankCode,
  khoanNopTruoc,
  onClose,
  onSaved,
}: {
  bankCode: string;
  khoanNopTruoc: KhoanNopTruoc[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) => {
  const [khoanThuId, setKhoanThuId] = useState(khoanNopTruoc[0]?.id ?? '');
  const [amount, setAmount] = useState(0);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const khoan = khoanNopTruoc.find((k) => k.id === khoanThuId);

  const save = () => {
    if (!khoanThuId) {
      Alert.alert('Thông báo', 'Vui lòng chọn khoản nộp trước.');
      return;
    }
    if (amount <= 0) {
      Alert.alert('Thông báo', 'Số tiền không hợp lệ.');
      return;
    }
    Alert.alert('Xác nhận', `Thêm khoản nộp trước "${khoan?.name ?? ''}" số tiền ${formatMoney(amount)} đ?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Lưu',
        onPress: async () => {
          setSaving(true);
          try {
            const r = await onlinePaymentService.saveKhoanNopTruoc(bankCode, khoanThuId, amount, content.trim());
            if (!r.success) {
              Alert.alert('Thông báo', r.message || 'Lưu không thành công.');
              return;
            }
            onClose();
            Alert.alert('Thành công', 'Đã thêm khoản nộp trước.');
            await onSaved();
          } catch (e) {
            Alert.alert('Lỗi', errorText(e, 'Lưu không thành công.'));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.sheetBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={{ flex: 1, width: '100%' }} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Thêm khoản nộp trước</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Khoản</Text>
            {khoanNopTruoc.map((k) => (
              <TouchableOpacity key={k.id} style={styles.radioRow} onPress={() => setKhoanThuId(k.id)}>
                <MaterialIcons
                  name={k.id === khoanThuId ? 'radio-button-checked' : 'radio-button-unchecked'}
                  size={20}
                  color={k.id === khoanThuId ? '#1E40AF' : '#9CA3AF'}
                />
                <Text style={styles.radioText}>{k.name}</Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.fieldLabel}>Số tiền</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder="Nhập số tiền"
              placeholderTextColor="#94A3B8"
              value={amount > 0 ? formatMoney(amount) : ''}
              onChangeText={(v) => setAmount(onlyDigits(v))}
            />
            <Text style={styles.fieldLabel}>Nội dung</Text>
            <TextInput
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
              multiline
              placeholder="Nhập nội dung"
              placeholderTextColor="#94A3B8"
              value={content}
              onChangeText={setContent}
            />
          </ScrollView>
          <TouchableOpacity style={[styles.payBtn, saving && styles.disabled]} onPress={save} disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <MaterialIcons name="save" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.payBtnText}>Lưu</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/** Legacy #modalXacNhanChiTiet — LayChiTietNoiDungThanhToan, thanh toán theo từng dòng chi tiết */
const ChiTietModal = ({
  parent,
  bankCode,
  onClose,
  onConfirm,
}: {
  parent: PaymentItem;
  bankCode: string;
  onClose: () => void;
  onConfirm: (childIds: string[], total: number) => Promise<boolean>;
}) => {
  const [rows, setRows] = useState<PaymentDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const r = await onlinePaymentService.getChiTiet(bankCode, parent.id);
        if (!active) return;
        if (!r.success) {
          setLoadError(r.message || 'Không lấy được chi tiết khoản.');
          return;
        }
        setRows(r.items);
        const init: Record<string, boolean> = {};
        for (const it of r.items) init[it.id] = true;
        setChecked(init);
      } catch (e) {
        if (active) setLoadError(errorText(e, 'Có lỗi khi tải chi tiết khoản.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bankCode, parent.id]);

  const total = rows.reduce((sum, r) => sum + (checked[r.id] ? r.amount : 0), 0);
  const allChecked = rows.length > 0 && rows.every((r) => checked[r.id]);
  const toggleAll = () => {
    const next: Record<string, boolean> = {};
    for (const r of rows) next[r.id] = !allChecked;
    setChecked(next);
  };

  const confirm = () => {
    const selected = rows.filter((r) => checked[r.id]).map((r) => r.id);
    if (selected.length === 0) {
      Alert.alert('Thông báo', MSG_CHON_KHOAN);
      return;
    }
    if (!isQRBank(bankCode)) {
      Alert.alert('Thông báo', 'Thanh toán theo chi tiết chỉ hỗ trợ ngân hàng thanh toán bằng mã QR.');
      return;
    }
    Alert.alert('Xác nhận', `Tạo mã QR thanh toán ${selected.length} nội dung, tổng ${formatMoney(total)} đ?`, [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Tạo mã QR',
        onPress: async () => {
          setSubmitting(true);
          const ok = await onConfirm(selected, total);
          // thành công: màn cha tự đóng hộp này rồi mở mã QR
          if (!ok) setSubmitting(false);
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={{ flex: 1, width: '100%' }} onPress={onClose} />
        <View style={[styles.sheet, { maxHeight: '88%' }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} numberOfLines={2}>
              Chi tiết: {parent.content}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <View style={styles.rowBetween}>
            <TouchableOpacity style={styles.selectAll} onPress={toggleAll} disabled={rows.length === 0}>
              <MaterialIcons
                name={allChecked ? 'check-box' : 'check-box-outline-blank'}
                size={20}
                color={allChecked ? '#1E40AF' : '#9CA3AF'}
              />
              <Text style={styles.selectAllText}>Chọn tất cả</Text>
            </TouchableOpacity>
            <Text style={styles.totalAmount}>{formatMoney(total)} đ</Text>
          </View>
          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />
          ) : loadError ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="error-outline" size={36} color="#DC2626" />
              <Text style={styles.emptyText}>{loadError}</Text>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.emptyBox}>
              <MaterialIcons name="inbox" size={36} color="#9CA3AF" />
              <Text style={styles.emptyText}>Khoản này không có nội dung chi tiết.</Text>
            </View>
          ) : (
            <FlatList
              data={rows}
              keyExtractor={(r) => r.id}
              style={{ flexShrink: 1 }}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={[styles.detailRow, checked[item.id] && styles.itemCardActive]}
                  onPress={() => setChecked((p) => ({ ...p, [item.id]: !p[item.id] }))}
                >
                  <MaterialIcons
                    name={checked[item.id] ? 'check-box' : 'check-box-outline-blank'}
                    size={20}
                    color={checked[item.id] ? '#1E40AF' : '#9CA3AF'}
                  />
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={styles.itemTitle}>
                      {index + 1}. {item.hocPhanName}
                      {item.hocPhanCode ? ` - ${item.hocPhanCode}` : ''}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {[
                        item.kieuHoc,
                        item.lopHocPhan && `Lớp: ${item.lopHocPhan}`,
                        item.loaiKhoan,
                        item.soTinChi && `${item.soTinChi} tín chỉ`,
                        item.thoiGian && `Học kỳ: ${item.thoiGian}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Text style={styles.itemAmount}>{formatMoney(item.amount)}</Text>
                </TouchableOpacity>
              )}
            />
          )}
          <TouchableOpacity
            style={[styles.payBtn, { marginTop: 12 }, (loading || submitting || rows.length === 0) && styles.disabled]}
            onPress={confirm}
            disabled={loading || submitting || rows.length === 0}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <MaterialIcons name="playlist-add-check" size={20} color="#FFFFFF" />
            )}
            <Text style={styles.payBtnText}>Thanh toán đơn chi tiết</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

/** Legacy getList_QRCode + getList_CheckThanhToan (sau 30 giây, rồi mỗi 10 giây) */
const QRModal = ({
  payload,
  paid,
  onPaid,
  onClose,
}: {
  payload: QRPayload;
  paid: boolean;
  onPaid: () => void;
  onClose: () => void;
}) => {
  const [checking, setChecking] = useState(false);
  const activeRef = useRef(true);
  const code = payload.code;

  useEffect(() => {
    activeRef.current = true;
    if (!code || paid) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = async () => {
      try {
        const r = await onlinePaymentService.checkGachNo(code);
        if (!activeRef.current) return;
        if (r.success && r.paid) {
          onPaid();
          return;
        }
      } catch {
        // lỗi mạng / chưa gạch nợ: thử lại lượt sau
      }
      if (activeRef.current) timer = setTimeout(check, 10_000);
    };
    timer = setTimeout(check, 30_000);
    return () => {
      activeRef.current = false;
      if (timer) clearTimeout(timer);
    };
  }, [code, paid, onPaid]);

  const checkNow = async () => {
    setChecking(true);
    try {
      const r = await onlinePaymentService.checkGachNo(code);
      if (r.success && r.paid) onPaid();
      else
        Alert.alert(
          'Chưa ghi nhận',
          r.success
            ? 'Hệ thống chưa ghi nhận giao dịch này. Nếu bạn đã chuyển khoản, vui lòng chờ ít phút.'
            : r.message || 'Không kiểm tra được trạng thái thanh toán.',
        );
    } catch (e) {
      Alert.alert('Lỗi', errorText(e, 'Không kiểm tra được trạng thái thanh toán.'));
    } finally {
      setChecking(false);
    }
  };

  const info = payload.info;
  const qrValue = payload.qrData;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={{ flex: 1, width: '100%' }} onPress={onClose} />
        <View style={[styles.sheet, { maxHeight: '92%' }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{paid ? 'Kết quả thanh toán' : 'Quét mã QR để thanh toán'}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {paid ? (
              <View style={styles.paidBox}>
                <MaterialIcons name="check-circle" size={64} color="#10B981" />
                <Text style={styles.paidText}>Thanh toán thành công</Text>
                <Text style={styles.emptyText}>Mã giao dịch: {code}</Text>
              </View>
            ) : (
              <>
                <View style={styles.qrBox}>
                  {isEmvString(qrValue) ? (
                    <QRCode value={qrValue.trim()} size={240} />
                  ) : (
                    <Image source={{ uri: toImageUri(qrValue) }} style={styles.qrImage} resizeMode="contain" />
                  )}
                </View>
                {info ? (
                  <View style={styles.qrInfo}>
                    <Text style={styles.qrLine}>
                      Mã giao dịch: <Text style={styles.bold}>{info.code}</Text>
                    </Text>
                    <Text style={[styles.qrLine, styles.bold, { marginTop: 8 }]}>Thông tin sinh viên:</Text>
                    <Text style={styles.qrLine}>
                      Họ và tên: <Text style={styles.bold}>{info.hoTen}</Text>
                    </Text>
                    <Text style={styles.qrLine}>Mã sinh viên: {info.maSinhVien}</Text>
                    <Text style={styles.qrLine}>Lớp: {info.lop}</Text>
                    {info.truong ? <Text style={styles.qrLine}>Trường: {info.truong}</Text> : null}
                    {info.items.length > 0 ? (
                      <>
                        <Text style={[styles.qrLine, styles.bold, { marginTop: 8 }]}>Nội dung thu:</Text>
                        {info.items.map((it, i) => (
                          <Text key={i} style={styles.qrLine}>
                            {it.noiDung}: {formatMoney(it.soTien)} đồng
                          </Text>
                        ))}
                      </>
                    ) : null}
                    <Text style={[styles.qrLine, styles.bold, { marginTop: 8, color: '#DC2626' }]}>
                      Tổng cộng: {formatMoney(info.tongTien)} đồng
                    </Text>
                  </View>
                ) : (
                  <View style={styles.qrInfo}>
                    <Text style={styles.qrLine}>
                      {payload.code} - {formatMoney(payload.soTien)} đ
                    </Text>
                    <Text style={styles.qrLine}>
                      {payload.studentCode} - {payload.hoTen}
                    </Text>
                  </View>
                )}
                <Text style={styles.hint}>
                  Mở ứng dụng ngân hàng, quét mã và giữ nguyên số tiền, nội dung. Màn hình sẽ tự báo khi hệ thống
                  ghi nhận thanh toán.
                </Text>
              </>
            )}
          </ScrollView>
          {!paid ? (
            <TouchableOpacity
              style={[styles.outlineBtn, { justifyContent: 'center', marginTop: 8 }, checking && styles.disabled]}
              onPress={checkNow}
              disabled={checking}
            >
              {checking ? (
                <ActivityIndicator size="small" color="#1E40AF" />
              ) : (
                <MaterialIcons name="refresh" size={18} color="#1E40AF" />
              )}
              <Text style={styles.outlineText}>Kiểm tra thanh toán</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={[styles.payBtn, { marginTop: 8 }]} onPress={onClose}>
            <Text style={styles.payBtnText}>Đóng</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 13 },
  body: { flex: 1, padding: 12 },
  section: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF', marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoRow: { flexDirection: 'row', paddingVertical: 5 },
  infoLabel: { width: 100, fontSize: 13, color: '#6B7280', fontWeight: '600' },
  infoValue: { flex: 1, fontSize: 13, color: '#111827' },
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
  disabled: { opacity: 0.5 },
  hint: { fontSize: 12, color: '#6B7280', marginTop: 8, lineHeight: 17 },
  selectAll: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  selectAllText: { marginLeft: 4, fontSize: 13, color: '#374151' },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  warnText: { flex: 1, marginLeft: 6, color: '#92400E', fontSize: 12 },
  itemCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  itemCardActive: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start' },
  itemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingLeft: 30,
  },
  itemTitle: { fontSize: 13, color: '#111827', fontWeight: '600' },
  itemMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badgeRequired: {
    alignSelf: 'flex-start',
    marginTop: 4,
    fontSize: 11,
    color: '#B91C1C',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  itemAmount: { fontSize: 14, color: '#DC2626', fontWeight: '700' },
  amountInput: {
    minWidth: 140,
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    textAlign: 'right',
    fontSize: 14,
    color: '#DC2626',
    fontWeight: '700',
    backgroundColor: '#FFFFFF',
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  detailText: { marginLeft: 4, fontSize: 12, color: '#1E40AF', fontWeight: '600' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
    marginTop: 4,
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: '#111827' },
  totalAmount: { fontSize: 16, fontWeight: '800', color: '#DC2626' },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E40AF',
    paddingVertical: 13,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  payBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  nopTruocRow: { flexDirection: 'row', gap: 10 },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  outlineText: { color: '#1E40AF', fontWeight: '600', fontSize: 13 },
  emptyBox: { paddingVertical: 24, paddingHorizontal: 8, alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '600', color: '#111827', marginTop: 8, textAlign: 'center' },
  emptyText: { color: '#6B7280', fontSize: 12, marginTop: 4, textAlign: 'center', lineHeight: 17 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryText: { marginLeft: 4, color: '#1E40AF', fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalSheet: { backgroundColor: '#FFFFFF', borderRadius: 12, maxHeight: '70%', padding: 12 },
  modalTitle: { fontSize: 15, fontWeight: '700', color: '#1E40AF', marginBottom: 8 },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  modalItemText: { flex: 1, fontSize: 14, color: '#111827' },
  modalItemActive: { color: '#1E40AF', fontWeight: '700' },
  modalSeparator: { height: 1, backgroundColor: '#F3F4F6' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sheetTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#1E40AF' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 10, marginBottom: 6 },
  radioRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  radioText: { marginLeft: 8, fontSize: 14, color: '#111827', flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: '#111827',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    marginBottom: 6,
  },
  qrBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
  },
  qrImage: { width: 280, height: 280 },
  qrInfo: { marginTop: 12, padding: 12, backgroundColor: '#F9FAFB', borderRadius: 10 },
  qrLine: { fontSize: 13, color: '#111827', paddingVertical: 2 },
  bold: { fontWeight: '700' },
  paidBox: { alignItems: 'center', paddingVertical: 24 },
  paidText: { fontSize: 22, fontStyle: 'italic', color: '#059669', fontWeight: '700', marginTop: 8 },
  processingBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 28,
    alignItems: 'center',
    width: 260,
  },
  processingTitle: { marginTop: 12, fontSize: 15, fontWeight: '700', color: '#111827' },
  processingText: { marginTop: 4, fontSize: 12, color: '#6B7280', textAlign: 'center' },
}));

export default OnlinePaymentScreen;
