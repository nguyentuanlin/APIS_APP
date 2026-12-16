import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { demPhieuChuaTraLoi } from '../../services/sinhVien/examSurveyService';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
  Modal,
  StatusBar,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { LineChart } from 'react-native-chart-kit';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import CustomDrawer, { CustomDrawerHandle } from '../../components/CustomDrawer';
import NotificationModal from '../../components/NotificationModal';
import SystemBootLoader, { BootStepItem } from '../../components/SystemBootLoader';
import {
  scheduleService,
  ScheduleItem,
  StudentInfo,
} from '../../services/sinhVien/scheduleService';
import { gradeService, GradeResponse, GradeItem } from '../../services/sinhVien/gradeService';
import { examService, ExamScheduleItem } from '../../services/sinhVien/examService';
import { financeService } from '../../services/sinhVien/financeService';
import { newsService, NewsItem } from '../../services/chung/newsService';
import { fcmService } from '../../services/chung/fcmService';

const VN_THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n);

const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Chào buổi sáng';
  if (h >= 12 && h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

// Shortcut nhanh (giống bên giảng viên)
const QUICK_ACTIONS = [
  { label: 'Lịch học', icon: 'schedule', color: '#3B82F6', screen: 'StudySchedule' },
  { label: 'Lịch thi', icon: 'assignment', color: '#EF4444', screen: 'ExamSchedule' },
  { label: 'Điểm', icon: 'grade', color: '#10B981', screen: 'GradeLookup' },
  { label: 'Tài chính', icon: 'account-balance-wallet', color: '#F59E0B', screen: 'Finance' },
];

const formatVndCompact = (amount: number): string => {
  if (!amount) return '0 đ';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  }
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
};

const daysUntilDate = (dateStr: string): number | null => {
  if (!dateStr) return null;
  const parts = dateStr.split('/').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [d, m, y] = parts;
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
};

