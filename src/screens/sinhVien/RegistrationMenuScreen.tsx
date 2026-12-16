import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Text,
  RefreshControl,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import MenuIcon from '../../components/MenuIcon';
import StudentHeader from '../../components/StudentHeader';
import { useNavigation } from '@react-navigation/native';
import menuService, { MenuItem } from '../../services/chung/menuService';
import { targetForStudentMenu } from '../../config/studentRoutes';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

const RegistrationMenuScreen = () => {
  useTheme();
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  useEffect(() => {
    loadMenu();
  }, []);

  const loadMenu = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      const allMenus = await menuService.getMenuByUser();
      const registrationMenus = menuService.getRegistrationMenus(allMenus);
      setMenuItems(registrationMenus);
    } catch (error: any) {
      console.error('[RegistrationMenuScreen] Error loading menu:', error);
      setLoadError(error?.message || 'Không thể tải danh sách chức năng đăng ký.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleMenuPress = (item: MenuItem) => {
    // Ưu tiên route động chuẩn cổng SV web mới (studentRoutes.ts — hỗ trợ đủ 34 màn + params #xemnv)
    const target = targetForStudentMenu(item.DUONGDANFILE, item.DUONGDANHIENTHI);
    if (target?.screen) {
      (navigation as any).navigate(target.screen, target.params);
      return;
    }

    const menuMapping: { [key: string]: string } = {
      'CSV.DAKY': 'CourseRegistration',
      'CSV.NVON': 'WishlistRegistration',
      'CSV.TCDAKY': 'RegistrationResult',
      'CSVDKDH': 'StudyOrientation',
      'CSVDKTMT': 'ExamRetake',
      'DKCND': 'GradeRecognition',
      'CSV.HXTN': 'GraduationApplication',
    };

    const screenName = menuMapping[item.MACHUCNANG];
    if (screenName) {
      (navigation as any).navigate(screenName);
    }
  };

  const getMenuColor = (machucnang: string): string => {
    const colorMap: { [key: string]: string } = {
      'CSV.DAKY': '#3B82F6',
      'CSV.NVON': '#EC4899',
      'CSVXEDM': '#8B5CF6',
      'CSV.TCDAKY': '#10B981',
      'CSVDKDH': '#F59E0B',
      'CSVDKTMT': '#EF4444',
    };
    
    return colorMap[machucnang] || '#6B7280';
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Đăng ký trực tuyến" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải menu...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Đăng ký trực tuyến"
        rightIcon="refresh"
        onRightPress={() => loadMenu(true)}
      />

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadMenu(true)} />}
      >
        {!!loadError ? (
          <View style={{ margin: 16, padding: 20, backgroundColor: '#FFFFFF', borderRadius: 12, alignItems: 'center', gap: 10 }}>
            <MaterialIcons name="error-outline" size={32} color="#DC2626" />
            <Text style={{ fontSize: 14, color: '#DC2626', textAlign: 'center' }}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => loadMenu()}
              style={{ backgroundColor: '#1E40AF', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : menuItems.length === 0 ? (
          <View style={{ margin: 16, padding: 24, backgroundColor: '#FFFFFF', borderRadius: 12, alignItems: 'center', gap: 8 }}>
            <MaterialIcons name="inbox" size={40} color="#94A3B8" />
            <Text style={{ fontSize: 14, color: '#64748B' }}>Hiện chưa có chức năng đăng ký khả dụng</Text>
          </View>
        ) : (
        <View style={styles.menuContainer}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.ID}
              style={styles.menuItem}
              onPress={() => handleMenuPress(item)}
            >
              <View style={styles.menuIconContainer}>
                <View style={[styles.menuIcon, { backgroundColor: `${getMenuColor(item.MACHUCNANG)}15` }]}>
                  <MenuIcon
                    machucnang={item.MACHUCNANG}
                    tenanh={item.TENANH}
                    tenchucnang={item.TENCHUCNANG}
                    duongdanfile={item.DUONGDANFILE}
                    duongdanhienthi={item.DUONGDANHIENTHI}
                    size={24}
                    color={getMenuColor(item.MACHUCNANG)}
                  />
                </View>
                {index < menuItems.length - 1 && <View style={styles.connector} />}
              </View>
              
              <View style={styles.menuContent}>
                <Text style={styles.menuTitle}>{item.TENCHUCNANG}</Text>
                {item.MOTA && (
                  <Text style={styles.menuDescription}>{item.MOTA}</Text>
                )}
              </View>

              <MaterialIcons name="chevron-right" size={24} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  gradient: {
    paddingBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
  menuContainer: {
    padding: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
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
  menuIconContainer: {
    alignItems: 'center',
    marginRight: 16,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: {
    position: 'absolute',
    top: 48,
    width: 2,
    height: 40,
    backgroundColor: '#E5E7EB',
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  menuDescription: {
    fontSize: 13,
    color: '#6B7280',
  },
}));

export default RegistrationMenuScreen;
