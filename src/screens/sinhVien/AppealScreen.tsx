import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Text } from 'react-native';
import appealService, {
  ThoiGianItem,
  PhucKhaoItem,
  LichSuPhucKhaoItem,
  PhucKhaoPhase,
  phaseOf,
  canRegister,
  canCancel,
} from '../../services/sinhVien/appealService';

const PHASE_LABEL: Record<Exclude<PhucKhaoPhase, 'unknown'>, { label: string; color: string }> = {
  result: { label: 'Đã có kết quả phúc khảo', color: '#7C3AED' },
  registered: { label: 'Đã đăng ký phúc khảo', color: '#10B981' },
  expired: { label: 'Hết hạn đăng ký', color: '#6B7280' },
  open: { label: 'Đang mở đăng ký', color: '#2563EB' },
  upcoming: { label: 'Chưa mở đăng ký', color: '#D97706' },
};

const formatFee = (v: string | number | undefined): string => {
  if (v === undefined || v === null || v === '') return '';
  const n = Number(v);
  return Number.isFinite(n) ? `${n.toLocaleString('vi-VN')} đ` : String(v);
};

const AppealScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [thoiGianList, setThoiGianList] = useState<ThoiGianItem[]>([]);
  const [selectedThoiGian, setSelectedThoiGian] = useState<string | null>(null);
  const [phucKhaoList, setPhucKhaoList] = useState<PhucKhaoItem[]>([]);
  const [loadingPhucKhao, setLoadingPhucKhao] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  // Hộp đăng ký / hủy phúc khảo (giống reexam-modal của web)
  const [modalItem, setModalItem] = useState<PhucKhaoItem | null>(null);
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState<LichSuPhucKhaoItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadThoiGian();
  }, []);

  const loadThoiGian = async () => {
    try {
      setLoading(true);
      // Giữ nguyên mọi thời gian như web (kể cả dạng có đợt "2025_2026_1,2")
      const filteredData = await appealService.getThoiGianList();
      setThoiGianList(filteredData);
      
      // Auto select first item
      if (filteredData.length > 0) {
        setSelectedThoiGian(filteredData[0].ID);
        loadPhucKhao(filteredData[0].ID);
      }
    } catch (error) {
      console.error('Error loading thoi gian:', error);
      Alert.alert('Lỗi', 'Không tải được danh sách thời gian phúc khảo. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const loadPhucKhao = async (thoiGianId: string | null) => {
    try {
      setLoadingPhucKhao(true);
      const data = await appealService.getPhucKhaoList(thoiGianId);
      setPhucKhaoList(data);
    } catch (error) {
      console.error('Error loading phuc khao:', error);
      setPhucKhaoList([]);
      Alert.alert('Lỗi', 'Không tải được danh sách học phần phúc khảo. Vui lòng thử lại.');
    } finally {
      setLoadingPhucKhao(false);
    }
  };

  const openModal = async (item: PhucKhaoItem) => {
    setModalItem(item);
    setReason('');
    setHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const data = await appealService.getLichSu(item.ID, selectedThoiGian ?? '');
      setHistory(data);
    } catch (error) {
      setHistoryError(
        error instanceof Error && error.message
          ? error.message
          : 'Không tải được lịch sử đăng ký phúc khảo.',
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeModal = () => {
    if (saving) return;
    setModalItem(null);
  };

  const submit = (action: 'register' | 'cancel') => {
    if (!modalItem) return;
    const item = modalItem;
    const isCancel = action === 'cancel';
    Alert.alert(
      isCancel ? 'Hủy đăng ký' : 'Đăng ký phúc khảo',
      isCancel
        ? 'Bạn có chắc chắn hủy đăng ký phúc khảo cho học phần này?'
        : 'Bạn có chắc chắn đăng ký phúc khảo cho học phần này?',
      [
        { text: 'Đóng', style: 'cancel' },
        {
          text: isCancel ? 'Hủy đăng ký' : 'Đăng ký',
          style: isCancel ? 'destructive' : 'default',
          onPress: async () => {
            setSaving(true);
            const periodId = selectedThoiGian ?? '';
            const r = isCancel
              ? await appealService.huyDangKy(item.ID, reason.trim(), periodId)
              : await appealService.dangKy(item.ID, reason.trim(), periodId);
            setSaving(false);
            if (!r.success) {
              Alert.alert('Lỗi', r.message);
              return;
            }
            Alert.alert('Thành công', r.message);
            setModalItem(null);
            loadPhucKhao(periodId);
          },
        },
      ],
    );
  };

  const handleThoiGianChange = (value: string) => {
    setSelectedThoiGian(value);
    setShowDropdown(false);
    loadPhucKhao(value);
  };

  const getSelectedThoiGianLabel = () => {
    const selected = thoiGianList.find(item => item.ID === selectedThoiGian);
    return selected ? selected.THOIGIAN.replace(/_/g, ' - ') : 'Chọn học kỳ';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Đăng ký xin phúc khảo</Text>
            <View style={styles.backButton} />
          </View>
        </LinearGradient>

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Đăng ký xin phúc khảo</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Filter Card */}
        <View style={styles.filterCard}>
          <Text style={styles.filterLabel}>Chọn học kỳ</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setShowDropdown(!showDropdown)}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownButtonText}>{getSelectedThoiGianLabel()}</Text>
            <MaterialIcons
              name={showDropdown ? "keyboard-arrow-up" : "keyboard-arrow-down"}
              size={24}
              color="#6B7280"
            />
          </TouchableOpacity>

          {showDropdown && (
            <View style={styles.dropdownContainer}>
              <ScrollView 
                style={styles.dropdownList} 
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={true}
                bounces={false}
              >
                {thoiGianList.map((item) => (
                  <TouchableOpacity
                    key={item.ID}
                    style={[
                      styles.dropdownItem,
                      selectedThoiGian === item.ID && styles.dropdownItemSelected,
                    ]}
                    onPress={() => handleThoiGianChange(item.ID)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedThoiGian === item.ID && styles.dropdownItemTextSelected,
                      ]}
                    >
                      {item.THOIGIAN.replace(/_/g, ' - ')}
                    </Text>
                    {selectedThoiGian === item.ID && (
                      <MaterialIcons name="check" size={20} color="#3B82F6" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconContainer}>
            <MaterialIcons name="info" size={24} color="#3B82F6" />
          </View>
          <Text style={styles.infoText}>
            Danh sách các môn học có thể đăng ký phúc khảo. Chọn học kỳ để xem chi tiết.
          </Text>
        </View>

        {/* Phuc Khao List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Danh sách phúc khảo ({phucKhaoList.length})
          </Text>

          {loadingPhucKhao ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3B82F6" />
            </View>
          ) : phucKhaoList.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="inbox" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Không có dữ liệu phúc khảo</Text>
              <Text style={styles.emptySubtext}>
                Chọn học kỳ khác hoặc chưa có môn nào cần phúc khảo
              </Text>
            </View>
          ) : (
            phucKhaoList.map((item) => (
              <View key={item.ID} style={styles.phucKhaoCard}>
                <View style={styles.phucKhaoHeader}>
                  <View style={styles.phucKhaoIcon}>
                    <MaterialIcons name="assignment" size={24} color="#3B82F6" />
                  </View>
                  <View style={styles.phucKhaoInfo}>
                    <Text style={styles.phucKhaoTitle}>{item.DAOTAO_HOCPHAN_TEN}</Text>
                    <Text style={styles.phucKhaoMeta}>Mã: {item.DAOTAO_HOCPHAN_MA}</Text>
                  </View>
                </View>

                <View style={styles.phucKhaoDetails}>
                  {(() => {
                    const phase = phaseOf(item);
                    const meta = phase === 'unknown' ? null : PHASE_LABEL[phase];
                    return meta ? (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Trạng thái:</Text>
                        <Text style={[styles.detailValue, { color: meta.color }]}>{meta.label}</Text>
                      </View>
                    ) : null;
                  })()}
                  {[
                    ['Điểm thi', String(item.DIEM ?? '')],
                    ['Loại điểm', item.DIEM_THANHPHANDIEM_TEN],
                    ['Hình thức', item.HINHTHUCTHI_TEN],
                    ['Ngày thi', item.NGAYTHI],
                    ['Ca thi', item.CATHI_TEN],
                    ['Phòng', item.PHONGTHI_TEN],
                    ['Số báo danh', item.SOBAODANH],
                    ['Mở đăng ký', item.NGAYXACNHANHOANTHANHDIEMTHI],
                    ['Hết hạn đăng ký', item.NGAYHETHANDANGKYPHUCKHAO],
                    ['Hết hạn nộp phí', item.NGAYHETHANNOPPHIPHUCKHAO],
                    ['Ngày đăng ký', item.NGAYDANGKYPHUCKHAO],
                    [
                      'Phí / tình trạng',
                      [formatFee(item.PHIPHUCKHAO), item.TINHTRANGNOPPHI].filter(Boolean).join(' · '),
                    ],
                    ['Kết quả duyệt', item.TINHTRANG_TEN],
                    ['Điểm sau phúc khảo', String(item.KETQUAPHUCKHAO ?? '')],
                  ]
                    .filter(([, v]) => Boolean(v))
                    .map(([label, value]) => (
                      <View key={label} style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{label}:</Text>
                        <Text style={[styles.detailValue, styles.detailValueRight]}>{value}</Text>
                      </View>
                    ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    !canRegister(item) && !item.NGAYDANGKYPHUCKHAO && styles.actionButtonOutline,
                  ]}
                  onPress={() => openModal(item)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name={canRegister(item) ? 'edit' : 'visibility'}
                    size={20}
                    color={!canRegister(item) && !item.NGAYDANGKYPHUCKHAO ? '#3B82F6' : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.actionButtonText,
                      !canRegister(item) && !item.NGAYDANGKYPHUCKHAO && { color: '#3B82F6' },
                    ]}
                  >
                    {item.NGAYDANGKYPHUCKHAO
                      ? 'Xem / hủy đăng ký'
                      : canRegister(item)
                        ? 'Đăng ký phúc khảo'
                        : 'Xem chi tiết'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Instructions */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Lưu ý</Text>
          <View style={styles.instructionItem}>
            <MaterialIcons name="check-circle" size={20} color="#10B981" />
            <Text style={styles.instructionText}>
              Kiểm tra kỹ điểm số trước khi đăng ký phúc khảo
            </Text>
          </View>
          <View style={styles.instructionItem}>
            <MaterialIcons name="check-circle" size={20} color="#10B981" />
            <Text style={styles.instructionText}>
              Chỉ hủy được đăng ký khi chưa nộp phí phúc khảo
            </Text>
          </View>
          <View style={styles.instructionItem}>
            <MaterialIcons name="check-circle" size={20} color="#10B981" />
            <Text style={styles.instructionText}>
              Theo dõi kết quả duyệt và điểm sau phúc khảo trên từng học phần
            </Text>
          </View>
        </View>
      </ScrollView>

      <Modal visible={modalItem !== null} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {modalItem && (() => {
              const regOk = canRegister(modalItem);
              const cancelOk = canCancel(modalItem);
              const viewOnly = !regOk && !cancelOk;
              const phase = phaseOf(modalItem);
              const stateLabel = phase === 'unknown' ? '' : PHASE_LABEL[phase].label;
              return (
                <>
                  <View style={styles.modalHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalCaption}>ĐĂNG KÝ PHÚC KHẢO</Text>
                      <Text style={styles.modalTitle} numberOfLines={2}>
                        {modalItem.DAOTAO_HOCPHAN_TEN} ({modalItem.DAOTAO_HOCPHAN_MA})
                      </Text>
                    </View>
                    <TouchableOpacity onPress={closeModal} disabled={saving}>
                      <MaterialIcons name="close" size={24} color="#6B7280" />
                    </TouchableOpacity>
                  </View>

                  <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                    {[
                      ['Kết quả ban đầu', String(modalItem.DIEM ?? '')],
                      ['Hết hạn đăng ký', modalItem.NGAYHETHANDANGKYPHUCKHAO],
                      ['Phí phúc khảo', formatFee(modalItem.PHIPHUCKHAO)],
                      ['Tình trạng', modalItem.TINHTRANG_TEN],
                    ].map(([label, value]) => (
                      <View key={label} style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{label}:</Text>
                        <Text style={[styles.detailValue, styles.detailValueRight]}>{value || '—'}</Text>
                      </View>
                    ))}

                    {!viewOnly && (
                      <>
                        <Text style={[styles.detailLabel, { marginTop: 8 }]}>Lý do (không bắt buộc)</Text>
                        <TextInput
                          style={styles.reasonInput}
                          value={reason}
                          onChangeText={setReason}
                          placeholder="Nhập lý do đăng ký / hủy phúc khảo…"
                          multiline
                          editable={!saving}
                        />
                      </>
                    )}

                    <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Lịch sử đăng ký phúc khảo</Text>
                    {historyLoading ? (
                      <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 16 }} />
                    ) : historyError ? (
                      <Text style={styles.historyError}>{historyError}</Text>
                    ) : history.length === 0 ? (
                      <Text style={styles.emptySubtext}>Chưa có lịch sử đăng ký</Text>
                    ) : (
                      history.map((h, i) => (
                        <View key={i} style={styles.historyRow}>
                          <Text
                            style={[
                              styles.historyAction,
                              { color: /huy|hủy/i.test(h.HANHDONG ?? '') ? '#DC2626' : '#059669' },
                            ]}
                          >
                            {h.HANHDONG}
                          </Text>
                          <Text style={styles.historyText}>{h.NGAYTHUCHIEN_DD_MM_YYYY}</Text>
                          <Text style={styles.historyText}>
                            {[h.DIEM_THANHPHANDIEM_TEN, h.HINHTHUCTHI_TEN, h.NGAYTHI, h.CATHI_TEN, h.PHONGTHI_TEN]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </View>
                      ))
                    )}
                  </ScrollView>

                  <View style={styles.modalFooter}>
                    {viewOnly ? (
                      <Text style={styles.viewOnlyText}>
                        {stateLabel
                          ? `${stateLabel} — chỉ xem, không thể đăng ký hoặc hủy`
                          : 'Không thể đăng ký hoặc hủy trong trạng thái hiện tại'}
                      </Text>
                    ) : (
                      <>
                        {cancelOk && (
                          <TouchableOpacity
                            style={[styles.modalButton, { backgroundColor: '#DC2626' }]}
                            onPress={() => submit('cancel')}
                            disabled={saving}
                          >
                            <Text style={styles.actionButtonText}>Hủy đăng ký</Text>
                          </TouchableOpacity>
                        )}
                        {regOk && (
                          <TouchableOpacity
                            style={[styles.modalButton, { backgroundColor: '#10B981' }]}
                            onPress={() => submit('register')}
                            disabled={saving}
                          >
                            {saving ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Text style={styles.actionButtonText}>Đăng ký phúc khảo</Text>
                            )}
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  gradient: {
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  content: {
    flex: 1,
  },
  filterCard: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dropdownButtonText: {
    fontSize: 15,
    color: '#111827',
    fontWeight: '500',
  },
  dropdownContainer: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    maxHeight: 300,
    overflow: 'hidden',
  },
  dropdownList: {
    flexGrow: 0,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownItemSelected: {
    backgroundColor: '#EFF6FF',
  },
  dropdownItemText: {
    fontSize: 15,
    color: '#374151',
    flex: 1,
  },
  dropdownItemTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: '#EFF6FF',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoIconContainer: {
    marginRight: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#1E40AF',
    lineHeight: 20,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  emptySubtext: {
    marginTop: 4,
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  phucKhaoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  phucKhaoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  phucKhaoIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  phucKhaoInfo: {
    flex: 1,
  },
  phucKhaoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  phucKhaoMeta: {
    fontSize: 13,
    color: '#6B7280',
  },
  phucKhaoDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailRowVertical: {
    marginTop: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
  },
  statusText: {
    color: '#10B981',
  },
  detailContent: {
    fontSize: 14,
    color: '#374151',
    marginTop: 4,
    lineHeight: 20,
  },
  actionButton: {
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  actionButtonOutline: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  detailValueRight: {
    flex: 1,
    textAlign: 'right',
    marginLeft: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalCaption: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E40AF',
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 10,
    minHeight: 64,
    marginTop: 6,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#111827',
  },
  historyRow: {
    borderWidth: 1,
    borderColor: '#F3F4F6',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  historyAction: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  historyText: {
    fontSize: 13,
    color: '#4B5563',
  },
  historyError: {
    fontSize: 14,
    color: '#DC2626',
    textAlign: 'center',
    marginVertical: 16,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  viewOnlyText: {
    flex: 1,
    fontSize: 13,
    fontStyle: 'italic',
    color: '#6B7280',
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  instructionsCard: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  instructionText: {
    fontSize: 14,
    color: '#374151',
    marginLeft: 8,
    flex: 1,
  },
});

export default AppealScreen;
