import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Text } from 'react-native';
import courseRegistrationService, {
  RegistrationPlan,
  Course,
  CourseClass,
  StudyDay,
  Instructor,
  RegProgram,
  RegFinance,
} from '../../services/sinhVien/courseRegistrationService';
import RegistrationSummary from '../../components/RegistrationSummary';
import CourseFilterModal from '../../components/CourseFilterModal';
import type { CourseClassDetailParams } from './CourseClassDetailScreen';
import type { RegisteredClassesParams } from './RegisteredClassesScreen';

interface FilterOptions {
  studyDays: number[];
  registrationMethod: 'all' | 'registered' | 'available';
  searchText: string;
}

type NavLike = {
  navigate: (name: string, params?: object) => void;
  goBack: () => void;
  addListener: (event: 'focus', cb: () => void) => () => void;
};

// Thứ 2 → Chủ nhật (8) — dùng cho bộ lọc thứ học (lọc tại máy trên danh sách lớp đang mở)
const ALL_STUDY_DAYS: StudyDay[] = [2, 3, 4, 5, 6, 7, 8].map((d) => ({ THUHOC: d }));
const NO_INSTRUCTORS: Instructor[] = [];

type FinanceView = 'balance' | 'extra';

const CourseRegistrationScreen = () => {
  const navigation = useNavigation() as unknown as NavLike;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [programs, setPrograms] = useState<RegProgram[]>([]);
  const [programId, setProgramId] = useState<string>('');
  const [registrationPlans, setRegistrationPlans] = useState<RegistrationPlan[]>([]);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<RegistrationPlan | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseClasses, setCourseClasses] = useState<CourseClass[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<FilterOptions>({
    studyDays: [],
    registrationMethod: 'all',
    searchText: '',
  });
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);

  // Tình trạng tài chính + số lớp đã đăng ký của kế hoạch đang chọn
  const [finance, setFinance] = useState<RegFinance | null>(null);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [loadingFinance, setLoadingFinance] = useState(false);
  const [financeView, setFinanceView] = useState<FinanceView | null>(null);
  const [registeredCount, setRegisteredCount] = useState<number | null>(null);
  const [registeredCredits, setRegisteredCredits] = useState<string>('');

  const selectedPlanRef = useRef<RegistrationPlan | null>(null);
  const programIdRef = useRef<string>('');
  const firstFocus = useRef(true);

  useEffect(() => {
    selectedPlanRef.current = selectedPlan;
  }, [selectedPlan]);
  useEffect(() => {
    programIdRef.current = programId;
  }, [programId]);

  useEffect(() => {
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPlanScoped = useCallback(async (plan: RegistrationPlan, pg: string) => {
    // Số lớp đã đăng ký + tín chỉ (bỏ qua lỗi, chỉ là thông tin phụ)
    courseRegistrationService
      .getRegisteredClasses(plan.ID, pg || undefined)
      .then((rows) => {
        if (selectedPlanRef.current?.ID !== plan.ID) return;
        setRegisteredCount(rows.length);
        const credits = rows.find((r) => r.SOTINCHIDADANGKY !== undefined && r.SOTINCHIDADANGKY !== null);
        setRegisteredCredits(credits ? String(credits.SOTINCHIDADANGKY) : '');
      })
      .catch(() => {
        if (selectedPlanRef.current?.ID !== plan.ID) return;
        setRegisteredCount(null);
      });
    setLoadingFinance(true);
    setFinanceError(null);
    try {
      const f = await courseRegistrationService.getRegFinance(plan.ID, pg || undefined);
      if (selectedPlanRef.current?.ID === plan.ID) setFinance(f);
    } catch (e) {
      if (selectedPlanRef.current?.ID === plan.ID) {
        setFinance(null);
        setFinanceError(e instanceof Error ? e.message : 'Chưa có thông tin tài chính');
      }
    } finally {
      setLoadingFinance(false);
    }
  }, []);

  // Quay lại từ màn chi tiết lớp / kết quả đăng ký → tải lại số liệu của kế hoạch đang chọn
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      const plan = selectedPlanRef.current;
      if (plan) {
        loadCourses(plan.ID, programIdRef.current);
        loadPlanScoped(plan, programIdRef.current);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, loadPlanScoped]);

  const bootstrap = async () => {
    setLoading(true);
    let pg = '';
    try {
      const list = await courseRegistrationService.getPrograms();
      setPrograms(list);
      pg = list[0]?.ID || '';
    } catch (e) {
      // Không lấy được danh sách chương trình → dùng chương trình đang học (bộ nhớ đệm)
      console.warn('[CourseRegistrationScreen] getPrograms:', e);
      setPrograms([]);
    }
    setProgramId(pg);
    await loadRegistrationPlans(pg);
    setLoading(false);
  };

  const loadRegistrationPlans = async (pg: string) => {
    try {
      setPlansError(null);
      const plans = await courseRegistrationService.getRegistrationPlans(pg || undefined);
      setRegistrationPlans(plans);
      setExpandedCourse(null);
      const activePlan = plans.find((plan) => plan.TRANGTHAI === 1) || plans[0] || null;
      setSelectedPlan(activePlan);
      selectedPlanRef.current = activePlan;
      if (activePlan) {
        await loadCourses(activePlan.ID, pg);
        loadPlanScoped(activePlan, pg);
      } else {
        setCourses([]);
        setFilteredCourses([]);
        setFinance(null);
        setRegisteredCount(null);
      }
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading plans:', error);
      setRegistrationPlans([]);
      setSelectedPlan(null);
      setPlansError(error instanceof Error ? error.message : 'Không thể tải danh sách kế hoạch đăng ký');
    }
  };

  const loadCourses = async (planId: string, pg: string) => {
    try {
      setCoursesError(null);
      const courseList = await courseRegistrationService.getAvailableCourses(planId, pg || undefined);
      setCourses(courseList);
      setFilteredCourses(filterCourses(courseList, filters));
      // Đang mở 1 học phần → cập nhật lại cờ đã đăng ký của học phần đó
      setSelectedCourse((cur) =>
        cur ? courseList.find((c) => c.DAOTAO_HOCPHAN_ID === cur.DAOTAO_HOCPHAN_ID) || cur : cur
      );
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading courses:', error);
      setCourses([]);
      setFilteredCourses([]);
      setCoursesError(error instanceof Error ? error.message : 'Không thể tải danh sách học phần');
    }
  };

  const selectProgram = async (id: string) => {
    if (id === programId) return;
    setProgramId(id);
    programIdRef.current = id;
    setLoading(true);
    await loadRegistrationPlans(id);
    setLoading(false);
  };

  const selectPlan = (plan: RegistrationPlan) => {
    if (plan.ID === selectedPlan?.ID) return;
    setSelectedPlan(plan);
    selectedPlanRef.current = plan;
    setExpandedCourse(null);
    setFinance(null);
    setRegisteredCount(null);
    setRegisteredCredits('');
    loadCourses(plan.ID, programId);
    loadPlanScoped(plan, programId);
  };

  const loadCourseDetails = async (course: Course) => {
    if (!selectedPlan) return;
    setSelectedCourse(course);
    setExpandedCourse(course.ID);
    setCourseClasses([]);
    setLoadingClasses(true);
    try {
      const classes = await courseRegistrationService.getCourseClasses(
        selectedPlan.ID,
        course.DAOTAO_HOCPHAN_ID,
        programId || undefined
      );
      setCourseClasses(classes);
    } catch (error) {
      console.error('[CourseRegistrationScreen] Error loading course details:', error);
      Alert.alert('Lỗi', error instanceof Error ? error.message : 'Không thể tải danh sách lớp học phần');
    } finally {
      setLoadingClasses(false);
    }
  };

  const mainClassFor = (courseClass: CourseClass): CourseClass => ({
    ...courseClass,
    DAOTAO_CHUONGTRINH_ID: courseClass.DAOTAO_CHUONGTRINH_ID || programId || undefined,
  });

  // Đang gửi đăng ký: chặn bấm lại (tránh gửi lệnh đăng ký thứ 2 khi lệnh trước chưa xong)
  const dangGuiRef = useRef(false);
  const [dangGui, setDangGui] = useState(false);

  const handleRegisterCourse = (courseClass: CourseClass) => {
    if (!selectedPlan || !selectedCourse || dangGuiRef.current) return;
    const plan = selectedPlan;
    const course = selectedCourse;
    Alert.alert(
      'Xác nhận đăng ký',
      `Bạn có chắc chắn muốn đăng ký lớp học phần:\n"${courseClass.TENLOP}"?\n\nHọc phí: ${courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}`,
      [
        { text: 'Quay lại', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            if (dangGuiRef.current) return;
            dangGuiRef.current = true;
            setDangGui(true);
            let result;
            try {
              result = await courseRegistrationService.registerCourse(
                plan.ID,
                course.DAOTAO_HOCPHAN_ID,
                courseClass.ID,
                mainClassFor(courseClass)
              );
            } finally {
              dangGuiRef.current = false;
              setDangGui(false);
            }
            if (result.Success) {
              Alert.alert('Thành công', result.Message || 'Đăng ký thành công!');
            } else {
              Alert.alert('Không thành công', result.Message || 'Đăng ký không thành công. Vui lòng thử lại.');
            }
            // Tải lại số liệu trong mọi trường hợp (như web)
            await loadCourses(plan.ID, programId);
            loadPlanScoped(plan, programId);
            if (expandedCourse) loadCourseDetails(course);
          },
        },
      ]
    );
  };

  const openClassDetail = (courseClass: CourseClass) => {
    if (!selectedPlan || !selectedCourse) return;
    const params: CourseClassDetailParams = {
      courseClass: mainClassFor(courseClass),
      isRegistered: (selectedCourse.DADANGKY ?? 0) > 0,
      planId: selectedPlan.ID,
      courseId: selectedCourse.DAOTAO_HOCPHAN_ID,
      programId: programId || undefined,
    };
    navigation.navigate('CourseClassDetail', params);
  };

  const openRegistered = () => {
    if (!selectedPlan) return;
    const params: RegisteredClassesParams = {
      planId: selectedPlan.ID,
      programId: programId || undefined,
      planName: selectedPlan.TEN,
    };
    navigation.navigate('RegisteredClasses', params);
  };

  const filterCourses = (list: Course[], f: FilterOptions): Course[] => {
    let filtered = [...list];
    if (f.searchText.trim()) {
      const searchLower = f.searchText.toLowerCase().trim();
      filtered = filtered.filter(
        (course) =>
          String(course.DAOTAO_HOCPHAN_MA || '').toLowerCase().includes(searchLower) ||
          String(course.DAOTAO_HOCPHAN_TEN || '').toLowerCase().includes(searchLower)
      );
    }
    if (f.registrationMethod === 'registered') filtered = filtered.filter((c) => (c.DADANGKY ?? 0) > 0);
    else if (f.registrationMethod === 'available') filtered = filtered.filter((c) => !c.DADANGKY);
    return filtered;
  };

  const applyFilters = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    setFilteredCourses(filterCourses(courses, newFilters));
  };

  /** Lọc lớp theo thứ học đã chọn trong bộ lọc (THUHOC dạng "2,4" hoặc "Thứ 2") */
  const visibleClasses = (): CourseClass[] => {
    if (filters.studyDays.length === 0) return courseClasses;
    return courseClasses.filter((c) => {
      const days = String(c.THUHOC || '')
        .split(/[,;\s]+/)
        .map((d) => parseInt(d.replace(/\D/g, ''), 10))
        .filter((d) => !Number.isNaN(d));
      return days.some((d) => filters.studyDays.includes(d));
    });
  };

  const getActiveFilterCount = (): number => {
    let count = 0;
    if (filters.searchText.trim()) count++;
    if (filters.studyDays.length > 0) count++;
    if (filters.registrationMethod !== 'all') count++;
    return count;
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRegistrationPlans(programId);
    setRefreshing(false);
  };

  const planWindow = (p: RegistrationPlan): string => {
    const from = [courseRegistrationService.formatDate(p.NGAYBATDAU), p.GIOBATDAU].filter(Boolean).join(' ');
    const to = [courseRegistrationService.formatDate(p.NGAYKETTHUC), p.GIOKETTHUC].filter(Boolean).join(' ');
    return `${from || '--'} - ${to || '--'}`;
  };

  const renderProgramSelector = () =>
    programs.length > 1 ? (
      <View style={styles.planSelector}>
        <Text style={styles.sectionTitle}>Chương trình đào tạo</Text>
        <View style={styles.chipWrap}>
          {programs.map((p) => {
            const active = p.ID === programId;
            return (
              <TouchableOpacity
                key={p.ID}
                style={[styles.programChip, active && styles.programChipActive]}
                onPress={() => selectProgram(p.ID)}
              >
                {active && <MaterialIcons name="check" size={14} color="#FFFFFF" />}
                <Text style={[styles.programChipText, active && styles.programChipTextActive]}>{p.TEN}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    ) : null;

  const renderPlanSelector = () => (
    <View style={styles.planSelector}>
      <Text style={styles.sectionTitle}>Kế hoạch đăng ký</Text>
      {plansError ? (
        <View style={styles.inlineError}>
          <MaterialIcons name="error-outline" size={18} color="#DC2626" />
          <Text style={styles.inlineErrorText}>{plansError}</Text>
        </View>
      ) : registrationPlans.length === 0 ? (
        <View style={styles.emptyMini}>
          <MaterialIcons name="event-busy" size={32} color="#9CA3AF" />
          <Text style={styles.emptyText}>Hiện chưa có kế hoạch đăng ký nào đang mở</Text>
          <Text style={styles.emptyHint}>Khi nhà trường mở đợt đăng ký học phần, kế hoạch sẽ hiện ở đây.</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {registrationPlans.map((plan) => (
            <TouchableOpacity
              key={plan.ID}
              style={[styles.planCard, selectedPlan?.ID === plan.ID && styles.selectedPlanCard]}
              onPress={() => selectPlan(plan)}
            >
              {plan.MAKEHOACH ? <Text style={styles.planCode}>{plan.MAKEHOACH}</Text> : null}
              <Text style={[styles.planTitle, selectedPlan?.ID === plan.ID && styles.selectedPlanTitle]}>
                {plan.TEN}
              </Text>
              <Text style={[styles.planDate, selectedPlan?.ID === plan.ID && styles.selectedPlanDate]}>
                Đăng ký: {planWindow(plan)}
              </Text>
              {plan.THONGTINRUTHP ? (
                <Text style={styles.planWithdraw}>Chỉ rút học phần: {plan.THONGTINRUTHP}</Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderPlanSummary = () => {
    if (!selectedPlan) return null;
    const credits = registeredCredits || selectedPlan.SOTINCHIDADANGKY || '';
    return (
      <View style={styles.summaryCard}>
        <View style={styles.creditRow}>
          <View style={styles.creditTile}>
            <Text style={[styles.creditValue, styles.creditAccent]}>{credits || '0'}</Text>
            <Text style={styles.creditLabel}>TC đã đăng ký</Text>
          </View>
          <View style={styles.creditTile}>
            <Text style={styles.creditValue}>{selectedPlan.SOTINCHITOITHIEU || '-'}</Text>
            <Text style={styles.creditLabel}>Tối thiểu</Text>
          </View>
          <View style={styles.creditTile}>
            <Text style={styles.creditValue}>{selectedPlan.SOTINCHITOIDA || '-'}</Text>
            <Text style={styles.creditLabel}>Tối đa</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.moneyRow} onPress={() => setFinanceView('balance')}>
          <MaterialIcons name="account-balance-wallet" size={18} color="#1E40AF" />
          <Text style={styles.moneyLabel}>Số dư tài khoản hiện tại</Text>
          {loadingFinance ? (
            <ActivityIndicator size="small" color="#3B82F6" />
          ) : (
            <Text style={[styles.moneyValue, { color: '#1E40AF' }]}>
              {finance ? courseRegistrationService.formatMoney(finance.balance) : '-'}
            </Text>
          )}
          <MaterialIcons name="chevron-right" size={20} color="#9CA3AF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.moneyRow} onPress={() => setFinanceView('extra')}>
          <MaterialIcons name="receipt-long" size={18} color="#EA580C" />
          <Text style={styles.moneyLabel}>Số phát sinh thêm trong đợt</Text>
          {loadingFinance ? (
            <ActivityIndicator size="small" color="#3B82F6" />
          ) : (
            <Text style={[styles.moneyValue, { color: '#EA580C' }]}>
              {finance ? courseRegistrationService.formatMoney(finance.extraSum) : '-'}
            </Text>
          )}
          <MaterialIcons name="chevron-right" size={20} color="#9CA3AF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.registeredButton} onPress={openRegistered}>
          <MaterialIcons name="playlist-add-check" size={20} color="#1E40AF" />
          <Text style={styles.registeredButtonText}>Xem kết quả, hủy và đổi lớp</Text>
          {registeredCount !== null && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{registeredCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderClassCard = (courseClass: CourseClass, courseRegistered: boolean) => {
    const group = courseRegistrationService.hasGroup(courseClass);
    const groupCount = Number(courseClass.SOLOPTHUOCCUNGNHOM) || 0;
    const expected = Number(courseClass.SOLUONGDUKIENHOC) || 0;
    const actual = Number(courseClass.SOTHUCTEDANGKYHOC) || 0;
    const full = expected > 0 && actual >= expected;
    const label = courseRegistered
      ? group
        ? `Đủ ${groupCount || ''} lớp`.replace('  ', ' ')
        : 'Đã đăng ký HP'
      : group
      ? groupCount > 1
        ? `Chọn thêm ${groupCount - 1} lớp`
        : 'Chọn lớp nhóm'
      : full
      ? 'Đầy'
      : 'Đăng ký';
    const disabled = courseRegistered || (!group && full);
    return (
      <View key={courseClass.ID} style={[styles.classCard, courseRegistered && styles.classCardRegistered]}>
        <View style={styles.classHeader}>
          <Text style={styles.className}>{courseClass.TENLOP}</Text>
          {courseClass.MALOP ? <Text style={styles.classCode}>{courseClass.MALOP}</Text> : null}
        </View>
        <View style={styles.classInfo}>
          {courseClass.NGAYBATDAU || courseClass.NGAYKETTHUC ? (
            <Text style={styles.classDetail}>
              Thời gian: {courseRegistrationService.formatDate(courseClass.NGAYBATDAU)} -{' '}
              {courseRegistrationService.formatDate(courseClass.NGAYKETTHUC)}
            </Text>
          ) : null}
          {courseClass.THUHOC ? (
            <Text style={styles.classDetail}>
              Thứ học: {courseRegistrationService.formatStudyDays(String(courseClass.THUHOC))}
            </Text>
          ) : null}
          {courseClass.GIANGVIEN ? (
            <Text style={styles.classDetail} numberOfLines={1}>
              Giảng viên: {String(courseClass.GIANGVIEN).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
            </Text>
          ) : null}
          <Text style={[styles.classDetail, full && { color: '#DC2626' }]}>
            Đã đăng ký / Tổng số: {actual}/{expected || '-'}
          </Text>
          {group && groupCount > 1 ? (
            <Text style={[styles.classDetail, { color: '#EA580C' }]}>Nhóm {groupCount} lớp (kèm lớp TH/TL)</Text>
          ) : null}
          <Text style={styles.classDetail}>
            Học phí: {courseRegistrationService.formatMoney(courseClass.PHISAUKHITRUMIEN)}
          </Text>
        </View>
        <View style={styles.classActions}>
          <TouchableOpacity style={styles.viewDetailButton} onPress={() => openClassDetail(courseClass)}>
            <MaterialIcons name="visibility" size={16} color="#3B82F6" />
            <Text style={styles.viewDetailText}>Xem chi tiết</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.quickRegisterButton,
              group && !courseRegistered && styles.groupButton,
              disabled && (courseRegistered ? styles.registeredDoneButton : styles.disabledButton),
            ]}
            onPress={() => (group ? openClassDetail(courseClass) : handleRegisterCourse(courseClass))}
            disabled={disabled || dangGui}
          >
            <MaterialIcons
              name={courseRegistered ? 'check-circle' : group ? 'layers' : 'add'}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.quickRegisterText}>{label}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCourseItem = (course: Course) => {
    const isExpanded = expandedCourse === course.ID;
    const isRegistered = (course.DADANGKY ?? 0) > 0;
    const classes = isExpanded ? visibleClasses() : [];

    return (
      <View key={course.ID} style={styles.courseCard}>
        <TouchableOpacity
          style={styles.courseHeader}
          onPress={() => {
            if (isExpanded) setExpandedCourse(null);
            else loadCourseDetails(course);
          }}
        >
          <View style={styles.courseInfo}>
            <View style={styles.courseCodeContainer}>
              <Text style={styles.courseCode}>{course.DAOTAO_HOCPHAN_MA}</Text>
              {isRegistered && (
                <View style={styles.registeredBadge}>
                  <MaterialIcons name="check-circle" size={16} color="#10B981" />
                  <Text style={styles.registeredText}>Đã đăng ký</Text>
                </View>
              )}
            </View>
            <Text style={styles.courseName}>{course.DAOTAO_HOCPHAN_TEN}</Text>
            {course.DAOTAO_HOCPHAN_SOTINCHI ? (
              <Text style={styles.courseCredits}>{course.DAOTAO_HOCPHAN_SOTINCHI} tín chỉ</Text>
            ) : null}
          </View>
          <MaterialIcons name={isExpanded ? 'expand-less' : 'expand-more'} size={24} color="#6B7280" />
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.courseDetails}>
            {loadingClasses ? (
              <View style={styles.emptyMini}>
                <ActivityIndicator size="small" color="#3B82F6" />
                <Text style={styles.emptyHint}>Đang tải lớp học phần...</Text>
              </View>
            ) : classes.length === 0 ? (
              <View style={styles.emptyMini}>
                <MaterialIcons name="layers-clear" size={28} color="#9CA3AF" />
                <Text style={styles.emptyHint}>
                  {filters.studyDays.length > 0 && courseClasses.length > 0
                    ? 'Không có lớp khớp thứ học đã lọc'
                    : 'Không có lớp học phần nào'}
                </Text>
              </View>
            ) : (
              <View style={styles.detailSection}>
                <Text style={styles.detailTitle}>Lớp học phần ({classes.length}):</Text>
                {classes.map((c) => renderClassCard(c, isRegistered))}
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderFinanceModal = () => (
    <Modal
      visible={financeView !== null}
      transparent
      animationType="slide"
      onRequestClose={() => setFinanceView(null)}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {financeView === 'extra' ? 'Số phát sinh thêm trong đợt' : 'Số dư tài khoản hiện tại'}
            </Text>
            <TouchableOpacity onPress={() => setFinanceView(null)}>
              <MaterialIcons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {loadingFinance && !finance ? (
              <ActivityIndicator size="large" color="#3B82F6" style={{ marginVertical: 24 }} />
            ) : !finance ? (
              <Text style={styles.emptyHint}>{financeError || 'Chưa có thông tin tài chính trong đợt đăng ký này.'}</Text>
            ) : financeView === 'extra' ? (
              finance.extras.length === 0 ? (
                <Text style={styles.emptyHint}>Không có khoản phát sinh thêm trong đợt này.</Text>
              ) : (
                finance.extras.map((e, i) => (
                  <View key={i} style={styles.financeItem}>
                    <Text style={styles.financeTitle}>{e.DANGKY_LOPHOCPHAN_TEN || e.DAOTAO_HOCPHAN_TEN}</Text>
                    <Text style={styles.financeMeta}>
                      {e.DAOTAO_HOCPHAN_TEN}
                      {e.DAOTAO_HOCPHAN_MA ? ` - ${e.DAOTAO_HOCPHAN_MA}` : ''}
                    </Text>
                    <Text style={styles.financeMeta}>
                      {e.TAICHINH_CACKHOANTHU_TEN}
                      {e.SOTINCHI ? ` • ${e.SOTINCHI} TC` : ''}
                      {e.KIEUHOC_TEN ? ` • ${e.KIEUHOC_TEN}` : ''}
                    </Text>
                    <View style={styles.financeLine}>
                      <Text style={styles.financeMeta}>Số tiền</Text>
                      <Text style={styles.financeMeta}>{courseRegistrationService.formatMoney(e.SOTIEN)}</Text>
                    </View>
                    {e.SOTIENDUOCMIEN && Number(e.SOTIENDUOCMIEN) !== 0 ? (
                      <View style={styles.financeLine}>
                        <Text style={styles.financeMeta}>Miễn {e.PHAMTRAMMIEN ? `(${e.PHAMTRAMMIEN}%)` : ''}</Text>
                        <Text style={[styles.financeMeta, { color: '#059669' }]}>
                          -{courseRegistrationService.formatMoney(e.SOTIENDUOCMIEN)}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.financeLine}>
                      <Text style={styles.financeStrong}>Phải nộp</Text>
                      <Text style={styles.financeStrong}>{courseRegistrationService.formatMoney(e.SOTIENPHAINOP)}</Text>
                    </View>
                    {e.DACHUYENKETOAN ? <Text style={styles.financeTag}>Đã chuyển kế toán</Text> : null}
                  </View>
                ))
              )
            ) : (
              <>
                <Text style={styles.financeSection}>Khoản còn nợ</Text>
                {finance.debts.length === 0 ? (
                  <Text style={styles.emptyHint}>Không có khoản nào.</Text>
                ) : (
                  finance.debts.map((e, i) => (
                    <View key={`d${i}`} style={styles.financeItem}>
                      <View style={styles.financeLine}>
                        <Text style={[styles.financeTitle, { flex: 1 }]}>{e.NOIDUNG}</Text>
                        <Text style={[styles.financeStrong, { color: '#DC2626' }]}>
                          {courseRegistrationService.formatMoney(e.SOTIEN)}
                        </Text>
                      </View>
                      {e.DAOTAO_THOIGIANDAOTAO ? <Text style={styles.financeMeta}>{e.DAOTAO_THOIGIANDAOTAO}</Text> : null}
                    </View>
                  ))
                )}
                <Text style={[styles.financeSection, { marginTop: 12 }]}>Khoản còn dư</Text>
                {finance.surpluses.length === 0 ? (
                  <Text style={styles.emptyHint}>Không có khoản nào.</Text>
                ) : (
                  finance.surpluses.map((e, i) => (
                    <View key={`s${i}`} style={styles.financeItem}>
                      <View style={styles.financeLine}>
                        <Text style={[styles.financeTitle, { flex: 1 }]}>{e.NOIDUNG}</Text>
                        <Text style={[styles.financeStrong, { color: '#059669' }]}>
                          {courseRegistrationService.formatMoney(e.SOTIEN)}
                        </Text>
                      </View>
                      {e.DAOTAO_THOIGIANDAOTAO ? <Text style={styles.financeMeta}>{e.DAOTAO_THOIGIANDAOTAO}</Text> : null}
                    </View>
                  ))
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const header = (
    <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Đăng ký học phần</Text>
        <View style={styles.backButton} />
      </View>
    </LinearGradient>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {header}

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {renderProgramSelector()}
        {renderPlanSelector()}

        {selectedPlan && (
          <View style={styles.coursesContainer}>
            {renderPlanSummary()}
            <RegistrationSummary courses={filteredCourses} />

            <View style={styles.filterSection}>
              <View style={styles.filterHeader}>
                <Text style={styles.sectionTitle}>Danh sách học phần</Text>
                <TouchableOpacity style={styles.filterButton} onPress={() => setFilterModalVisible(true)}>
                  <MaterialIcons name="filter-list" size={20} color="#3B82F6" />
                  <Text style={styles.filterButtonText}>Bộ lọc</Text>
                  {getActiveFilterCount() > 0 && (
                    <View style={styles.filterBadge}>
                      <Text style={styles.filterBadgeText}>{getActiveFilterCount()}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {getActiveFilterCount() > 0 && (
                <View style={styles.activeFilters}>
                  {filters.searchText.trim() ? (
                    <View style={styles.filterTag}>
                      <Text style={styles.filterTagText}>"{filters.searchText}"</Text>
                      <TouchableOpacity
                        onPress={() => applyFilters({ ...filters, searchText: '' })}
                        style={styles.filterTagClose}
                      >
                        <MaterialIcons name="close" size={14} color="#6B7280" />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                  {filters.registrationMethod !== 'all' && (
                    <View style={styles.filterTag}>
                      <Text style={styles.filterTagText}>
                        {filters.registrationMethod === 'registered' ? 'Đã đăng ký' : 'Chưa đăng ký'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => applyFilters({ ...filters, registrationMethod: 'all' })}
                        style={styles.filterTagClose}
                      >
                        <MaterialIcons name="close" size={14} color="#6B7280" />
                      </TouchableOpacity>
                    </View>
                  )}
                  {filters.studyDays.length > 0 && (
                    <View style={styles.filterTag}>
                      <Text style={styles.filterTagText}>
                        Thứ: {filters.studyDays.map((d) => (d === 8 ? 'CN' : `T${d}`)).join(', ')}
                      </Text>
                      <TouchableOpacity
                        onPress={() => applyFilters({ ...filters, studyDays: [] })}
                        style={styles.filterTagClose}
                      >
                        <MaterialIcons name="close" size={14} color="#6B7280" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
            </View>

            {coursesError ? (
              <View style={styles.inlineError}>
                <MaterialIcons name="error-outline" size={18} color="#DC2626" />
                <Text style={styles.inlineErrorText}>{coursesError}</Text>
              </View>
            ) : filteredCourses.length === 0 ? (
              <View style={styles.emptyContainer}>
                <MaterialIcons name="school" size={48} color="#9CA3AF" />
                <Text style={styles.emptyText}>
                  {getActiveFilterCount() > 0
                    ? 'Không tìm thấy học phần phù hợp'
                    : 'Kế hoạch này chưa có học phần để đăng ký'}
                </Text>
                {getActiveFilterCount() > 0 && (
                  <TouchableOpacity
                    style={styles.clearFiltersButton}
                    onPress={() => applyFilters({ studyDays: [], registrationMethod: 'all', searchText: '' })}
                  >
                    <Text style={styles.clearFiltersText}>Xóa bộ lọc</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              filteredCourses.map(renderCourseItem)
            )}
          </View>
        )}
      </ScrollView>

      <CourseFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        onApplyFilter={applyFilters}
        availableInstructors={NO_INSTRUCTORS}
        availableStudyDays={ALL_STUDY_DAYS}
        currentFilters={filters}
      />
      {renderFinanceModal()}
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  content: {
    flex: 1,
  },
  planSelector: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  planCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    minWidth: 200,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedPlanCard: {
    backgroundColor: '#EBF4FF',
    borderColor: '#3B82F6',
  },
  planTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  selectedPlanTitle: {
    color: '#1E40AF',
  },
  planDate: {
    fontSize: 14,
    color: '#6B7280',
  },
  selectedPlanDate: {
    color: '#3B82F6',
  },
  coursesContainer: {
    padding: 16,
  },
  courseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  courseInfo: {
    flex: 1,
  },
  courseCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  courseCode: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
    backgroundColor: '#EBF4FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
  },
  registeredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  registeredText: {
    fontSize: 12,
    color: '#10B981',
    marginLeft: 4,
    fontWeight: '500',
  },
  courseName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  courseCredits: {
    fontSize: 14,
    color: '#6B7280',
  },
  courseDetails: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  detailSection: {
    marginBottom: 16,
  },
  detailTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  classCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  classHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  className: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  classCode: {
    fontSize: 12,
    color: '#6B7280',
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  classInfo: {
    marginBottom: 12,
  },
  classDetail: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 2,
  },
  registerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  disabledButton: {
    backgroundColor: '#9CA3AF',
  },
  registerButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 12,
  },
  classActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewDetailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#EBF4FF',
    borderRadius: 6,
  },
  viewDetailText: {
    fontSize: 12,
    color: '#3B82F6',
    marginLeft: 4,
    fontWeight: '500',
  },
  quickRegisterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#10B981',
    borderRadius: 6,
  },
  quickRegisterText: {
    fontSize: 12,
    color: '#FFFFFF',
    marginLeft: 4,
    fontWeight: '500',
  },
  filterSection: {
    marginBottom: 16,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#EBF4FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
    marginLeft: 4,
  },
  filterBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  filterBadgeText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  activeFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterTagText: {
    fontSize: 12,
    color: '#374151',
    marginRight: 4,
  },
  filterTagClose: {
    padding: 2,
  },
  clearFiltersButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
  },
  clearFiltersText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  classCardRegistered: { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' },
  groupButton: { backgroundColor: '#EA580C' },
  registeredDoneButton: { backgroundColor: '#10B981', opacity: 0.85 },
  emptyMini: { alignItems: 'center', paddingVertical: 20, gap: 6 },
  emptyHint: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  inlineErrorText: { flex: 1, color: '#991B1B', fontSize: 13 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  programChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
  },
  programChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  programChipText: { fontSize: 13, color: '#1E40AF' },
  programChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  planCode: { fontSize: 12, color: '#6B7280', marginBottom: 2 },
  planWithdraw: { fontSize: 12, color: '#EA580C', marginTop: 4 },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  creditRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  creditTile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    paddingVertical: 10,
  },
  creditValue: { fontSize: 18, fontWeight: '700', color: '#111827' },
  creditAccent: { color: '#2563EB' },
  creditLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  moneyLabel: { flex: 1, fontSize: 14, color: '#374151' },
  moneyValue: { fontSize: 14, fontWeight: '700' },
  registeredButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#DBEAFE',
  },
  registeredButtonText: { fontSize: 14, fontWeight: '600', color: '#1E40AF' },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: '#1E40AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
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
  },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },
  financeSection: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 8 },
  financeItem: {
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  financeTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  financeMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  financeStrong: { fontSize: 13, fontWeight: '700', color: '#111827', marginTop: 2 },
  financeLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  financeTag: { fontSize: 12, color: '#059669', marginTop: 4, fontWeight: '600' },
});

export default CourseRegistrationScreen;
