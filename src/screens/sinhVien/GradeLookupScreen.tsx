import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Text,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';
import {
  gradeService,
  GradeResponse,
  KhoiKienThucResponse,
} from '../../services/sinhVien/gradeService';

// Import components
import GradeStatistics from '../../components/grade/GradeStatistics';
import GradeTabs, { TabKey } from '../../components/grade/GradeTabs';
import GradeTable from '../../components/grade/GradeTable';
import FailedCourses from '../../components/grade/FailedCourses';
import KnowledgeBlocks from '../../components/grade/KnowledgeBlocks';
import RegistrationResults from '../../components/grade/RegistrationResults';
import DecisionsList from '../../components/grade/DecisionsList';
import CertificatesList from '../../components/grade/CertificatesList';
import AcademicWarnings from '../../components/grade/AcademicWarnings';
import TrainingScores from '../../components/grade/TrainingScores';

const GradeLookupScreen = () => {
  const styles = useAdaptiveStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [gradeData, setGradeData] = useState<GradeResponse | null>(null);
  const [khoiData, setKhoiData] = useState<KhoiKienThucResponse | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('bangdiem');

  useEffect(() => {
    loadGrades();
  }, []);

  const loadGrades = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const [data, khoiKienThuc] = await Promise.all([
        gradeService.getGrades(),
        gradeService.getKhoiKienThuc().catch(() => null),
      ]);
      setGradeData(data);
      setKhoiData(khoiKienThuc);
    } catch (error: any) {
      console.error('Error loading grades:', error);
      setLoadError(error?.message || 'Không thể tải dữ liệu điểm. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      setLoadError('');
      const [data, khoiKienThuc] = await Promise.all([
        gradeService.refreshGrades(),
        gradeService.getKhoiKienThuc().catch(() => null),
      ]);
      setGradeData(data);
      setKhoiData(khoiKienThuc);
    } catch (error: any) {
      console.error('Error refreshing grades:', error);
      setLoadError(error?.message || 'Không thể làm mới dữ liệu điểm.');
    } finally {
      setRefreshing(false);
    }
  };

  const tabBadges = useMemo(() => {
    const totalSubjects =
      gradeData?.DANHSACH_HOCKY?.reduce((sum, s) => sum + (s.DANHSACHDIEM?.length || 0), 0) ?? 0;
    const failedCount = gradeData?.HOCPHAN_CHUAHOANTHANH?.length ?? 0;
    const blocksCount =
      khoiData?.rsTongHop?.filter((k) => k.MAKHOI !== 'TONG' && k.TENKHOI !== 'Tổng').length ?? 0;
    return {
      bangdiem: totalSubjects,
      hocphanno: failedCount,
      khoi: blocksCount,
    };
  }, [gradeData, khoiData]);

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Tra cứu điểm" subtitle="Đang tải bảng điểm..." />

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1E40AF" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Tra cứu điểm"
        subtitle={
          gradeData?.THONGKE?.DIEMTRUNGBINH_TICHLUY_HE4
            ? `GPA tích lũy: ${gradeData.THONGKE.DIEMTRUNGBINH_TICHLUY_HE4.toFixed(2)}`
            : 'Kết quả học tập'
        }
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={refreshing}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {!!loadError && !gradeData && (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={32} color="#DC2626" />
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadGrades}>
              <Text style={styles.retryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        )}
        <GradeStatistics
          gradeData={gradeData}
          onPressFailed={() => setActiveTab('hocphanno')}
        />
        <GradeTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          badges={tabBadges}
        />

        {activeTab === 'bangdiem' && <GradeTable gradeData={gradeData} />}
        {activeTab === 'hocphanno' && <FailedCourses gradeData={gradeData} />}
        {activeTab === 'khoi' && <KnowledgeBlocks khoiData={khoiData} />}
        {activeTab === 'dangky' && <RegistrationResults />}
        {activeTab === 'quyetdinh' && <DecisionsList />}
        {activeTab === 'vanbang' && <CertificatesList />}
        {activeTab === 'canhbao' && <AcademicWarnings />}
        {activeTab === 'renluyen' && <TrainingScores />}
      </ScrollView>
    </View>
  );
};

const baseStyles = StyleSheet.create({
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
  errorBox: {
    margin: 16,
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
  },
  errorText: { fontSize: 14, color: '#DC2626', textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#1E40AF',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});

export default GradeLookupScreen;
