import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Animated,
  TextInput,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  Easing,
  PanResponder,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import MenuIcon from './MenuIcon';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../contexts/AuthContext';
import { useTheme, ThemeMode } from '../contexts/ThemeContext';
import { screenForStudentMenu, targetForStudentMenu } from '../config/studentRoutes';
import { processGroupForMenuPath } from '../config/lecturerProfileConfig';
import { scheduleService, StudentInfo } from '../services/sinhVien/scheduleService';

export interface CustomDrawerHandle {
  beginOpenDrag: () => void;
  updateOpenDrag: (dx: number) => void;
  endOpenDrag: (dx: number, vx: number) => void;
}

interface CustomDrawerProps {
  visible: boolean;
  onClose: () => void;
  onOpen?: () => void;
  navigation: any;
}

const FALLBACK_STUDENT_MENUS = [
  { ID: 'fb_home', MACHUCNANG: 'CSV.DASH', TENCHUCNANG: 'Trang chủ', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_news', MACHUCNANG: 'CSV.TTUC', TENCHUCNANG: 'Tin tức', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_schedule', MACHUCNANG: 'CSV.LICHH', TENCHUCNANG: 'Thời khóa biểu', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_exam', MACHUCNANG: 'CSV.LICHT', TENCHUCNANG: 'Lịch thi', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_grade', MACHUCNANG: 'CSV.TCD', TENCHUCNANG: 'Tra cứu điểm', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_finance', MACHUCNANG: 'CSV.TAICHINH', TENCHUCNANG: 'Tài chính', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_reg', MACHUCNANG: 'CSV.DKH', TENCHUCNANG: 'Đăng ký trực tuyến', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
  { ID: 'fb_doc', MACHUCNANG: 'CSV.vbqd', TENCHUCNANG: 'Văn bản, quy định', TENANH: '', DUONGDANHIENTHI: '', DUONGDANFILE: '', children: null },
];

const normalizeText = (s: string): string =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const CustomDrawer = forwardRef<CustomDrawerHandle, CustomDrawerProps>(
  ({ visible, onClose, onOpen, navigation }, ref) => {
    const { user, logout } = useAuth();
    const { mode, setMode, isDark, colors } = useTheme();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const drawerWidth = Math.min(Math.round(screenWidth * 0.82), 320);

    const [mounted, setMounted] = useState(visible);
    const [expandedMenus, setExpandedMenus] = useState<{ [key: string]: boolean }>({});
    const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
    const [menuItems, setMenuItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const loadedUserRef = useRef<string | null>(null);
    const closingRef = useRef(false);
    const draggingOpenRef = useRef(false);

    const slideAnim = useRef(new Animated.Value(visible ? 0 : -drawerWidth)).current;
    const backdropOpacity = useMemo(
      () =>
        slideAnim.interpolate({
          inputRange: [-drawerWidth, 0],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
      [slideAnim, drawerWidth],
    );

    const isLecturer = user?.userPortal === 'lecturer';

  // Tên màn hình hiện tại để đánh dấu mục đang mở
  const activeRouteName = useMemo(() => {
    if (!visible) return null;
    try {
      const state = navigation?.getState?.();
      if (state && Array.isArray(state.routes) && typeof state.index === 'number') {
        return state.routes[state.index]?.name || null;
      }
    } catch {}
    return null;
  }, [visible, navigation]);

  // Map screen names from API
  const getScreenName = useCallback(
    (machucnang: string, duongdanhienthi: string, duongdanfile?: string): string | null => {
      const screenMap: { [key: string]: string } = {
        'CSV.DASH': 'Home',
        'CSV.TTUC': 'News',
        'CSV.PROF': 'Profile',
        'CSV.LICHH': 'StudySchedule',
        'CSV.LICHT': 'ExamSchedule',
        'CSV.TAICHINH': 'Finance',
        'CSV.TCD': 'GradeLookup',
        'CSV.HP': 'Finance',
        'CSV.TNHS': 'ProfileDetail',
        'CSV.XHS': 'ViewProfile',
        'SV.XXN': 'CertificateRequest',
        'CSV.DIRL': 'TrainingScore',
        'CSV.CTHO': 'Curriculum',
        'CSV.DKPC': 'Appeal',
        'CSV.TCDAKY': 'RegistrationResult',
        'CSV.DAKY': 'CourseRegistration',
        'CSV.DKH': 'RegistrationMenu',
        'DKCND': 'GradeRecognition',
        'CSV.HXTN': 'GraduationApplication',
        'CSV.NVON': 'WishlistRegistration',
        'CSVDKDH': 'StudyOrientation',
        'CSVDKTMT': 'ExamRetake',
        'SV.GYC': 'OneStopService',
        'CSV.TTHP': 'OnlinePayment',
        'CSV.vbqd': 'Document',

        // ===== Cổng cán bộ =====
        'CCB.TTUC': 'News',
        'CBB.NDDST': 'LecturerGradeEntry',
        'CCB.NDP': 'LecturerGradeEntryByPhach',
        'CCB.IBD': 'LecturerStudentInfo',
        'CCB.KXPK': 'LecturerPhucKhao',
        'CCB.NhapDiem': 'LecturerGradeSubmission',
        'CCB.TKH': 'LecturerSchedule',
        'CCB.TKHDM': 'LecturerScheduleAdmin',
        'CCB.TKHDMSV': 'LecturerStudentSchedule',
        'CCB.TKHDMPH': 'LecturerRoomSchedule',
        'CCB.TKHNPH': 'LecturerMultiRoomSchedule',
        'CCB.TKHNPHGV': 'LecturerBusyTracking',
        'CCB.KXN': 'LecturerScheduleApproval',
        'CCB.DTDL': 'LecturerScheduleProcessing',
        'CCB.KLCN': 'LecturerWorkload',
        'CBB.KLCB': 'LecturerWorkload',
        'CCB.LCT': 'LecturerExamGrading',
        'CCB.ND.KHT': 'LecturerGradingProgress',
        'CCB.ND.LHP': 'LecturerGradingProgressByClass',
        'CCB.ND.HP': 'LecturerGradingProgressBySubject',
        'CCB.KS': 'LecturerSurveyResult',
        'CCB.PDN': 'LecturerScoreDistribution',
        'CCB.VB': 'Document',
        'CCB.vbqd': 'Document',
        'CCB.VBQD': 'Document',
        'CCB.LICHGIANG': 'LecturerSchedule',
        'CCB.NHTL': 'LecturerClassList',
      };

      return (
        screenMap[machucnang] ||
        (isLecturer && processGroupForMenuPath(duongdanfile) ? 'LecturerProcess' : null) ||
        (!isLecturer ? screenForStudentMenu(duongdanfile, duongdanhienthi) : null) ||
        null
      );
    },
    [isLecturer],
  );

  const resolveItemScreen = useCallback(
    (item: any): { screen: string | null; params?: Record<string, unknown> } => {
      const special = !isLecturer
        ? targetForStudentMenu(item.DUONGDANFILE, item.DUONGDANHIENTHI)
        : null;
      const screen = special?.params
        ? special.screen
        : getScreenName(item.MACHUCNANG, item.DUONGDANHIENTHI, item.DUONGDANFILE);
      const group = isLecturer && screen === 'LecturerProcess' ? processGroupForMenuPath(item.DUONGDANFILE) : undefined;
      const params = group
        ? { group: group.key, chucNangId: item.ID }
        : special?.params && special.screen === screen
          ? special.params
          : undefined;
      return { screen, params };
    },
    [isLecturer, getScreenName],
  );

  const loadStudentInfo = useCallback(async () => {
    try {
      const info = await scheduleService.getStudentInfo();
      setStudentInfo(info);
    } catch (error) {
      console.error('[CustomDrawer] Error loading student info:', error);
    }
  }, []);

  const loadMenu = useCallback(async () => {
    const userKey = `${user?.sub || ''}_${user?.activeRoleId || ''}_${isLecturer}`;
    const alreadyLoaded = loadedUserRef.current === userKey && menuItems.length > 0;
    try {
      if (!alreadyLoaded) setLoading(true);

      if (isLecturer) {
        if (!user?.activeRoleId) {
          setMenuItems([]);
          return;
        }
        const { lecturerService } = await import('../services/giangVien/lecturerService');
        const allMenus = await lecturerService.getMenuByRole(user.activeRoleId);
        const parentMenus = lecturerService.getParentMenus(allMenus);
        const menuStructure = parentMenus.map((parent) => {
          const children = lecturerService.getChildMenus(allMenus, parent.ID);
          return { ...parent, children: children.length > 0 ? children : null };
        });
        setMenuItems(menuStructure);
        loadedUserRef.current = userKey;
        return;
      }

      const menuService = (await import('../services/chung/menuService')).default;
      const allMenus = await menuService.getMenuByUser();
      const parentMenus = menuService.getParentMenus(allMenus);

      // Lọc bỏ mục chưa hỗ trợ để tránh nút chết
      const canOpen = (m: any) => {
        const hash = String(m.DUONGDANHIENTHI || '').trim().toLowerCase();
        if (hash === '#dashboard') return false;
        const special = targetForStudentMenu(m.DUONGDANFILE, m.DUONGDANHIENTHI);
        return !!(special?.screen || getScreenName(m.MACHUCNANG, m.DUONGDANHIENTHI, m.DUONGDANFILE));
      };

      const menuStructure = parentMenus
        .map((parent) => {
          const rawChildren = menuService.getChildMenus(allMenus, parent.ID);
          const validChildren = rawChildren.filter(canOpen);
          if (rawChildren.length > 0) {
            return validChildren.length > 0 ? { ...parent, children: validChildren } : null;
          }
          return canOpen(parent) ? { ...parent, children: null } : null;
        })
        .filter(Boolean) as any[];

      if (menuStructure.length === 0) {
        setMenuItems(FALLBACK_STUDENT_MENUS);
      } else {
        const hasHome = menuStructure.some(
          (m) => m.MACHUCNANG === 'CSV.DASH' || /trang\s*ch[uủ]/i.test(String(m.TENCHUCNANG || '')),
        );
        setMenuItems(hasHome ? menuStructure : [FALLBACK_STUDENT_MENUS[0], ...menuStructure]);
      }
      loadedUserRef.current = userKey;
    } catch (error) {
      console.error('[CustomDrawer] Error loading menu:', error);
      if (!isLecturer && menuItems.length === 0) {
        setMenuItems(FALLBACK_STUDENT_MENUS);
      }
    } finally {
      setLoading(false);
    }
  }, [user, isLecturer, menuItems.length, getScreenName]);

  // Preload menu ngầm ngay khi có user để vuốt mở lần đầu không bị nháy loading
  useEffect(() => {
    if (user) {
      if (!isLecturer) loadStudentInfo();
      loadMenu();
    }
  }, [user, isLecturer, loadStudentInfo, loadMenu]);

  useEffect(() => {
    if (visible && user) {
      closingRef.current = false;
      if (!isLecturer) loadStudentInfo();
      loadMenu();
    }
  }, [visible, user, isLecturer, loadStudentInfo, loadMenu]);

  const animateOpen = useCallback(
    (velocity = 0) => {
      closingRef.current = false;
      setMounted(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        stiffness: 290,
        damping: 30,
        mass: 0.85,
        velocity: Math.max(0, Math.min(velocity, 3)),
        overshootClamping: true,
        useNativeDriver: true,
      }).start();
    },
    [slideAnim],
  );

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      Animated.timing(slideAnim, {
        toValue: -drawerWidth,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        closingRef.current = false;
        draggingOpenRef.current = false;
        if (finished) {
          setMounted(false);
          setSearchQuery('');
          onClose();
          if (afterClose) {
            setTimeout(afterClose, 20);
          }
        }
      });
    },
    [drawerWidth, slideAnim, onClose],
  );

  // Điều khiển kéo mở trực tiếp 1-1 theo ngón tay từ HomeScreen
  useImperativeHandle(
    ref,
    () => ({
      beginOpenDrag: () => {
        closingRef.current = false;
        draggingOpenRef.current = true;
        slideAnim.stopAnimation();
        slideAnim.setValue(-drawerWidth);
        setMounted(true);
      },
      updateOpenDrag: (dx: number) => {
        if (!draggingOpenRef.current) return;
        const clamped = Math.max(-drawerWidth, Math.min(0, -drawerWidth + Math.max(0, dx)));
        slideAnim.setValue(clamped);
      },
      endOpenDrag: (dx: number, vx: number) => {
        if (!draggingOpenRef.current) return;
        draggingOpenRef.current = false;
        const shouldOpen = dx > drawerWidth * 0.22 || vx > 0.28;
        if (shouldOpen) {
          animateOpen(vx);
          onOpen?.();
        } else {
          Animated.timing(slideAnim, {
            toValue: -drawerWidth,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(({ finished }) => {
            if (finished) setMounted(false);
          });
        }
      },
    }),
    [drawerWidth, slideAnim, animateOpen, onOpen],
  );

  // Animate mở / đóng khi prop `visible` đổi
  useEffect(() => {
    if (visible) {
      if (!draggingOpenRef.current) {
        if (!mounted) slideAnim.setValue(-drawerWidth);
        animateOpen();
      }
    } else if (mounted && !closingRef.current && !draggingOpenRef.current) {
      Animated.timing(slideAnim, {
        toValue: -drawerWidth,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setMounted(false);
          setSearchQuery('');
        }
      });
    }
  }, [visible, mounted, drawerWidth, slideAnim, animateOpen]);

  // Nút Back vật lý trên Android đóng menu mượt mà
  useEffect(() => {
    if (!mounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [mounted, handleClose]);

  // Vuốt ngang sang trái trực tiếp trên menu đang mở để kéo thu gọn 1-1 theo ngón tay
  const closePanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) =>
          g.dx < -10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderMove: (_evt, g) => {
          const clamped = Math.max(-drawerWidth, Math.min(0, g.dx));
          slideAnim.setValue(clamped);
        },
        onPanResponderRelease: (_evt, g) => {
          if (g.dx < -drawerWidth * 0.25 || g.vx < -0.35) {
            handleClose();
          } else {
            animateOpen();
          }
        },
        onPanResponderTerminate: () => {
          animateOpen();
        },
      }),
    [drawerWidth, slideAnim, handleClose, animateOpen],
  );

  // Lọc menu nhanh theo từ khóa không dấu (tự bung nhóm có mục con khớp)
  const displayedMenus = useMemo(() => {
    const q = normalizeText(searchQuery);
    if (!q) return menuItems;
    return menuItems
      .map((item) => {
        const parentMatch = normalizeText(item.TENCHUCNANG || '').includes(q);
        if (item.children && item.children.length > 0) {
          if (parentMatch) return item;
          const matchingChildren = item.children.filter((c: any) =>
            normalizeText(c.TENCHUCNANG || '').includes(q),
          );
          return matchingChildren.length > 0 ? { ...item, children: matchingChildren } : null;
        }
        return parentMatch ? item : null;
      })
      .filter(Boolean) as any[];
  }, [menuItems, searchQuery]);

  const looksLikeUuid = (s: string) => /^[0-9A-Fa-f]{32}(;.*)?$/.test(s.trim());

  const formatStudentName = () => {
    if (isLecturer) {
      const fn = (user?.fullname || '').trim();
      if (fn && !looksLikeUuid(fn)) return fn;
      const un = (user?.username || '').trim();
      if (un && !looksLikeUuid(un) && !un.includes('@')) return un;
      const em = (user?.email || '').trim();
      if (em) return em.split('@')[0];
      return 'Giảng viên';
    }
    if (!studentInfo) return user?.fullname || user?.username || user?.email || 'Sinh viên';
    return `${studentInfo.QLSV_NGUOIHOC_HODEM} ${studentInfo.QLSV_NGUOIHOC_TEN}`.trim();
  };

  const getAvatarInitial = () => {
    const raw = isLecturer
      ? formatStudentName()
      : studentInfo?.QLSV_NGUOIHOC_TEN || formatStudentName();
    return (raw.trim().charAt(0) || 'S').toUpperCase();
  };

  const openMenuItem = (item: any) => {
    const { screen, params } = resolveItemScreen(item);
    if (!screen) return;
    handleClose(() => (navigation as any).navigate(screen, params));
  };

  const handleMenuPress = (item: any) => {
    if (item.children && item.children.length > 0) {
      setExpandedMenus((prev) => ({
        ...prev,
        [item.ID]: !prev[item.ID],
      }));
    } else {
      openMenuItem(item);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc muốn đăng xuất khỏi tài khoản hiện tại?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: () => handleClose(() => logout()),
        },
      ],
    );
  };

  const isSearching = searchQuery.trim().length > 0;

  if (!mounted && !visible) return null;

  return (
    <View
      pointerEvents="auto"
      style={[styles.overlay, { width: screenWidth, height: screenHeight }]}
      {...closePanResponder.panHandlers}
    >
      {/* Backdrop toàn màn hình — chạm ra ngoài hoặc vuốt trái để thu gọn menu */}
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => handleClose()}
        />
      </Animated.View>

      {/* Drawer Panel */}
      <Animated.View
        style={[
          styles.drawerContainer,
          {
            width: drawerWidth,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
          <LinearGradient
            colors={colors.drawerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.gradient}
          >
            <View
              style={[
                styles.innerWrap,
                {
                  paddingTop: Math.max(insets.top + 10, 44),
                  paddingBottom: Math.max(insets.bottom + 12, 20),
                },
              ]}
            >
              {/* Top Portal Label + Close button */}
              <View style={styles.topRow}>
                <View style={styles.portalPill}>
                  <MaterialIcons name="school" size={13} color="#93C5FD" />
                  <Text style={styles.portalPillText}>
                    {isLecturer ? 'CỔNG CÁN BỘ' : 'CỔNG SINH VIÊN'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => handleClose()}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="close" size={18} color="#E2E8F0" />
                </TouchableOpacity>
              </View>

              {/* Profile Card */}
              <TouchableOpacity
                style={styles.profileCard}
                activeOpacity={isLecturer ? 1 : 0.8}
                onPress={() => {
                  if (!isLecturer) handleClose(() => (navigation as any).navigate('Profile'));
                }}
              >
                {user?.avatar ? (
                  <Image source={{ uri: user.avatar }} style={styles.avatar} />
                ) : (
                  <LinearGradient
                    colors={['#60A5FA', '#3B82F6']}
                    style={styles.avatarPlaceholder}
                  >
                    <Text style={styles.avatarText}>{getAvatarInitial()}</Text>
                  </LinearGradient>
                )}

                <View style={styles.userDetails}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {formatStudentName()}
                  </Text>
                  {isLecturer ? (
                    <Text style={styles.userSub} numberOfLines={1}>
                      {user?.activeRoleName || 'Giảng viên'}
                    </Text>
                  ) : studentInfo ? (
                    <>
                      <Text style={styles.userCode} numberOfLines={1}>
                        {studentInfo.QLSV_NGUOIHOC_MASO} · {studentInfo.DAOTAO_LOPQUANLY_TEN}
                      </Text>
                      {!!studentInfo.DAOTAO_KHOAQUANLY_TEN && (
                        <Text style={styles.userSub} numberOfLines={1}>
                          {studentInfo.DAOTAO_KHOAQUANLY_TEN}
                        </Text>
                      )}
                    </>
                  ) : (
                    <Text style={styles.userSub} numberOfLines={1}>
                      Sinh viên
                    </Text>
                  )}
                </View>

                {!isLecturer && (
                  <MaterialIcons name="chevron-right" size={20} color="rgba(255,255,255,0.75)" />
                )}
              </TouchableOpacity>

              {/* Quick Search Bar */}
              <View style={styles.searchBox}>
                <MaterialIcons name="search" size={17} color="#BFDBFE" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm nhanh chức năng..."
                  placeholderTextColor="rgba(219,234,254,0.68)"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  returnKeyType="search"
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setSearchQuery('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialIcons name="close" size={16} color="#BFDBFE" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Menu List */}
              <ScrollView
                style={styles.menuScrollView}
                contentContainerStyle={styles.menuContainer}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {loading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.loadingText}>Đang tải danh mục...</Text>
                  </View>
                ) : displayedMenus.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <MaterialIcons name="search-off" size={28} color="rgba(255,255,255,0.55)" />
                    <Text style={styles.emptyText}>Không tìm thấy chức năng phù hợp</Text>
                  </View>
                ) : (
                  displayedMenus.map((item) => {
                    const hasChildren = !!(item.children && item.children.length > 0);
                    const isExpanded = isSearching || !!expandedMenus[item.ID];
                    const itemScreen = !hasChildren ? resolveItemScreen(item).screen : null;
                    const isActive = !!itemScreen && itemScreen === activeRouteName;
                    const hasActiveChild =
                      hasChildren &&
                      item.children.some(
                        (sub: any) => resolveItemScreen(sub).screen === activeRouteName,
                      );

                    return (
                      <View key={item.ID} style={styles.menuGroup}>
                        <TouchableOpacity
                          style={[
                            styles.menuItem,
                            (isActive || hasActiveChild) && styles.menuItemActive,
                          ]}
                          onPress={() => handleMenuPress(item)}
                          activeOpacity={0.75}
                        >
                          {isActive && <View style={styles.activeIndicator} />}
                          <View
                            style={[
                              styles.iconBadge,
                              (isActive || hasActiveChild) && styles.iconBadgeActive,
                            ]}
                          >
                            <MenuIcon
                              machucnang={item.MACHUCNANG}
                              tenanh={item.TENANH}
                              tenchucnang={item.TENCHUCNANG}
                              duongdanfile={item.DUONGDANFILE}
                              duongdanhienthi={item.DUONGDANHIENTHI}
                              size={19}
                              color={isActive || hasActiveChild ? '#FFFFFF' : '#DBEAFE'}
                            />
                          </View>

                          <Text
                            style={[
                              styles.menuText,
                              (isActive || hasActiveChild) && styles.menuTextActive,
                            ]}
                            numberOfLines={2}
                          >
                            {item.TENCHUCNANG}
                          </Text>

                          {hasChildren && (
                            <View style={styles.expandRight}>
                              <View style={styles.childCountBadge}>
                                <Text style={styles.childCountText}>{item.children.length}</Text>
                              </View>
                              <MaterialIcons
                                name={isExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                                size={20}
                                color="rgba(219, 234, 254, 0.85)"
                              />
                            </View>
                          )}
                        </TouchableOpacity>

                        {/* Sub-items */}
                        {hasChildren && isExpanded && (
                          <View style={styles.subMenuContainer}>
                            {item.children.map((subItem: any) => {
                              const subScreen = resolveItemScreen(subItem).screen;
                              const isSubActive = !!subScreen && subScreen === activeRouteName;
                              return (
                                <TouchableOpacity
                                  key={subItem.ID}
                                  style={[
                                    styles.subMenuItem,
                                    isSubActive && styles.subMenuItemActive,
                                  ]}
                                  onPress={() => openMenuItem(subItem)}
                                  activeOpacity={0.75}
                                >
                                  <View
                                    style={[
                                      styles.subDot,
                                      isSubActive && styles.subDotActive,
                                    ]}
                                  />
                                  <Text
                                    style={[
                                      styles.subMenuTitle,
                                      isSubActive && styles.subMenuTitleActive,
                                    ]}
                                    numberOfLines={2}
                                  >
                                    {subItem.TENCHUCNANG}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </ScrollView>

              {/* Footer: Chế độ giao diện (Theo máy / Sáng / Tối) + Đăng xuất */}
              <View style={styles.footer}>
                <View style={styles.themeRow}>
                  <View style={styles.themeTitleRow}>
                    <MaterialIcons
                      name={isDark ? 'dark-mode' : 'light-mode'}
                      size={14}
                      color="#93C5FD"
                    />
                    <Text style={styles.themeTitleText}>Giao diện</Text>
                  </View>
                  <View style={styles.themeSegment}>
                    {(
                      [
                        { key: 'system', label: 'Theo máy', icon: 'brightness-auto' },
                        { key: 'light', label: 'Sáng', icon: 'light-mode' },
                        { key: 'dark', label: 'Tối', icon: 'dark-mode' },
                      ] as { key: ThemeMode; label: string; icon: any }[]
                    ).map((opt) => {
                      const active = mode === opt.key;
                      return (
                        <TouchableOpacity
                          key={opt.key}
                          style={[styles.themeOpt, active && styles.themeOptActive]}
                          onPress={() => setMode(opt.key)}
                          activeOpacity={0.8}
                        >
                          <MaterialIcons
                            name={opt.icon}
                            size={13}
                            color={active ? '#0F2557' : '#DBEAFE'}
                          />
                          <Text style={[styles.themeOptText, active && styles.themeOptTextActive]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.logoutButton}
                  onPress={handleLogout}
                  activeOpacity={0.8}
                >
                  <View style={styles.logoutIconBox}>
                    <MaterialIcons name="logout" size={18} color="#FCA5A5" />
                  </View>
                  <Text style={styles.logoutText}>Đăng xuất</Text>
                  <MaterialIcons name="chevron-right" size={18} color="rgba(255,255,255,0.5)" />
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9990,
    elevation: 9990,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
  },
  drawerContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
    elevation: 14,
  },
  gradient: {
    flex: 1,
  },
  innerWrap: {
    flex: 1,
  },

  // Top bar
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  portalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  portalPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#DBEAFE',
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Profile Card
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    gap: 11,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  avatarPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userCode: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#BFDBFE',
    marginTop: 2,
  },
  userSub: {
    fontSize: 11.5,
    color: 'rgba(219,234,254,0.8)',
    marginTop: 1,
  },

  // Search box
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#FFFFFF',
    padding: 0,
  },

  // Menu List
  menuScrollView: {
    flex: 1,
  },
  menuContainer: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 14,
    gap: 4,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    color: 'rgba(219, 234, 254, 0.85)',
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: 'rgba(219, 234, 254, 0.78)',
  },
  menuGroup: {
    marginBottom: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 13,
    gap: 11,
    position: 'relative',
  },
  menuItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3.5,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: {
    backgroundColor: 'rgba(96, 165, 250, 0.35)',
  },
  menuText: {
    flex: 1,
    fontSize: 14.5,
    color: 'rgba(241, 245, 249, 0.94)',
    fontWeight: '600',
    lineHeight: 20,
  },
  menuTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  expandRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  childCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#E0F2FE',
  },

  // Submenu list (clean vertical guide bar, scales cleanly to 1-2 lines)
  subMenuContainer: {
    marginLeft: 26,
    marginTop: 4,
    marginBottom: 6,
    paddingLeft: 12,
    borderLeftWidth: 1.5,
    borderLeftColor: 'rgba(147, 197, 253, 0.3)',
    gap: 3,
  },
  subMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 10,
  },
  subMenuItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  subDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(191, 219, 254, 0.6)',
  },
  subDotActive: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  subMenuTitle: {
    flex: 1,
    fontSize: 13.5,
    color: 'rgba(226, 232, 240, 0.9)',
    fontWeight: '500',
    lineHeight: 19,
  },
  subMenuTitleActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Footer
  footer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
    gap: 10,
  },
  themeRow: {
    gap: 6,
  },
  themeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  themeTitleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(219, 234, 254, 0.85)',
    letterSpacing: 0.3,
  },
  themeSegment: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    borderRadius: 11,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  themeOpt: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
  },
  themeOptActive: {
    backgroundColor: '#FFFFFF',
  },
  themeOptText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DBEAFE',
  },
  themeOptTextActive: {
    color: '#0F2557',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.25)',
    gap: 10,
  },
  logoutIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    flex: 1,
    fontSize: 14.5,
    color: '#FEE2E2',
    fontWeight: '700',
  },
});

export default CustomDrawer;