const HomeScreen = () => {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const [showDrawer, setShowDrawer] = useState(false);
  const drawerRef = useRef<CustomDrawerHandle>(null);
  const swipeModeRef = useRef<'edge-right' | 'swipe-left' | null>(null);
  const [showNotiModal, setShowNotiModal] = useState(false);

  // Vuốt mượt để mở Menu:
  // - Vuốt từ mép trái sang phải: menu trượt ra 1-1 theo ngón tay rồi bật mở bằng lò xo
  // - Vuốt ngang sang trái trên màn hình chính: tự động bật mở menu mượt mà
  const drawerSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) => {
          if (showDrawer || bootingDashboard) return false;
          const absDx = Math.abs(g.dx);
          const absDy = Math.abs(g.dy);
          // Ưu tiên tuyệt đối cuộn dọc, chỉ bắt khi vuốt ngang rõ ràng
          if (absDx < 14 || absDx < absDy * 1.6) return false;
          // Kéo từ vùng mép trái (<= 56px) sang phải hoặc vuốt phải rõ
          if (g.dx > 14 && (g.x0 <= 56 || g.dx > 26)) {
            swipeModeRef.current = 'edge-right';
            return true;
          }
          // Vuốt ngang sang trái rõ ràng
          if (g.dx < -18) {
            swipeModeRef.current = 'swipe-left';
            return true;
          }
          return false;
        },
        onPanResponderGrant: () => {
          if (swipeModeRef.current === 'edge-right') {
            drawerRef.current?.beginOpenDrag();
          }
        },
        onPanResponderMove: (_evt, g) => {
          if (swipeModeRef.current === 'edge-right') {
            drawerRef.current?.updateOpenDrag(g.dx);
          }
        },
        onPanResponderRelease: (_evt, g) => {
          if (swipeModeRef.current === 'edge-right') {
            drawerRef.current?.endOpenDrag(g.dx, g.vx);
          } else if (swipeModeRef.current === 'swipe-left') {
            if (g.dx < -42 || g.vx < -0.3) {
              setShowDrawer(true);
            }
          }
          swipeModeRef.current = null;
        },
        onPanResponderTerminate: (_evt, g) => {
          if (swipeModeRef.current === 'edge-right') {
            drawerRef.current?.endOpenDrag(g.dx, 0);
          }
          swipeModeRef.current = null;
        },
      }),
    [showDrawer, bootingDashboard],
  );
  const [unreadNoti, setUnreadNoti] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [todaySchedules, setTodaySchedules] = useState<ScheduleItem[]>([]);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [loadingStudentInfo, setLoadingStudentInfo] = useState(true);

  // Dashboard parity state (giống CongSinhVien)
  const [gradeData, setGradeData] = useState<GradeResponse | null>(null);
  const [gpaScale, setGpaScale] = useState<'4' | '10'>('4');
  const [debtAmount, setDebtAmount] = useState<number | null>(null);
  const [upcomingExams, setUpcomingExams] = useState<ExamScheduleItem[]>([]);
  const [latestNews, setLatestNews] = useState<NewsItem[]>([]);

  // Nhắc khảo sát sau ca thi còn phiếu chưa trả lời (như cổng SV web mới)
  const [phieuKhaoSat, setPhieuKhaoSat] = useState(0);

  // Chờ tải đủ dữ liệu (hồ sơ, lịch học, điểm GPA, lịch thi, tài chính) mới mở Dashboard
  const [bootingDashboard, setBootingDashboard] = useState(true);
  const [bootStepProfile, setBootStepProfile] = useState(false);
  const [bootStepGrades, setBootStepGrades] = useState(false);
  const [bootStepWidgets, setBootStepWidgets] = useState(false);
  const [bootCreep, setBootCreep] = useState(0);

  // Tiến độ mượt tăng nhẹ khi đợi API trường phản hồi (tối đa +0.10, không vượt quá 0.94 trước khi xong)
  useEffect(() => {
    if (!bootingDashboard) return;
    const iv = setInterval(() => {
      setBootCreep((prev) => (prev < 0.1 ? +(prev + 0.02).toFixed(2) : prev));
    }, 900);
    return () => clearInterval(iv);
  }, [bootingDashboard]);

  const bootSteps = useMemo<BootStepItem[]>(
    () => [
      { key: 'profile', label: 'Hồ sơ sinh viên & Lịch học hôm nay', done: bootStepProfile },
      { key: 'grades', label: 'Bảng điểm & Biểu đồ GPA', done: bootStepGrades },
      { key: 'widgets', label: 'Lịch thi, Tài chính & Tin tức', done: bootStepWidgets },
    ],
    [bootStepProfile, bootStepGrades, bootStepWidgets],
  );

  const bootProgress = useMemo(() => {
    const doneCount =
      (bootStepProfile ? 1 : 0) + (bootStepGrades ? 1 : 0) + (bootStepWidgets ? 1 : 0);
    if (doneCount === 3) return 1;
    const base = doneCount === 0 ? 0.24 : doneCount === 1 ? 0.54 : 0.82;
    return Math.min(0.94, base + bootCreep);
  }, [bootStepProfile, bootStepGrades, bootStepWidgets, bootCreep]);

  const bootStatusText = useMemo(() => {
    if (bootStepProfile && bootStepGrades && bootStepWidgets) {
      return 'Hoàn tất! Đang mở bảng điều khiển...';
    }
    if (!bootStepProfile) return 'Đang tải hồ sơ & lịch học...';
    if (!bootStepGrades) return 'Đang tổng hợp điểm & biểu đồ GPA...';
    return 'Đang cập nhật lịch thi, học phí & tin tức...';
  }, [bootStepProfile, bootStepGrades, bootStepWidgets]);

  useEffect(() => {
    const unsub = fcmService.subscribe((_inbox, unread) => setUnreadNoti(unread));
    return unsub;
  }, []);

  const loadGradesWidget = useCallback(async () => {
    try {
      const data = await gradeService.getGrades();
      if (data) setGradeData(data);
    } catch {
      // Silent fail
    }
  }, []);

  const loadOtherWidgets = useCallback(async () => {
    const [financeRes, semestersRes, newsRes, surveyRes] = await Promise.allSettled([
      financeService.getFinanceInfo(),
      examService.getSemesters(),
      newsService.getNewsList({ pageIndex: 1, pageSize: 5 }),
      demPhieuChuaTraLoi(),
    ]);

    if (financeRes.status === 'fulfilled' && financeRes.value) {
      setDebtAmount(financeRes.value.totalDebt ?? 0);
    }
    if (newsRes.status === 'fulfilled' && Array.isArray(newsRes.value)) {
      setLatestNews(newsRes.value.slice(0, 3));
    }
    if (surveyRes.status === 'fulfilled' && typeof surveyRes.value === 'number') {
      setPhieuKhaoSat(surveyRes.value);
    }
    if (semestersRes.status === 'fulfilled' && semestersRes.value.length > 0) {
      try {
        const semId = semestersRes.value[0].ID;
        const examRes = await examService.getExamSchedule(semId);
        const combined = [...(examRes.rsLichThiCaNhan || []), ...(examRes.rsKeHoachThiChung || [])];
        const future = combined
          .filter((ex) => {
            const d = daysUntilDate(ex.NGAYHOC);
            return d !== null && d >= 0;
          })
          .sort((a, b) => {
            const da = daysUntilDate(a.NGAYHOC) ?? 999;
            const db = daysUntilDate(b.NGAYHOC) ?? 999;
            if (da !== db) return da - db;
            return (a.GIOBATDAU || 0) * 60 + (a.PHUTBATDAU || 0) - ((b.GIOBATDAU || 0) * 60 + (b.PHUTBATDAU || 0));
          });
        setUpcomingExams(future.slice(0, 3));
      } catch {
        // Silent fail
      }
    }
  }, []);

  const loadDashboardWidgets = useCallback(async () => {
    await Promise.all([loadGradesWidget(), loadOtherWidgets()]);
  }, [loadGradesWidget, loadOtherWidgets]);

  const loadToday = useCallback(async () => {
    try {
      setLoadingSchedule(true);
      setLoadingStudentInfo(true);
      const [schedules, student] = await Promise.all([
        scheduleService.getTodaySchedule(),
        scheduleService.getStudentInfo(),
      ]);
      const today = new Date();
      const todayStr = `${pad2(today.getDate())}/${pad2(today.getMonth() + 1)}/${today.getFullYear()}`;
      const list = (schedules || [])
        .filter((s) => s.NGAYHOC === todayStr)
        .sort((a: any, b: any) => {
          const ta = (a.GIOBATDAU || 0) * 60 + (a.PHUTBATDAU || 0);
          const tb = (b.GIOBATDAU || 0) * 60 + (b.PHUTBATDAU || 0);
          return ta - tb;
        });
      setTodaySchedules(list);
      setStudentInfo(student);
    } catch (e) {
      // Silent fail
    } finally {
      setLoadingSchedule(false);
      setLoadingStudentInfo(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    // Safety cap 25s để API điểm (KetQuaHocTapCaNhan) luôn kịp tải xong trước khi mở Dashboard
    const safetyTimer = setTimeout(() => {
      if (active) setBootingDashboard(false);
    }, 25000);

    const pProfile = loadToday().finally(() => {
      if (active) setBootStepProfile(true);
    });
    const pGrades = loadGradesWidget().finally(() => {
      if (active) setBootStepGrades(true);
    });
    const pWidgets = loadOtherWidgets().finally(() => {
      if (active) setBootStepWidgets(true);
    });

    Promise.allSettled([pProfile, pGrades, pWidgets]).then(() => {
      clearTimeout(safetyTimer);
      if (!active) return;
      // Chờ 2 animation frame để biểu đồ GPA & toàn bộ thẻ render xong phía dưới, rồi giữ 300ms ở 100% trước khi fade-out
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          finishTimer = setTimeout(() => {
            if (active) setBootingDashboard(false);
          }, 300);
        });
      });
    });

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [loadToday, loadGradesWidget, loadOtherWidgets]);

  // Khảo sát sau ca thi BẮT BUỘC (UTT 2026-12-14): mỗi lần quay lại trang chủ đếm lại phiếu;
  // còn phiếu thì hộp chặn không đóng được, chỉ có nút "Trả lời ngay".
  useFocusEffect(
    useCallback(() => {
      demPhieuChuaTraLoi().then(setPhieuKhaoSat);
    }, [])
  );

  const onRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      loadToday(),
      loadDashboardWidgets(),
      demPhieuChuaTraLoi().then(setPhieuKhaoSat),
    ]);
    setIsRefreshing(false);
  };

  const dateInfo = useMemo(() => {
    const d = new Date();
    return {
      thu: VN_THU[d.getDay()],
      ngay: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`,
      ngayShort: `${pad2(d.getDate())}`,
      thang: `TH ${pad2(d.getMonth() + 1)}`,
    };
  }, []);

  const displayName = studentInfo
    ? `${studentInfo.QLSV_NGUOIHOC_HODEM} ${studentInfo.QLSV_NGUOIHOC_TEN}`.trim()
    : user?.fullname || user?.username || 'Sinh viên';

  const studyCount = todaySchedules.filter((s) => s.PHANLOAI !== 'LICHTHI').length;
  const examCount = todaySchedules.filter((s) => s.PHANLOAI === 'LICHTHI').length;

  // Dữ liệu biểu đồ GPA theo học kỳ (tối đa 6 kỳ gần nhất, sắp theo thời gian tăng dần)
  const gpaChartData = useMemo(() => {
    const semesters = (gradeData?.DANHSACH_HOCKY || [])
      .filter((s) => (gpaScale === '4' ? s.DIEMTRUNGBINH_HE4 > 0 : s.DIEMTRUNGBINH_HE10 > 0))
      .slice()
      .sort((a, b) => {
        if (a.NAMHOC !== b.NAMHOC) return a.NAMHOC.localeCompare(b.NAMHOC);
        return a.HOCKY - b.HOCKY;
      })
      .slice(-6);

    if (semesters.length < 2) return null;
    return {
      labels: semesters.map((s) => {
        const yr = s.NAMHOC ? s.NAMHOC.split('_')[0]?.slice(-2) || '' : '';
        return `HK${s.HOCKY}/${yr}`;
      }),
      datasets: [
        {
          data: semesters.map((s) =>
            Number((gpaScale === '4' ? s.DIEMTRUNGBINH_HE4 : s.DIEMTRUNGBINH_HE10).toFixed(2)),
          ),
        },
      ],
    };
  }, [gradeData, gpaScale]);

  // Điểm mới nhất từ kỳ gần nhất có điểm
  const recentGrades = useMemo<GradeItem[]>(() => {
    const semesters = gradeData?.DANHSACH_HOCKY || [];
    for (const sem of semesters) {
      if (sem.DANHSACHDIEM && sem.DANHSACHDIEM.length > 0) {
        return sem.DANHSACHDIEM.slice(0, 5);
      }
    }
    return [];
  }, [gradeData]);

  // 4 thẻ KPI học tập (giống KpiSection của CongSinhVien)
  const kpiCards = useMemo(() => {
    const tk = gradeData?.THONGKE;
    const failedCount = gradeData?.HOCPHAN_CHUAHOANTHANH?.length ?? 0;
    const cards: {
      title: string;
      value: string;
      subtitle: string;
      icon: string;
      color: string;
      screen: string;
    }[] = [];

    if (tk) {
      cards.push({
        title: 'GPA tích lũy',
        value: tk.DIEMTRUNGBINH_TICHLUY_HE4
          ? tk.DIEMTRUNGBINH_TICHLUY_HE4.toFixed(2)
          : tk.DIEMTRUNGBINH_HE4
            ? tk.DIEMTRUNGBINH_HE4.toFixed(2)
            : '--',
        subtitle: `Hệ 10: ${(tk.DIEMTRUNGBINH_TICHLUY_HE10 || tk.DIEMTRUNGBINH_HE10 || 0).toFixed(2)}`,
        icon: 'insights',
        color: '#2563EB',
        screen: 'GradeLookup',
      });
      cards.push({
        title: 'Tín chỉ tích lũy',
        value: `${tk.SOTINCHI_TICHLUY || 0}`,
        subtitle: tk.TONGSO_TINCHI ? `Đã học ${tk.TONGSO_TINCHI} TC` : 'Xem chương trình',
        icon: 'school',
        color: '#10B981',
        screen: 'Curriculum',
      });
      cards.push({
        title: 'Học phần nợ',
        value: `${failedCount}`,
        subtitle: failedCount > 0 ? 'Cần học / thi lại' : 'Không có môn nợ',
        icon: failedCount > 0 ? 'warning-amber' : 'check-circle',
        color: failedCount > 0 ? '#EF4444' : '#059669',
        screen: 'GradeLookup',
      });
    }
    if (debtAmount !== null) {
      cards.push({
        title: 'Công nợ học phí',
        value: formatVndCompact(debtAmount),
        subtitle: debtAmount > 0 ? 'Bấm để thanh toán' : 'Đã hoàn thành',
        icon: 'account-balance-wallet',
        color: debtAmount > 0 ? '#F59E0B' : '#0D9488',
        screen: debtAmount > 0 ? 'OnlinePayment' : 'Finance',
      });
    }
    return cards;
  }, [gradeData, debtAmount]);

  const avatarInitial = (
    studentInfo?.QLSV_NGUOIHOC_TEN ||
    user?.fullname ||
    user?.username ||
    'S'
  )
    .trim()
    .charAt(0)
    .toUpperCase() || 'S';

  // Stats cards (compact)
  const stats = studentInfo
    ? [
        {
          title: 'Mã SV',
          value: studentInfo.QLSV_NGUOIHOC_MASO,
          subtitle: 'Student ID',
          icon: 'badge',
          color: '#3B82F6',
        },
        {
          title: 'Lớp',
          value: studentInfo.DAOTAO_LOPQUANLY_MA,
          subtitle: studentInfo.DAOTAO_LOPQUANLY_TEN,
          icon: 'school',
          color: '#10B981',
        },
        {
          title: 'Khóa',
          value: studentInfo.DAOTAO_KHOADAOTAO_MA,
          subtitle: studentInfo.DAOTAO_KHOADAOTAO_TEN,
          icon: 'timeline',
          color: '#9333EA',
        },
        {
          title: 'Trạng thái',
          value:
            studentInfo.QLSV_TRANGTHAINGUOIHOC_MA === 'NORMAL'
              ? 'Bình thường'
              : studentInfo.QLSV_TRANGTHAINGUOIHOC_MA,
          subtitle: studentInfo.QLSV_TRANGTHAINGUOIHOC_TEN,
          icon: 'verified-user',
          color: '#F59E0B',
        },
      ]
    : [];

  return (
    <View
      style={[styles.container, { backgroundColor: colors.bg }]}
      {...drawerSwipeResponder.panHandlers}
    >
      <StatusBar barStyle="light-content" />
      {/* Header */}
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 10, 44) }]}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => setShowDrawer(true)} style={styles.iconBtn}>
            <MaterialIcons name="menu" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.dateBadge}>
            <MaterialIcons name="event" size={14} color="#FFFFFF" />
            <Text style={styles.dateBadgeText}>
              {dateInfo.thu}, {dateInfo.ngay}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setShowNotiModal(true)}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <MaterialIcons name="notifications" size={22} color="#FFFFFF" />
            {unreadNoti > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.badgeText}>{unreadNoti > 99 ? '99+' : unreadNoti}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* User block */}
        <View style={styles.userBlock}>
          <View style={{ flex: 1 }}>
            <View style={styles.greetingRow}>
              <Text style={styles.greeting}>{getGreeting()}</Text>
              <MaterialCommunityIcons name="hand-wave" size={14} color="#FCD34D" />
            </View>
            {loadingStudentInfo ? (
              <View style={styles.loadingNameRow}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.loadingNameText}>Đang tải...</Text>
              </View>
            ) : (
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
            )}
            <View style={styles.rolePill}>
              <MaterialIcons name="school" size={12} color="#FFFFFF" />
              <Text style={styles.userRole} numberOfLines={1}>
                {studentInfo
                  ? `${studentInfo.QLSV_NGUOIHOC_MASO} · ${studentInfo.DAOTAO_LOPQUANLY_TEN}`
                  : 'Cổng thông tin sinh viên'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('Profile' as never)}
            activeOpacity={0.9}
            style={styles.avatarWrap}
          >
            {user?.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            ) : (
              <LinearGradient colors={['#60A5FA', '#3B82F6']} style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{avatarInitial}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.accent]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {phieuKhaoSat > 0 && (
          <TouchableOpacity
            style={[
              styles.surveyBanner,
              isDark && { backgroundColor: colors.warningBg, borderColor: 'rgba(251,191,36,0.35)' },
            ]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('ExamSurvey' as never)}
          >
            <MaterialIcons name="assignment-late" size={22} color={colors.warningText} />
            <Text style={[styles.surveyBannerText, { color: colors.warningText }]}>
              Bạn còn {phieuKhaoSat} phiếu khảo sát sau ca thi chưa trả lời. Bấm để trả lời.
            </Text>
            <MaterialIcons name="chevron-right" size={22} color={colors.warningText} />
          </TouchableOpacity>
        )}
        <Modal
          visible={phieuKhaoSat > 0 && !bootingDashboard}
          transparent
          animationType="fade"
          onRequestClose={() => {}}
        >
          <View style={[styles.surveyOverlay, isDark && { backgroundColor: colors.overlay }]}>
            <View
              style={[
                styles.surveyBox,
                isDark && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
              ]}
            >
              <MaterialIcons name="assignment-late" size={40} color={colors.warningText} />
              <Text style={[styles.surveyBoxTitle, { color: colors.text }]}>
                Khảo sát sau ca thi (bắt buộc)
              </Text>
              <Text style={[styles.surveyBoxText, { color: colors.textSecondary }]}>
                Bạn có {phieuKhaoSat} phiếu khảo sát cần trả lời. Bạn được chọn ngẫu nhiên để đánh giá buổi thi vừa
                qua, phiếu chỉ mất khoảng 1 phút. Bạn cần trả lời xong mới tiếp tục sử dụng được ứng dụng.
              </Text>
              <TouchableOpacity
                style={styles.surveyBoxBtn}
                activeOpacity={0.85}
                onPress={() => {
                  setPhieuKhaoSat(0);
                  navigation.navigate('ExamSurvey' as never);
                }}
              >
                <Text style={styles.surveyBoxBtnText}>Trả lời ngay</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* Quick action shortcuts */}
        <View style={styles.shortcutsRow}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.label}
              style={styles.shortcutItem}
              onPress={() => navigation.navigate(a.screen as never)}
              activeOpacity={0.7}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: a.color }]}>
                <MaterialIcons name={a.icon as any} size={20} color="#FFFFFF" />
              </View>
              <Text style={[styles.shortcutLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {a.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Today banner */}
        <LinearGradient
          colors={isDark ? ['#13233D', '#172E52'] : ['#EFF6FF', '#DBEAFE']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.todayBanner,
            isDark && { borderWidth: 1, borderColor: colors.border },
          ]}
        >
          <View style={[styles.todayDateBox, { backgroundColor: colors.card }]}>
            <Text style={[styles.todayDateNum, { color: colors.primary }]}>{dateInfo.ngayShort}</Text>
            <Text style={[styles.todayDateMon, { color: colors.textMuted }]}>{dateInfo.thang}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.todayTitle, { color: colors.text }]}>{dateInfo.thu}</Text>
            <Text style={[styles.todaySubtitle, { color: colors.textSecondary }]}>
              {todaySchedules.length === 0
                ? 'Tận hưởng ngày học tập của bạn'
                : examCount > 0 && studyCount > 0
                ? `${studyCount} lịch học · ${examCount} lịch thi`
                : examCount > 0
                ? `${examCount} lịch thi hôm nay`
                : `${studyCount} lịch học hôm nay`}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="school"
            size={32}
            color={colors.primary}
            style={{ opacity: isDark ? 0.55 : 0.4 }}
          />
        </LinearGradient>

        {/* Lịch hôm nay */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <MaterialIcons name="today" size={20} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Lịch hôm nay</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('StudySchedule' as never)}>
            <Text style={[styles.linkText, { color: colors.primary }]}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        {loadingSchedule ? (
          <View
            style={[
              styles.lichCard,
              { paddingVertical: 24, alignItems: 'center', backgroundColor: colors.card },
            ]}
          >
            <ActivityIndicator color={colors.primary} size="small" />
          </View>
        ) : todaySchedules.length === 0 ? (
          <TouchableOpacity
            style={[
              styles.lichEmpty,
              isDark && { backgroundColor: colors.successBg, borderColor: 'rgba(52,211,153,0.28)' },
            ]}
            onPress={() => navigation.navigate('StudySchedule' as never)}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.lichEmptyIcon,
                isDark && { backgroundColor: 'rgba(16,185,129,0.2)' },
              ]}
            >
              <MaterialIcons name="event-available" size={28} color="#10B981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.lichEmptyTitle, isDark && { color: '#6EE7B7' }]}>
                Hôm nay không có lịch
              </Text>
              <View style={styles.lichEmptySubRow}>
                <Text style={[styles.lichEmptySubtitle, isDark && { color: '#A7F3D0' }]}>
                  Hãy tận dụng thời gian để ôn tập
                </Text>
                <MaterialCommunityIcons
                  name="book-open-page-variant"
                  size={13}
                  color={isDark ? '#6EE7B7' : '#16A34A'}
                />
              </View>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>
            {(examCount > 0 || studyCount > 0) && (
              <View
                style={[
                  styles.lichSummary,
                  isDark && { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
                ]}
              >
                <MaterialIcons name="notifications-active" size={16} color={colors.primary} />
                <Text style={[styles.lichSummaryText, { color: colors.primary }]}>
                  Hôm nay có{' '}
                  <Text style={{ fontWeight: '800' }}>{todaySchedules.length}</Text>{' '}
                  {examCount > 0 && studyCount > 0
                    ? `(${studyCount} học + ${examCount} thi)`
                    : examCount > 0
                    ? 'lịch thi'
                    : 'lịch học'}
                </Text>
              </View>
            )}
            {todaySchedules.slice(0, 3).map((s, idx) => {
              const isExam = s.PHANLOAI === 'LICHTHI';
              const stripColor = isExam ? '#EF4444' : '#3B82F6';
              const gioBd = (s as any).GIOBATDAU ?? 0;
              const phutBd = (s as any).PHUTBATDAU ?? 0;
              const gioKt = (s as any).GIOKETTHUC ?? 0;
              const phutKt = (s as any).PHUTKETTHUC ?? 0;
              return (
                <TouchableOpacity
                  key={`${s.ID}_${idx}`}
                  style={[
                    styles.lichItem,
                    {
                      borderLeftColor: stripColor,
                      backgroundColor: colors.card,
                      borderWidth: isDark ? 1 : 0,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() =>
                    navigation.navigate(
                      isExam ? ('ExamSchedule' as never) : ('StudySchedule' as never)
                    )
                  }
                  activeOpacity={0.85}
                >
                  <View style={styles.lichTimeBox}>
                    <Text style={[styles.lichTimeStart, { color: stripColor }]}>
                      {pad2(gioBd)}:{pad2(phutBd)}
                    </Text>
                    <View style={[styles.lichTimeBar, { backgroundColor: colors.border }]} />
                    <Text style={[styles.lichTimeEnd, { color: colors.textMuted }]}>
                      {pad2(gioKt)}:{pad2(phutKt)}
                    </Text>
                  </View>
                  <View style={[styles.lichDivider, { backgroundColor: colors.border }]} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.lichTitle, { color: colors.text }]} numberOfLines={2}>
                        {s.TENHOCPHAN || '(Không tên)'}
                      </Text>
                      {isExam && (
                        <View style={styles.examBadge}>
                          <Text style={styles.examBadgeText}>THI</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.lichMetaRow}>
                      {!!s.TENPHONGHOC && (
                        <View style={styles.lichMetaItem}>
                          <MaterialIcons name="room" size={11} color={colors.textMuted} />
                          <Text style={[styles.lichMeta, { color: colors.textMuted }]}>
                            {s.TENPHONGHOC}
                          </Text>
                        </View>
                      )}
                      {!!s.GIANGVIEN && (
                        <View style={styles.lichMetaItem}>
                          <MaterialIcons name="person" size={11} color={colors.textMuted} />
                          <Text
                            style={[styles.lichMeta, { color: colors.textMuted }]}
                            numberOfLines={1}
                          >
                            {s.GIANGVIEN}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })}
            {todaySchedules.length > 3 && (
              <TouchableOpacity
                style={[
                  styles.lichMore,
                  isDark && { backgroundColor: colors.cardSoft, borderColor: colors.border },
                ]}
                onPress={() => navigation.navigate('StudySchedule' as never)}
              >
                <Text style={[styles.lichMoreText, { color: colors.primary }]}>
                  + Xem thêm {todaySchedules.length - 3} lịch nữa
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Biểu đồ tiến độ GPA (giống GpaSection của CongSinhVien) */}
        {gpaChartData && (
          <View
            style={[
              styles.chartCard,
              {
                marginTop: 18,
                backgroundColor: colors.card,
                borderWidth: isDark ? 1 : 0,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.chartHeader}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="show-chart" size={20} color={colors.primary} />
                <Text style={[styles.chartTitle, { color: colors.text }]}>Biểu đồ GPA theo học kỳ</Text>
              </View>
              <View style={[styles.scaleToggle, isDark && { backgroundColor: colors.cardSoft }]}>
                {(['4', '10'] as const).map((sc) => (
                  <TouchableOpacity
                    key={sc}
                    style={[
                      styles.scaleBtn,
                      gpaScale === sc && [
                        styles.scaleBtnActive,
                        isDark && { backgroundColor: colors.accent },
                      ],
                    ]}
                    onPress={() => setGpaScale(sc)}
                  >
                    <Text
                      style={[
                        styles.scaleBtnText,
                        { color: colors.textMuted },
                        gpaScale === sc && styles.scaleBtnTextActive,
                      ]}
                    >
                      Hệ {sc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <LineChart
              data={gpaChartData}
              width={Math.max(screenWidth - 56, 260)}
              height={176}
              fromZero
              yAxisInterval={1}
              chartConfig={{
                backgroundColor: colors.card,
                backgroundGradientFrom: colors.card,
                backgroundGradientTo: colors.card,
                decimalPlaces: 2,
                color: (opacity = 1) =>
                  isDark
                    ? `rgba(96, 165, 250, ${opacity})`
                    : `rgba(37, 99, 235, ${opacity})`,
                labelColor: () => colors.chartLabel,
                propsForDots: {
                  r: '4',
                  strokeWidth: '2',
                  stroke: isDark ? '#93C5FD' : '#1E40AF',
                },
                propsForBackgroundLines: { stroke: colors.chartGrid },
              }}
              bezier
              style={styles.chartBody}
            />
          </View>
        )}

        {/* KPI Học tập & Tài chính (giống CongSinhVien KpiSection) */}
        {kpiCards.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 18 }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="analytics" size={20} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Tổng quan học tập</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('GradeLookup' as never)}>
                <Text style={[styles.linkText, { color: colors.primary }]}>Chi tiết</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.statsGrid}>
              {kpiCards.map((kpi) => (
                <TouchableOpacity
                  key={kpi.title}
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: colors.card,
                      borderWidth: isDark ? 1 : 0,
                      borderColor: colors.border,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate(kpi.screen as never)}
                >
                  <View style={[styles.statIcon, { backgroundColor: `${kpi.color}20` }]}>
                    <MaterialIcons name={kpi.icon as any} size={20} color={kpi.color} />
                  </View>
                  <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
                    {kpi.value}
                  </Text>
                  <Text style={[styles.statTitle, { color: colors.textSecondary }]}>{kpi.title}</Text>
                  <Text style={[styles.statSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                    {kpi.subtitle}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Lịch thi sắp tới (giống ExamsSection của CongSinhVien) */}
        {upcomingExams.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 18 }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="event-note" size={20} color={isDark ? '#F87171' : '#DC2626'} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Lịch thi sắp tới</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('ExamSchedule' as never)}>
                <Text style={[styles.linkText, { color: colors.primary }]}>Xem tất cả</Text>
              </TouchableOpacity>
            </View>
            <View style={{ paddingHorizontal: 16 }}>
              {upcomingExams.map((ex, idx) => {
                const days = daysUntilDate(ex.NGAYHOC);
                const badgeText =
                  days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : days != null ? `Còn ${days} ngày` : ex.NGAYHOC;
                return (
                  <TouchableOpacity
                    key={`${ex.ID || ex.NGAYHOC}_${idx}`}
                    style={[
                      styles.upcomingExamCard,
                      {
                        backgroundColor: colors.card,
                        borderWidth: isDark ? 1 : 0,
                        borderColor: colors.border,
                      },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate('ExamSchedule' as never)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.lichTitle, { color: colors.text }]} numberOfLines={2}>
                        {ex.TENHOCPHAN || '(Không tên)'}
                      </Text>
                      <Text style={[styles.upcomingExamMeta, { color: colors.textMuted }]}>
                        {ex.NGAYHOC} · {examService.formatExamTime(ex)}
                        {ex.PHONGHOC_TEN || ex.PHONGHOC_MA ? ` · ${ex.PHONGHOC_TEN || ex.PHONGHOC_MA}` : ''}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.countdownPill,
                        isDark && { backgroundColor: colors.dangerBg },
                        days === 0 && styles.countdownPillToday,
                      ]}
                    >
                      <Text
                        style={[
                          styles.countdownText,
                          isDark && { color: colors.dangerText },
                          days === 0 && styles.countdownTextToday,
                        ]}
                      >
                        {badgeText}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Điểm mới nhất (giống RecentScoresSection của CongSinhVien) */}
        {recentGrades.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 18 }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="grade" size={20} color="#10B981" />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Điểm học phần mới nhất</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('GradeLookup' as never)}>
                <Text style={[styles.linkText, { color: colors.primary }]}>Bảng điểm</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.listCard,
                {
                  backgroundColor: colors.card,
                  borderWidth: isDark ? 1 : 0,
                  borderColor: colors.border,
                },
              ]}
            >
              {recentGrades.map((g, idx) => {
                const passed = (g.DIEMHE10 ?? 0) >= 4;
                return (
                  <TouchableOpacity
                    key={`${g.MAHOCPHAN}_${idx}`}
                    style={[
                      styles.scoreRow,
                      idx < recentGrades.length - 1 && [
                        styles.rowBorder,
                        { borderBottomColor: colors.borderSubtle },
                      ],
                    ]}
                    onPress={() => navigation.navigate('GradeLookup' as never)}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.scoreSubject, { color: colors.text }]} numberOfLines={1}>
                        {g.TENHOCPHAN}
                      </Text>
                      <Text style={[styles.scoreMeta, { color: colors.textMuted }]}>
                        {g.MAHOCPHAN} · {g.SOTINCHI} TC
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.scorePill,
                        isDark && { backgroundColor: colors.successBg },
                        !passed && [styles.scorePillFail, isDark && { backgroundColor: colors.dangerBg }],
                      ]}
                    >
                      <Text
                        style={[
                          styles.scorePillText,
                          isDark && { color: colors.successText },
                          !passed && [styles.scorePillTextFail, isDark && { color: colors.dangerText }],
                        ]}
                      >
                        {typeof g.DIEMHE10 === 'number' ? g.DIEMHE10.toFixed(1) : '--'}
                        {g.DIEMCHU ? ` (${g.DIEMCHU})` : ''}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Tin tức mới nhất (giống NewsSection của CongSinhVien) */}
        {latestNews.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 18 }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="article" size={20} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Tin tức mới nhất</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('News' as never)}>
                <Text style={[styles.linkText, { color: colors.primary }]}>Xem tất cả</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.listCard,
                {
                  backgroundColor: colors.card,
                  borderWidth: isDark ? 1 : 0,
                  borderColor: colors.border,
                },
              ]}
            >
              {latestNews.map((item, idx) => (
                <TouchableOpacity
                  key={item.ID || idx}
                  style={[
                    styles.newsRow,
                    idx < latestNews.length - 1 && [
                      styles.rowBorder,
                      { borderBottomColor: colors.borderSubtle },
                    ],
                  ]}
                  activeOpacity={0.75}
                  onPress={() => navigation.navigate('News' as never)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.newsTitle, { color: colors.text }]} numberOfLines={2}>
                      {item.TIEUDE}
                    </Text>
                    <Text style={[styles.newsDate, { color: colors.textMuted }]}>
                      {item.NGAYTAO_DD_MM_YYYY || item.NGAYTAO || ''}
                      {item.DAOTAO_COCAUTOCHUC_TEN ? ` · ${item.DAOTAO_COCAUTOCHUC_TEN}` : ''}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Stats cards (Thông tin sinh viên) */}
        {stats.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 18 }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialIcons name="info" size={20} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Thông tin học tập</Text>
              </View>
            </View>
            <View style={styles.statsGrid}>
              {stats.map((stat, i) => (
                <View
                  key={i}
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: colors.card,
                      borderWidth: isDark ? 1 : 0,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.statIcon, { backgroundColor: `${stat.color}20` }]}>
                    <MaterialIcons name={stat.icon as any} size={20} color={stat.color} />
                  </View>
                  <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
                    {stat.value}
                  </Text>
                  <Text style={[styles.statTitle, { color: colors.textSecondary }]}>{stat.title}</Text>
                  <Text style={[styles.statSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                    {stat.subtitle}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      <CustomDrawer
        ref={drawerRef}
        visible={showDrawer}
        onOpen={() => setShowDrawer(true)}
        onClose={() => setShowDrawer(false)}
        navigation={navigation}
      />
      <NotificationModal visible={showNotiModal} onClose={() => setShowNotiModal(false)} />
      <SystemBootLoader
        visible={bootingDashboard}
        progress={bootProgress}
        subtitle="CỔNG THÔNG TIN SINH VIÊN"
        statusText={bootStatusText}
        steps={bootSteps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },

  // Header
  headerContainer: {
    paddingTop: 44,
    paddingBottom: 24,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  dateBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1E3A8A',
  },
  badgeText: { fontSize: 10, fontWeight: 'bold', color: '#FFFFFF' },

  userBlock: { flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 12 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  greeting: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  lichEmptySubRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  loadingNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  loadingNameText: { fontSize: 16, color: 'rgba(255,255,255,0.9)', fontWeight: '500' },
  userName: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    marginTop: 8,
    maxWidth: 260,
  },
  userRole: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  avatarWrap: {},
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarText: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },

  content: { flex: 1 },
  contentContainer: { paddingBottom: 32 },

  // Shortcuts row
  shortcutsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 8,
  },
  shortcutItem: { flex: 1, alignItems: 'center' },
  shortcutIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  shortcutLabel: { fontSize: 11, color: '#334155', fontWeight: '600', textAlign: 'center' },

  // Today banner
  todayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  todayDateBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E3A8A',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  todayDateNum: { fontSize: 22, fontWeight: '800', color: '#1E3A8A', lineHeight: 24 },
  todayDateMon: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  todayTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  todaySubtitle: { fontSize: 12, color: '#475569', marginTop: 4 },

  // Section
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  sectionCount: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  linkText: { fontSize: 12, color: '#1E3A8A', fontWeight: '700' },

  // Lịch hôm nay
  lichCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  lichSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#1E40AF',
  },
  lichSummaryText: { fontSize: 12, color: '#1E40AF' },
  lichEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  lichEmptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lichEmptyTitle: { fontSize: 14, fontWeight: '700', color: '#065F46' },
  lichEmptySubtitle: { fontSize: 12, color: '#16A34A', marginTop: 2 },
  lichItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
    borderLeftWidth: 4,
  },
  lichTimeBox: { width: 54, alignItems: 'center', paddingHorizontal: 4 },
  lichTimeStart: { fontSize: 13, fontWeight: '800' },
  lichTimeBar: { width: 2, height: 12, backgroundColor: '#CBD5E1', marginVertical: 2 },
  lichTimeEnd: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  lichDivider: { width: 1, height: 44, backgroundColor: '#E2E8F0', marginHorizontal: 8 },
  lichTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A', lineHeight: 17 },
  examBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  examBadgeText: { fontSize: 9, color: '#FFFFFF', fontWeight: '800' },
  lichMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  lichMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '60%' },
  lichMeta: { fontSize: 10, color: '#64748B' },
  lichMore: { alignItems: 'center', paddingVertical: 10, marginTop: 2 },
  lichMoreText: { fontSize: 12, color: '#1E3A8A', fontWeight: '700' },

  // Stats
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  statCard: {
    width: '46.5%',
    margin: '1.75%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  statTitle: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 2 },
  statSubtitle: { fontSize: 10, color: '#94A3B8', marginTop: 1 },

  surveyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  surveyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  chartCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 2,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  chartTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  scaleToggle: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 2,
  },
  scaleBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  scaleBtnActive: { backgroundColor: '#1E40AF' },
  scaleBtnText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  scaleBtnTextActive: { color: '#FFFFFF' },
  chartBody: { borderRadius: 10, marginLeft: -12 },
  upcomingExamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  upcomingExamMeta: { fontSize: 11, color: '#64748B', marginTop: 4 },
  countdownPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  countdownPillToday: { backgroundColor: '#EF4444' },
  countdownText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  countdownTextToday: { color: '#FFFFFF' },
  listCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  scoreSubject: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  scoreMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  scorePill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scorePillFail: { backgroundColor: '#FEF2F2' },
  scorePillText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  scorePillTextFail: { color: '#DC2626' },
  newsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
  },
  newsTitle: { fontSize: 13, fontWeight: '600', color: '#0F172A', lineHeight: 18 },
  newsDate: { fontSize: 11, color: '#64748B', marginTop: 3 },
  surveyBox: { width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 16, padding: 22, alignItems: 'center' },
  surveyBoxTitle: { marginTop: 10, fontSize: 17, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  surveyBoxText: { marginTop: 8, fontSize: 14, color: '#475569', textAlign: 'center', lineHeight: 20 },
  surveyBoxBtn: { marginTop: 18, backgroundColor: '#16A34A', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 28, alignSelf: 'stretch', alignItems: 'center' },
  surveyBoxBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  surveyBannerText: { flex: 1, color: '#92400E', fontSize: 13.5, fontWeight: '600' },
});

export default HomeScreen;
