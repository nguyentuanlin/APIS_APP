import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, NavigationProp, ParamListBase } from '@react-navigation/native';
import StudentHeader from '../../components/StudentHeader';
import trainingScoreService, { KeHoachItem } from '../../services/sinhVien/trainingScoreService';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';

const TrainingScoreScreen = () => {
  useTheme();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [keHoachList, setKeHoachList] = useState<KeHoachItem[]>([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      const keHoach = await trainingScoreService.getKeHoachList();
      setKeHoachList(keHoach);
    } catch (error) {
      console.error('Error loading training score data:', error);
      setLoadError(
        error instanceof Error && error.message
          ? error.message
          : 'Không lấy được danh sách kế hoạch rèn luyện. Vui lòng thử lại sau.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StudentHeader title="Điểm rèn luyện" subtitle="Đang tải kế hoạch..." />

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
        title="Điểm rèn luyện"
        subtitle={keHoachList.length > 0 ? `${keHoachList.length} kế hoạch đánh giá` : undefined}
        rightIcon="refresh"
        onRightPress={() => loadData(true)}
        rightDisabled={refreshing}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />}
      >
        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusIconContainer}>
            <MaterialIcons
              name={loadError ? 'error-outline' : 'info'}
              size={48}
              color={loadError ? '#DC2626' : '#3B82F6'}
            />
          </View>
          <Text style={styles.statusTitle}>
            {loadError ? 'Không tải được kế hoạch' : 'Tự đánh giá điểm rèn luyện'}
          </Text>
          <Text style={styles.statusSubtitle}>
            {loadError || 'Chọn kế hoạch để xem phiếu, tự đánh giá, nộp minh chứng và lưu điểm.'}
          </Text>
          {!!loadError && (
            <TouchableOpacity
              onPress={() => loadData()}
              style={{
                marginTop: 12,
                backgroundColor: '#1E40AF',
                paddingHorizontal: 18,
                paddingVertical: 8,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Thử lại</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Ke Hoach List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danh sách kế hoạch</Text>

          {keHoachList.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="inbox" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Chưa có kế hoạch nào</Text>
            </View>
          ) : (
            keHoachList.map((item) => (
              <TouchableOpacity
                key={item.ID}
                style={styles.keHoachCard}
                onPress={() => {
                  navigation.navigate('TrainingScoreDetail', { keHoach: item });
                }}
              >
                <View style={styles.keHoachHeader}>
                  <View style={styles.keHoachIcon}>
                    <MaterialIcons name="emoji-events" size={24} color="#3B82F6" />
                  </View>
                  <View style={styles.keHoachInfo}>
                    <Text style={styles.keHoachTitle}>{item.TEN}</Text>
                    {!!item.MA && <Text style={styles.keHoachMeta}>Mã: {item.MA}</Text>}
                  </View>
                  <MaterialIcons name="chevron-right" size={24} color="#9CA3AF" />
                </View>

                <View style={styles.keHoachDetails}>
                  {!!(item.TUNGAY || item.DENNGAY) && (
                  <View style={styles.detailRow}>
                    <MaterialIcons name="calendar-today" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      Từ {item.TUNGAY} đến {item.DENNGAY}
                    </Text>
                  </View>
                  )}
                  {!!item.DAOTAO_THOIGIANDAOTAO_NAM && (
                  <View style={styles.detailRow}>
                    <MaterialIcons name="school" size={16} color="#6B7280" />
                    <Text style={styles.detailText}>
                      Năm học {item.DAOTAO_THOIGIANDAOTAO_NAM} - Kỳ {item.DAOTAO_THOIGIANDAOTAO_KY}
                    </Text>
                  </View>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Instructions */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Hướng dẫn</Text>
          <View style={styles.instructionItem}>
            <View style={styles.instructionNumber}>
              <Text style={styles.instructionNumberText}>1</Text>
            </View>
            <Text style={styles.instructionText}>
              Chọn kế hoạch để xem chi tiết điểm rèn luyện
            </Text>
          </View>
          <View style={styles.instructionItem}>
            <View style={styles.instructionNumber}>
              <Text style={styles.instructionNumberText}>2</Text>
            </View>
            <Text style={styles.instructionText}>
              Xem phiếu đánh giá và tài liệu minh chứng
            </Text>
          </View>
          <View style={styles.instructionItem}>
            <View style={styles.instructionNumber}>
              <Text style={styles.instructionNumberText}>3</Text>
            </View>
            <Text style={styles.instructionText}>
              Tải xuống tài liệu nếu cần
            </Text>
          </View>
        </View>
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
    fontSize: 18,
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
  statusCard: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  statusIconContainer: {
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
    textAlign: 'center',
  },
  statusSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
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
    fontSize: 14,
    color: '#9CA3AF',
  },
  keHoachCard: {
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
  keHoachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  keHoachIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  keHoachInfo: {
    flex: 1,
  },
  keHoachTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  keHoachMeta: {
    fontSize: 13,
    color: '#6B7280',
  },
  keHoachDetails: {
    paddingLeft: 60,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    color: '#374151',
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
    marginBottom: 16,
  },
  instructionItem: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  instructionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  instructionNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
}));

export default TrainingScoreScreen;
