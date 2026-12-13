import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Text } from 'react-native';
import registrationResultService, { KeHoachDangKy, LopHocPhan } from '../../services/sinhVien/registrationResultService';
import { ThoiGianItem } from '../../services/sinhVien/appealService';
import AttendanceModal from '../../components/AttendanceModal';
import ProcessScoreModal from '../../components/ProcessScoreModal';
import CourseDetailModal from '../../components/CourseDetailModal';
import registrationConfirmService, {
  ConfirmLookupItem,
  ConfirmHistoryRow,
  ConfirmSourceRow,
} from '../../services/sinhVien/registrationConfirmService';

/** Hộp xác nhận kết quả đăng ký: danh sách mã sản phẩm (mỗi môn 1 mã) + tiêu đề */
type ConfirmTarget = { productIds: string[]; title: string };

const RegistrationResultScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [thoiGianList, setThoiGianList] = useState<ThoiGianItem[]>([]);
  const [selectedThoiGian, setSelectedThoiGian] = useState<string | null>(null);
  const [keHoachList, setKeHoachList] = useState<KeHoachDangKy[]>([]);
  const [selectedKeHoach, setSelectedKeHoach] = useState<string | null>(null);
  const [lopHocPhanList, setLopHocPhanList] = useState<LopHocPhan[]>([]);
  const [loadingKeHoach, setLoadingKeHoach] = useState(false);
  const [loadingLopHocPhan, setLoadingLopHocPhan] = useState(false);
  const [showThoiGianDropdown, setShowThoiGianDropdown] = useState(false);
  const [showKeHoachDropdown, setShowKeHoachDropdown] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [showProcessScoreModal, setShowProcessScoreModal] = useState(false);
  const [showCourseDetailModal, setShowCourseDetailModal] = useState(false);
  const [selectedLopHocPhan, setSelectedLopHocPhan] = useState<{ id: string; ten: string } | null>(null);
  const [lopHocPhanError, setLopHocPhanError] = useState<string | null>(null);

  // Xác nhận kết quả đăng ký (web tracuu: "Xác nhận tất cả" / "Xác nhận" từng môn)
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [confirmTypes, setConfirmTypes] = useState<ConfirmLookupItem[]>([]);
  const [confirmTypeId, setConfirmTypeId] = useState('');
  const [confirmStatuses, setConfirmStatuses] = useState<ConfirmLookupItem[]>([]);
  const [confirmStatusId, setConfirmStatusId] = useState('');
  const [confirmHistory, setConfirmHistory] = useState<ConfirmHistoryRow[]>([]);
  const [loadingConfirmTypes, setLoadingConfirmTypes] = useState(false);
  const [loadingConfirmStatuses, setLoadingConfirmStatuses] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [savingConfirm, setSavingConfirm] = useState(false);

  useEffect(() => {
    loadThoiGian();
  }, []);

  const loadThoiGian = async () => {
    try {
      setLoading(true);
      const data = await registrationResultService.getThoiGianDangKy();
      // Lọc trùng - chỉ giữ học kỳ chính (không có dấu phẩy)
      const filteredData = data.filter((item) => !item.THOIGIAN.includes(','));
      setThoiGianList(filteredData as ThoiGianItem[]);

      // Auto select first
      if (filteredData.length > 0) {
        setSelectedThoiGian(filteredData[0].ID);
        loadKeHoach(filteredData[0].ID);
      }
    } catch (error) {
      console.error('Error loading thoi gian:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadKeHoach = async (thoiGianId: string) => {
    try {
      setLoadingKeHoach(true);
      const data = await registrationResultService.getKeHoachDangKyList(thoiGianId);
      setKeHoachList(data);
      
      // Auto select first item
      if (data.length > 0) {
        setSelectedKeHoach(data[0].ID);
        loadLopHocPhan(thoiGianId, data[0].ID);
      } else {
        setSelectedKeHoach(null);
        setLopHocPhanList([]);
      }
    } catch (error) {
      console.error('Error loading ke hoach:', error);
    } finally {
      setLoadingKeHoach(false);
    }
  };

  const loadLopHocPhan = async (thoiGianId: string, keHoachId: string) => {
    try {
      setLoadingLopHocPhan(true);
      setLopHocPhanError(null);
      const data = await registrationResultService.getKetQuaDangKy(thoiGianId, keHoachId);
      setLopHocPhanList(data);
    } catch (error) {
      console.error('Error loading lop hoc phan:', error);
      setLopHocPhanList([]);
      setLopHocPhanError(error instanceof Error ? error.message : 'Không tải được kết quả đăng ký');
    } finally {
      setLoadingLopHocPhan(false);
    }
  };

  const handleThoiGianChange = (value: string) => {
    setSelectedThoiGian(value);
    setShowThoiGianDropdown(false);
    loadKeHoach(value);
  };

  const handleKeHoachChange = (value: string) => {
    setSelectedKeHoach(value);
    setShowKeHoachDropdown(false);
    if (selectedThoiGian) loadLopHocPhan(selectedThoiGian, value);
  };

  const handleXem = () => {
    if (selectedThoiGian && selectedKeHoach) {
      loadLopHocPhan(selectedThoiGian, selectedKeHoach);
    } else {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn học kỳ và kế hoạch trước');
    }
  };

  /** Mỗi môn (DAOTAO_HOCPHAN_ID) → 1 mã sản phẩm lấy từ dòng đầu của môn (như web) */
  const productIdsAllSubjects = (): string[] => {
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const row of lopHocPhanList) {
      if (seen.has(row.DAOTAO_HOCPHAN_ID)) continue;
      seen.add(row.DAOTAO_HOCPHAN_ID);
      const pid = registrationConfirmService.makeProductId(row as LopHocPhan & ConfirmSourceRow);
      if (pid) ids.push(pid);
    }
    return ids;
  };

  const loadConfirmStatuses = async (typeId: string, target: ConfirmTarget) => {
    setConfirmTypeId(typeId);
    setConfirmStatuses([]);
    setConfirmStatusId('');
    setConfirmHistory([]);
    setConfirmError(null);
    if (!typeId) return;
    try {
      setLoadingConfirmStatuses(true);
      const [sts, hist] = await Promise.all([
        registrationConfirmService.getConfirmStatuses(typeId),
        target.productIds.length === 1
          ? registrationConfirmService.getConfirmHistory(target.productIds[0], typeId).catch(() => [])
          : Promise.resolve([] as ConfirmHistoryRow[]),
      ]);
      setConfirmStatuses(sts);
      setConfirmStatusId(sts[0]?.ID ?? '');
      setConfirmHistory(hist);
    } catch (e) {
      setConfirmError(e instanceof Error ? e.message : 'Không tải được trạng thái xác nhận');
    } finally {
      setLoadingConfirmStatuses(false);
    }
  };

  const openConfirm = async (target: ConfirmTarget) => {
    if (target.productIds.length === 0) {
      Alert.alert('Thông báo', 'Chưa có kết quả đăng ký để xác nhận');
      return;
    }
    setConfirmTarget(target);
    setConfirmError(null);
    let types = confirmTypes;
    if (types.length === 0) {
      try {
        setLoadingConfirmTypes(true);
        types = await registrationConfirmService.getConfirmTypes();
        setConfirmTypes(types);
      } catch (e) {
        setConfirmError(e instanceof Error ? e.message : 'Không tải được loại xác nhận');
        return;
      } finally {
        setLoadingConfirmTypes(false);
      }
    }
    await loadConfirmStatuses(types[0]?.ID ?? '', target);
  };

  const handleXacNhanTatCa = () => {
    const ids = productIdsAllSubjects();
    openConfirm({ productIds: ids, title: `Xác nhận ${ids.length} kết quả đăng ký` });
  };

  const handleXacNhanMon = (item: LopHocPhan) => {
    const pid = registrationConfirmService.makeProductId(item as LopHocPhan & ConfirmSourceRow);
    openConfirm({ productIds: pid ? [pid] : [], title: `Xác nhận - ${item.DAOTAO_HOCPHAN_TEN}` });
  };

  const closeConfirm = () => {
    if (savingConfirm) return;
    setConfirmTarget(null);
  };

  const submitConfirm = () => {
    if (!confirmTarget) return;
    if (!confirmTypeId || !confirmStatusId) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn loại và trạng thái xác nhận');
      return;
    }
    const statusName = confirmStatuses.find((x) => x.ID === confirmStatusId)?.TEN || '';
    const n = confirmTarget.productIds.length;
    Alert.alert(
      'Xác nhận',
      `Ghi trạng thái "${statusName}" cho ${n} môn đã đăng ký?`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            try {
              setSavingConfirm(true);
              const r = await registrationConfirmService.saveConfirms({
                productIds: confirmTarget.productIds,
                typeId: confirmTypeId,
                statusId: confirmStatusId,
              });
              setSavingConfirm(false);
              if (r.Success) {
                setConfirmTarget(null);
                Alert.alert(
                  r.succeeded < r.total ? 'Thông báo' : 'Thành công',
                  `Xác nhận ${r.succeeded}/${r.total} thành công.${r.Message ? ` ${r.Message}` : ''}`
                );
              } else {
                Alert.alert('Không thành công', r.Message || 'Xác nhận thất bại. Vui lòng thử lại.');
              }
            } catch (e) {
              setSavingConfirm(false);
              Alert.alert('Lỗi', e instanceof Error ? e.message : 'Xác nhận thất bại');
            }
          },
        },
      ]
    );
  };

  const getSelectedThoiGianLabel = () => {
    const selected = thoiGianList.find(item => item.ID === selectedThoiGian);
    return selected ? selected.THOIGIAN.replace(/_/g, ' - ') : 'Chọn học kỳ';
  };

  const getSelectedKeHoachLabel = () => {
    const selected = keHoachList.find((item) => item.ID === selectedKeHoach);
    if (!selected) return 'Chọn kế hoạch';
    return selected.MAKEHOACH || selected.TENKEHOACH || selected.ID;
  };

  const getTotalCredits = () => {
    if (lopHocPhanList.length === 0) return 0;
    return lopHocPhanList[0]?.SOTINCHIDADANGKY || 0;
  };

  const getMaxCredits = () => {
    const keHoach = keHoachList.find(item => item.ID === selectedKeHoach);
    return keHoach?.SOTINCHITOIDA || 0;
  };

  const handleViewAttendance = (lopHocPhanId: string, lopHocPhanTen: string) => {
    setSelectedLopHocPhan({ id: lopHocPhanId, ten: lopHocPhanTen });
    setShowAttendanceModal(true);
  };

  const handleViewProcessScore = (lopHocPhanId: string, lopHocPhanTen: string) => {
    setSelectedLopHocPhan({ id: lopHocPhanId, ten: lopHocPhanTen });
    setShowProcessScoreModal(true);
  };

  const handleViewCourseDetail = (lopHocPhanId: string, lopHocPhanTen: string) => {
    setSelectedLopHocPhan({ id: lopHocPhanId, ten: lopHocPhanTen });
    setShowCourseDetailModal(true);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Tra cứu kết quả đăng ký</Text>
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
          <Text style={styles.headerTitle}>Tra cứu kết quả đăng ký</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Filter Card */}
        <View style={styles.filterCard}>
          <Text style={styles.filterLabel}>Kế hoạch đăng ký học</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => {
              setShowKeHoachDropdown(false);
              setShowThoiGianDropdown(!showThoiGianDropdown);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownButtonText}>{getSelectedThoiGianLabel()}</Text>
            <MaterialIcons
              name={showThoiGianDropdown ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={24}
              color="#6B7280"
            />
          </TouchableOpacity>

          {showThoiGianDropdown && (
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

          {/* Dropdown Kế hoạch */}
          <Text style={[styles.filterLabel, { marginTop: 12 }]}>Kế hoạch chi tiết</Text>
          <TouchableOpacity
            style={[
              styles.dropdownButton,
              (loadingKeHoach || keHoachList.length === 0) && styles.dropdownDisabled,
            ]}
            onPress={() => {
              setShowThoiGianDropdown(false);
              if (keHoachList.length > 0) setShowKeHoachDropdown(!showKeHoachDropdown);
            }}
            disabled={loadingKeHoach || keHoachList.length === 0}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownButtonText}>
              {loadingKeHoach
                ? 'Đang tải...'
                : keHoachList.length === 0
                ? '-- Không có kế hoạch --'
                : getSelectedKeHoachLabel()}
            </Text>
            <MaterialIcons
              name={showKeHoachDropdown ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={24}
              color="#6B7280"
            />
          </TouchableOpacity>

          {showKeHoachDropdown && (
            <View style={styles.dropdownContainer}>
              <ScrollView
                style={styles.dropdownList}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={true}
                bounces={false}
              >
                {keHoachList.map((item) => (
                  <TouchableOpacity
                    key={item.ID}
                    style={[
                      styles.dropdownItem,
                      selectedKeHoach === item.ID && styles.dropdownItemSelected,
                    ]}
                    onPress={() => handleKeHoachChange(item.ID)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedKeHoach === item.ID && styles.dropdownItemTextSelected,
                      ]}
                    >
                      {item.MAKEHOACH || item.TENKEHOACH || item.ID}
                    </Text>
                    {selectedKeHoach === item.ID && (
                      <MaterialIcons name="check" size={20} color="#3B82F6" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Action buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.btnXem}
              onPress={handleXem}
              disabled={loadingLopHocPhan}
              activeOpacity={0.7}
            >
              {loadingLopHocPhan ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialIcons name="search" size={18} color="#FFFFFF" />
                  <Text style={styles.btnXemText}>Xem</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnConfirmAll, lopHocPhanList.length === 0 && styles.dropdownDisabled]}
              onPress={handleXacNhanTatCa}
              disabled={lopHocPhanList.length === 0 || loadingLopHocPhan}
              activeOpacity={0.7}
            >
              <MaterialIcons name="check-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.btnConfirmAllText}>Xác nhận tất cả</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Summary Card */}
        {selectedKeHoach && (
          <View style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <MaterialIcons name="school" size={24} color="#3B82F6" />
              <Text style={styles.summaryTitle}>Tổng quan đăng ký</Text>
            </View>
            <View style={styles.summaryContent}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Số tín chỉ đã đăng ký:</Text>
                <Text style={styles.summaryValue}>{getTotalCredits()}/{getMaxCredits()}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Số môn học:</Text>
                <Text style={styles.summaryValue}>{lopHocPhanList.length}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Course List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Danh sách môn học ({lopHocPhanList.length})
          </Text>

          {loadingLopHocPhan ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3B82F6" />
            </View>
          ) : lopHocPhanError ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="error-outline" size={48} color="#F87171" />
              <Text style={styles.emptyText}>Không tải được kết quả đăng ký</Text>
              <Text style={styles.emptySubtext}>{lopHocPhanError}</Text>
            </View>
          ) : lopHocPhanList.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="inbox" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Chưa có môn học nào</Text>
              <Text style={styles.emptySubtext}>
                Bạn chưa đăng ký môn học nào trong kỳ này
              </Text>
            </View>
          ) : (
            lopHocPhanList.map((item, index) => (
              <View key={item.ID} style={styles.courseCard}>
                <View style={styles.courseHeader}>
                  <View style={styles.courseNumber}>
                    <Text style={styles.courseNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.courseInfo}>
                    <Text style={styles.courseTitle}>{item.DAOTAO_HOCPHAN_TEN}</Text>
                    <Text style={styles.courseMeta}>
                      {item.DAOTAO_HOCPHAN_MA} • {item.DANGKY_LOPHOCPHAN_MA}
                    </Text>
                  </View>
                </View>

                <View style={styles.courseDetails}>
                  <View style={styles.detailRow}>
                    <MaterialIcons name="person" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>{item.GIANGVIEN}</Text>
                  </View>
                  
                  {item.THUHOC && (
                    <View style={styles.detailRow}>
                      <MaterialIcons name="calendar-today" size={16} color="#6B7280" />
                      <Text style={styles.detailText}>Thứ {item.THUHOC}</Text>
                    </View>
                  )}

                  {item.THUHOC_TIETHOC && (
                    <View style={styles.detailRow}>
                      <MaterialIcons name="schedule" size={16} color="#6B7280" />
                      <Text style={styles.detailText}>{item.THUHOC_TIETHOC}</Text>
                    </View>
                  )}

                  <View style={styles.detailRow}>
                    <MaterialIcons name="date-range" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      {item.NGAYBATDAU} - {item.NGAYKETTHUC}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <MaterialIcons name="class" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>{item.THUOCTINHLOP_TEN}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <MaterialIcons name="people" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      {item.SOTHUCTEDANGKYHOC}/{item.SOLUONGDUKIENHOC} sinh viên
                    </Text>
                  </View>
                </View>

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleViewAttendance(item.DANGKY_LOPHOCPHAN_ID, item.DAOTAO_HOCPHAN_TEN)}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="fact-check" size={18} color="#3B82F6" />
                    <Text style={styles.actionButtonText}>Điểm danh</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleViewProcessScore(item.DANGKY_LOPHOCPHAN_ID, item.DAOTAO_HOCPHAN_TEN)}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="assessment" size={18} color="#10B981" />
                    <Text style={[styles.actionButtonText, { color: '#10B981' }]}>Điểm quá trình</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[styles.detailButton, styles.flexButton]}
                    onPress={() => handleViewCourseDetail(item.DANGKY_LOPHOCPHAN_ID, item.DAOTAO_HOCPHAN_TEN)}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="visibility" size={18} color="#F59E0B" />
                    <Text style={[styles.actionButtonText, { color: '#F59E0B' }]}>Xem chi tiết</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.detailButton, styles.flexButton, styles.confirmOneButton]}
                    onPress={() => handleXacNhanMon(item)}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="check-circle-outline" size={18} color="#059669" />
                    <Text style={[styles.actionButtonText, { color: '#059669' }]}>Xác nhận</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Attendance Modal */}
      {selectedLopHocPhan && (
        <>
          <AttendanceModal
            visible={showAttendanceModal}
            onClose={() => setShowAttendanceModal(false)}
            lopHocPhanId={selectedLopHocPhan.id}
            lopHocPhanTen={selectedLopHocPhan.ten}
          />
          <ProcessScoreModal
            visible={showProcessScoreModal}
            onClose={() => setShowProcessScoreModal(false)}
            lopHocPhanId={selectedLopHocPhan.id}
            lopHocPhanTen={selectedLopHocPhan.ten}
          />
          <CourseDetailModal
            visible={showCourseDetailModal}
            onClose={() => setShowCourseDetailModal(false)}
            lopHocPhanId={selectedLopHocPhan.id}
            lopHocPhanTen={selectedLopHocPhan.ten}
          />
        </>
      )}

      {/* Xác nhận kết quả đăng ký */}
      <Modal visible={!!confirmTarget} transparent animationType="slide" onRequestClose={closeConfirm}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {confirmTarget?.title || 'Xác nhận kết quả đăng ký'}
              </Text>
              <TouchableOpacity onPress={closeConfirm} disabled={savingConfirm}>
                <MaterialIcons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {confirmError ? (
                <View style={styles.modalError}>
                  <MaterialIcons name="error-outline" size={18} color="#DC2626" />
                  <Text style={styles.modalErrorText}>{confirmError}</Text>
                </View>
              ) : null}

              <Text style={styles.filterLabel}>Loại xác nhận</Text>
              {loadingConfirmTypes ? (
                <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 8 }} />
              ) : confirmTypes.length === 0 ? (
                <Text style={styles.emptySubtext}>Chưa có loại xác nhận</Text>
              ) : (
                <View style={styles.chipWrap}>
                  {confirmTypes.map((t) => (
                    <TouchableOpacity
                      key={t.ID}
                      style={[styles.chip, confirmTypeId === t.ID && styles.chipActive]}
                      onPress={() => confirmTarget && loadConfirmStatuses(t.ID, confirmTarget)}
                      disabled={savingConfirm}
                    >
                      <Text style={[styles.chipText, confirmTypeId === t.ID && styles.chipTextActive]}>{t.TEN}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text style={[styles.filterLabel, { marginTop: 12 }]}>Trạng thái xác nhận</Text>
              {loadingConfirmStatuses ? (
                <ActivityIndicator size="small" color="#3B82F6" style={{ marginVertical: 8 }} />
              ) : confirmStatuses.length === 0 ? (
                <Text style={styles.emptySubtext}>
                  {confirmTypeId ? 'Loại này chưa có trạng thái' : 'Chọn loại xác nhận trước'}
                </Text>
              ) : (
                <View style={styles.chipWrap}>
                  {confirmStatuses.map((t) => (
                    <TouchableOpacity
                      key={t.ID}
                      style={[styles.chip, confirmStatusId === t.ID && styles.chipActive]}
                      onPress={() => setConfirmStatusId(t.ID)}
                      disabled={savingConfirm}
                    >
                      <Text style={[styles.chipText, confirmStatusId === t.ID && styles.chipTextActive]}>{t.TEN}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {confirmTarget && confirmTarget.productIds.length > 1 && (
                <Text style={styles.modalHint}>
                  Trạng thái chọn ở trên sẽ được ghi cho {confirmTarget.productIds.length} môn đã đăng ký.
                </Text>
              )}

              {confirmTarget && confirmTarget.productIds.length === 1 && !loadingConfirmStatuses && (
                <View style={{ marginTop: 16 }}>
                  <Text style={styles.filterLabel}>Lịch sử xác nhận</Text>
                  {confirmHistory.length === 0 ? (
                    <Text style={styles.emptySubtext}>Chưa có lần xác nhận nào</Text>
                  ) : (
                    confirmHistory.map((h, i) => (
                      <View key={i} style={styles.historyRow}>
                        <Text style={styles.historyAction}>{h.HANHDONG_TEN || '-'}</Text>
                        <Text style={styles.historyMeta}>
                          {h.NGUOIXACNHAN_TENDAYDU || '-'} • {h.NGAYTAO_DD_MM_YYYY || '-'}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.btnConfirmAll,
                styles.modalSubmit,
                (!confirmTypeId || !confirmStatusId || savingConfirm) && styles.dropdownDisabled,
              ]}
              onPress={submitConfirm}
              disabled={!confirmTypeId || !confirmStatusId || savingConfirm}
            >
              {savingConfirm ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialIcons name="check" size={18} color="#FFFFFF" />
                  <Text style={styles.btnConfirmAllText}>Đồng ý</Text>
                </>
              )}
            </TouchableOpacity>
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
  dropdownDisabled: { opacity: 0.5, backgroundColor: '#F3F4F6' },
  actionRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  btnXem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E40AF',
    paddingVertical: 12,
    borderRadius: 8,
  },
  btnXemText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 6, fontSize: 13 },
  btnConfirmAll: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 8,
  },
  btnConfirmAllText: { color: '#FFFFFF', fontWeight: '700', marginLeft: 6, fontSize: 13 },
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
  summaryCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    marginLeft: 8,
  },
  summaryContent: {
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3B82F6',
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
  courseCard: {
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
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  courseNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  courseNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  courseInfo: {
    flex: 1,
  },
  courseTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  courseMeta: {
    fontSize: 13,
    color: '#6B7280',
  },
  courseDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3B82F6',
  },
  detailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3C7',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  flexButton: { flex: 1 },
  confirmOneButton: { backgroundColor: '#D1FAE5' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },
  modalBody: { flexGrow: 0 },
  modalError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    gap: 6,
  },
  modalErrorText: { flex: 1, color: '#991B1B', fontSize: 13 },
  modalHint: { marginTop: 12, fontSize: 13, color: '#6B7280' },
  modalSubmit: { flex: 0, marginTop: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  chipActive: { borderColor: '#3B82F6', backgroundColor: '#EFF6FF' },
  chipText: { fontSize: 13, color: '#374151' },
  chipTextActive: { color: '#1D4ED8', fontWeight: '600' },
  historyRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  historyAction: { fontSize: 14, fontWeight: '600', color: '#111827' },
  historyMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
});

export default RegistrationResultScreen;
