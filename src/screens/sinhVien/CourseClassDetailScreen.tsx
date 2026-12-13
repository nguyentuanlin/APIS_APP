import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Text } from 'react-native';
import courseRegistrationService, {
  CourseClass,
  ClassAttribute,
} from '../../services/sinhVien/courseRegistrationService';

/** Tham số điều hướng màn 'CourseClassDetail' */
export type CourseClassDetailParams = {
  courseClass: CourseClass;
  /** Học phần đã có lớp đăng ký (không cho đăng ký thêm) */
  isRegistered: boolean;
  planId: string;
  courseId: string;
  /** Chương trình đào tạo đang chọn (bỏ trống = chương trình đang học) */
  programId?: string;
};

// Interface cho lịch học
interface ClassSchedule {
  IDSINHVIEN: string;
  DANGKY_LOPHOCPHAN_ID: string;
  TENHOCPHAN: string;
  IDHOCPHAN: string;
  DANGKY_LOPHOCPHAN_TEN: string;
  BAIHOC: string | null;
  BUOIHOC: string;
  GIANGVIEN: string;
  GIANGVIEN_ID: string;
  GIOBATDAU: number;
  GIOKETTHUC: number;
  IDPHONGHOC: string;
  MAPHONGHOC: string;
  NGAYBATDAU: string;
  NGAYHOC: string;
  NGAYKETTHUC: string;
  PHONGHOC_TEN: string;
  PHUTBATDAU: number;
  PHUTKETTHUC: number;
  SOTIET: number;
  TENLOPHOCPHAN: string;
  TENPHONGHOC: string;
  THU: string;
  THUHOC: string;
  THUOCTINHLOP_ID: string;
  THUOCTINH_TEN: string;
  TIETBATDAU: number;
  TIETKETTHUC: number;
}

const CourseClassDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<{ CourseClassDetail: CourseClassDetailParams }, 'CourseClassDetail'>>();
  const { courseClass, isRegistered, planId, courseId, programId } = route.params;

  const [schedule, setSchedule] = useState<ClassSchedule[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Lớp nhóm (TH/TL…) đi kèm lớp chính có MANHOMLOP — web fetchGroupClasses
  const groupMode = courseRegistrationService.hasGroup(courseClass);
  const [groupAttrs, setGroupAttrs] = useState<ClassAttribute[]>([]);
  const [groupClasses, setGroupClasses] = useState<CourseClass[]>([]);
  const [groupSelected, setGroupSelected] = useState<Record<string, string>>({});
  const [loadingGroup, setLoadingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  const loadGroup = useCallback(async () => {
    if (!groupMode || isRegistered || !courseClass.MANHOMLOP) return;
    setLoadingGroup(true);
    setGroupError(null);
    try {
      const g = await courseRegistrationService.getGroupClasses(
        planId,
        courseId,
        courseClass.MANHOMLOP,
        programId
      );
      setGroupAttrs(g.attributes);
      setGroupClasses(g.classes);
      // Tự chọn lớp đầu tiên còn chỗ của từng thuộc tính (như web)
      const auto: Record<string, string> = {};
      g.attributes.forEach((a) => {
        const first = g.classes.find(
          (c) =>
            String(c.THUOCTINHLOP_ID || '') === a.ID &&
            Number(c.SOTHUCTEDANGKYHOC || 0) < Number(c.SOLUONGDUKIENHOC || 0)
        );
        if (first) auto[a.ID] = first.ID;
      });
      setGroupSelected(auto);
    } catch (e) {
      setGroupError(e instanceof Error ? e.message : 'Không tải được danh sách nhóm lớp');
    } finally {
      setLoadingGroup(false);
    }
  }, [groupMode, isRegistered, courseClass.MANHOMLOP, planId, courseId, programId]);

  useEffect(() => {
    loadClassSchedule();
    loadGroup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadClassSchedule = async () => {
    try {
      setLoadingSchedule(true);
      setScheduleError(null);
      const scheduleData = await courseRegistrationService.getClassSchedule(courseClass.ID);
      setSchedule(scheduleData);
    } catch (error) {
      console.error('[CourseClassDetailScreen] Error loading schedule:', error);
      setSchedule([]);
      setScheduleError(error instanceof Error ? error.message : 'Không thể tải lịch học');
    } finally {
      setLoadingSchedule(false);
    }
  };

  /** Id lớp nhóm đã chọn, chỉ giữ lớp cùng MANHOMLOP với lớp chính (như web) */
  const selectedGroupIds = (): string[] =>
    Object.values(groupSelected).filter((id) => {
      const c = groupClasses.find((x) => x.ID === id);
      return !!c && (c.MANHOMLOP || '') === (courseClass.MANHOMLOP || '');
    });

  const handleRegister = () => {
    let ids: string[] = [courseClass.ID];
    if (groupMode) {
      if (loadingGroup) return;
      const missing = groupAttrs.filter((a) => !groupSelected[a.ID]);
      if (missing.length > 0) {
        Alert.alert('Thiếu lớp', `Vui lòng chọn lớp: ${missing.map((a) => a.TEN).join(', ')}`);
        return;
      }
      ids = [courseClass.ID, ...selectedGroupIds()];
    }
    const groupText =
      ids.length > 1
        ? `\n\nĐăng ký cùng lúc ${ids.length} lớp trong nhóm:\n${ids
            .map((id) => (id === courseClass.ID ? courseClass : groupClasses.find((c) => c.ID === id)))
            .filter(Boolean)
            .map((c) => `• ${(c as CourseClass).TENLOP}`)
            .join('\n')}`
        : '';
    Alert.alert(
      'Xác nhận đăng ký',
      `Bạn có chắc chắn muốn đăng ký lớp học phần:\n"${courseClass.TENLOP}"?${groupText}\n\nHọc phí: ${courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            try {
              setSubmitting(true);
              const result = await courseRegistrationService.registerCourse(
                planId,
                courseId,
                ids.length > 1 ? ids : courseClass.ID,
                courseClass
              );
              setSubmitting(false);
              if (result.Success) {
                Alert.alert('Thành công', result.Message || 'Đăng ký thành công!', [
                  { text: 'OK', onPress: () => navigation.goBack() },
                ]);
              } else {
                Alert.alert('Không thành công', result.Message || 'Đăng ký không thành công. Vui lòng thử lại.');
                loadGroup();
              }
            } catch (error) {
              setSubmitting(false);
              console.error('[CourseClassDetailScreen] Error registering course:', error);
              Alert.alert('Lỗi', 'Không thể đăng ký học phần');
            }
          },
        },
      ]
    );
  };

  const renderGroupSection = () => {
    if (!groupMode || isRegistered) return null;
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Chọn lớp trong nhóm</Text>
        <Text style={styles.groupHint}>
          Lớp này đi kèm lớp thực hành / thảo luận. Chọn một lớp cho mỗi loại bên dưới, các lớp sẽ được đăng ký cùng
          lúc.
        </Text>
        {loadingGroup ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#3B82F6" />
            <Text style={styles.loadingText}>Đang tải lớp trong nhóm...</Text>
          </View>
        ) : groupError ? (
          <View style={styles.groupError}>
            <MaterialIcons name="error-outline" size={18} color="#DC2626" />
            <Text style={styles.groupErrorText}>{groupError}</Text>
            <TouchableOpacity onPress={loadGroup}>
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : groupAttrs.length === 0 ? (
          <Text style={styles.groupHint}>Nhóm không có lớp đi kèm cần chọn.</Text>
        ) : (
          groupAttrs.map((a) => {
            const list = groupClasses.filter((c) => String(c.THUOCTINHLOP_ID || '') === a.ID);
            return (
              <View key={a.ID} style={[styles.infoCard, { marginBottom: 12 }]}>
                <Text style={styles.groupAttrTitle}>{a.TEN}</Text>
                {list.length === 0 ? (
                  <Text style={styles.groupHint}>Chưa có lớp {a.TEN} đang mở</Text>
                ) : (
                  list.map((c) => {
                    const actual = Number(c.SOTHUCTEDANGKYHOC || 0);
                    const expected = Number(c.SOLUONGDUKIENHOC || 0);
                    const full = expected > 0 && actual >= expected;
                    const active = groupSelected[a.ID] === c.ID;
                    return (
                      <TouchableOpacity
                        key={c.ID}
                        style={[styles.groupOption, active && styles.groupOptionActive, full && styles.groupOptionFull]}
                        onPress={() => setGroupSelected((prev) => ({ ...prev, [a.ID]: c.ID }))}
                        disabled={full || submitting}
                      >
                        <MaterialIcons
                          name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
                          size={20}
                          color={full ? '#9CA3AF' : '#2563EB'}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.groupOptionTitle}>{c.TENLOP}</Text>
                          <Text style={styles.groupOptionMeta}>
                            {c.THUHOC ? `${courseRegistrationService.formatStudyDays(String(c.THUHOC))} • ` : ''}
                            {actual}/{expected || '-'}
                            {full ? ' (Đã đầy)' : ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            );
          })
        )}
      </View>
    );
  };

  const isFull =
    Number(courseClass.SOLUONGDUKIENHOC) > 0 &&
    Number(courseClass.SOTHUCTEDANGKYHOC) >= Number(courseClass.SOLUONGDUKIENHOC);

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chi tiết lớp học phần</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Class Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thông tin lớp</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Tên lớp:</Text>
              <Text style={styles.infoValue}>{courseClass.TENLOP}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mã lớp:</Text>
              <Text style={styles.infoValue}>{courseClass.MALOP}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Loại lớp:</Text>
              <Text style={styles.infoValue}>{courseClass.THUOCTINHLOP_TEN}</Text>
            </View>
          </View>
        </View>

        {/* Schedule Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thời gian học</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Ngày bắt đầu:</Text>
              <Text style={styles.infoValue}>
                {courseRegistrationService.formatDate(courseClass.NGAYBATDAU)}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Ngày kết thúc:</Text>
              <Text style={styles.infoValue}>
                {courseRegistrationService.formatDate(courseClass.NGAYKETTHUC)}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Thứ học:</Text>
              <Text style={styles.infoValue}>
                {courseRegistrationService.formatStudyDays(courseClass.THUHOC)}
              </Text>
            </View>
          </View>
        </View>

        {/* Enrollment Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thông tin đăng ký</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Sĩ số:</Text>
              <Text style={[
                styles.infoValue,
                isFull && styles.fullEnrollment
              ]}>
                {courseClass.SOTHUCTEDANGKYHOC}/{courseClass.SOLUONGDUKIENHOC}
                {isFull && ' (Đã đầy)'}
              </Text>
            </View>
            <View style={styles.enrollmentBar}>
              <View 
                style={[
                  styles.enrollmentProgress,
                  { 
                    width: `${Number(courseClass.SOLUONGDUKIENHOC) > 0 ? Math.min((Number(courseClass.SOTHUCTEDANGKYHOC) / Number(courseClass.SOLUONGDUKIENHOC)) * 100, 100) : 0}%`,
                    backgroundColor: isFull ? '#EF4444' : '#10B981'
                  }
                ]} 
              />
            </View>
          </View>
        </View>

        {renderGroupSection()}

        {/* Fee Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Học phí</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Học phí gốc:</Text>
              <Text style={styles.infoValue}>
                {courseRegistrationService.formatMoney(courseClass.PHIPHAINOP)}
              </Text>
            </View>
            {Number(courseClass.PHIDUOCMIEN) > 0 && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Được miễn:</Text>
                <Text style={[styles.infoValue, styles.discountText]}>
                  -{courseRegistrationService.formatMoney(courseClass.PHIDUOCMIEN)}
                </Text>
              </View>
            )}
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.totalLabel}>Phải nộp:</Text>
              <Text style={styles.totalValue}>
                {courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}
              </Text>
            </View>
          </View>
        </View>

        {/* Schedule Table */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Lịch học chi tiết</Text>
          {loadingSchedule ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Đang tải lịch học...</Text>
            </View>
          ) : scheduleError ? (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="error-outline" size={48} color="#F87171" />
              <Text style={styles.emptyText}>{scheduleError}</Text>
              <TouchableOpacity onPress={loadClassSchedule}>
                <Text style={styles.retryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : schedule.length > 0 ? (
            <View style={styles.scheduleContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.scheduleTable}>
                  {/* Table Header */}
                  <View style={styles.tableHeader}>
                    <Text style={[styles.tableHeaderCell, styles.sttColumn]}>STT</Text>
                    <Text style={[styles.tableHeaderCell, styles.sessionColumn]}>Buổi học</Text>
                    <Text style={[styles.tableHeaderCell, styles.dateColumn]}>Ngày bắt đầu</Text>
                    <Text style={[styles.tableHeaderCell, styles.dateColumn]}>Ngày kết thúc</Text>
                    <Text style={[styles.tableHeaderCell, styles.dayColumn]}>Thứ</Text>
                    <Text style={[styles.tableHeaderCell, styles.periodColumn]}>Số tiết</Text>
                    <Text style={[styles.tableHeaderCell, styles.periodColumn]}>Tiết bắt đầu</Text>
                    <Text style={[styles.tableHeaderCell, styles.periodColumn]}>Tiết kết thúc</Text>
                    <Text style={[styles.tableHeaderCell, styles.timeColumn]}>Giờ, phút bắt đầu</Text>
                    <Text style={[styles.tableHeaderCell, styles.timeColumn]}>Giờ, phút kết thúc</Text>
                    <Text style={[styles.tableHeaderCell, styles.roomColumn]}>Phòng học</Text>
                    <Text style={[styles.tableHeaderCell, styles.instructorColumn]}>Giảng viên</Text>
                    <Text style={[styles.tableHeaderCell, styles.typeColumn]}>Kiểu học</Text>
                  </View>

                  {/* Table Rows */}
                  {schedule.map((item, index) => (
                    <View key={index} style={styles.tableRow}>
                      <Text style={[styles.tableCell, styles.sttColumn]}>{index + 1}</Text>
                      <Text style={[styles.tableCell, styles.sessionColumn]}>{item.BUOIHOC}</Text>
                      <Text style={[styles.tableCell, styles.dateColumn]}>
                        {courseRegistrationService.formatDate(item.NGAYBATDAU)}
                      </Text>
                      <Text style={[styles.tableCell, styles.dateColumn]}>
                        {courseRegistrationService.formatDate(item.NGAYKETTHUC)}
                      </Text>
                      <Text style={[styles.tableCell, styles.dayColumn]}>
                        {item.THU} - {courseRegistrationService.formatDate(item.NGAYHOC)}
                      </Text>
                      <Text style={[styles.tableCell, styles.periodColumn]}>{item.SOTIET}</Text>
                      <Text style={[styles.tableCell, styles.periodColumn]}>{item.TIETBATDAU}</Text>
                      <Text style={[styles.tableCell, styles.periodColumn]}>{item.TIETKETTHUC}</Text>
                      <Text style={[styles.tableCell, styles.timeColumn]}>
                        {item.GIOBATDAU}:{String(item.PHUTBATDAU ?? 0).padStart(2, '0')}
                      </Text>
                      <Text style={[styles.tableCell, styles.timeColumn]}>
                        {item.GIOKETTHUC}:{String(item.PHUTKETTHUC ?? 0).padStart(2, '0')}
                      </Text>
                      <Text style={[styles.tableCell, styles.roomColumn]}>{item.TENPHONGHOC}</Text>
                      <Text style={[styles.tableCell, styles.instructorColumn]}>{item.GIANGVIEN}</Text>
                      <Text style={[styles.tableCell, styles.typeColumn]}>{item.THUOCTINH_TEN}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="event-busy" size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>Không có lịch học</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Action Button */}
      <View style={styles.actionContainer}>
        {isRegistered ? (
          <View style={styles.registeredContainer}>
            <MaterialIcons name="check-circle" size={24} color="#10B981" />
            <Text style={styles.registeredText}>Bạn đã đăng ký học phần này</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.registerButton,
              (isFull || submitting || loadingGroup) && styles.disabledButton
            ]}
            onPress={handleRegister}
            disabled={isFull || submitting || loadingGroup}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <MaterialIcons name={isFull ? 'block' : groupMode ? 'layers' : 'add'} size={20} color="#FFFFFF" />
            )}
            <Text style={styles.registerButtonText}>
              {isFull
                ? 'Lớp đã đầy'
                : groupMode
                ? `Đăng ký ${1 + selectedGroupIds().length} lớp trong nhóm`
                : 'Đăng ký lớp này'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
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
    fontWeight: '600',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  fullEnrollment: {
    color: '#EF4444',
  },
  enrollmentBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 8,
  },
  enrollmentProgress: {
    height: '100%',
    borderRadius: 4,
  },
  discountText: {
    color: '#10B981',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3B82F6',
    flex: 2,
    textAlign: 'right',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
  },
  scheduleContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  scheduleTable: {
    minWidth: 1050, // Tổng width các cột: 35+60+85+85+110+50+50+50+70+70+90+110+130 = ~995, thêm padding
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingVertical: 12,
    marginBottom: 8,
  },
  tableHeaderCell: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingVertical: 12,
  },
  tableCell: {
    fontSize: 12,
    color: '#374151',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  sttColumn: {
    width: 35,
  },
  sessionColumn: {
    width: 60,
  },
  dateColumn: {
    width: 85,
  },
  dayColumn: {
    width: 110,
  },
  periodColumn: {
    width: 50,
  },
  timeColumn: {
    width: 70,
  },
  roomColumn: {
    width: 90,
  },
  instructorColumn: {
    width: 110,
  },
  typeColumn: {
    width: 130,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 12,
  },
  actionContainer: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  registeredContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#D1FAE5',
    borderRadius: 12,
  },
  registeredText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 8,
  },
  registerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  disabledButton: {
    backgroundColor: '#9CA3AF',
  },
  registerButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  groupHint: { fontSize: 13, color: '#6B7280', marginBottom: 8 },
  groupError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
  },
  groupErrorText: { flex: 1, color: '#991B1B', fontSize: 13 },
  retryText: { color: '#2563EB', fontWeight: '600', fontSize: 14, marginTop: 4 },
  groupAttrTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  groupOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  groupOptionActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  groupOptionFull: { opacity: 0.5 },
  groupOptionTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  groupOptionMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
});

export default CourseClassDetailScreen;