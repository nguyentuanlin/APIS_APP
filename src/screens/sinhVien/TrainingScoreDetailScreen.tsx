import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  Dimensions,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Text } from 'react-native';
import confirmationService, {
  KeHoachItem,
  FileItem,
  DrlForm,
} from '../../services/sinhVien/trainingScoreService';

const { width: screenWidth } = Dimensions.get('window');

const ConfirmationDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { keHoach } = route.params as { keHoach: KeHoachItem };

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<DrlForm | null>(null);
  const [loadError, setLoadError] = useState('');
  // Giá trị đang nhập ở ô "SV tự đánh giá" (theo THANHPHAN_ID)
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadForm();
  }, []);

  const loadForm = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const next = await confirmationService.getDrlForm(keHoach.ID);
      setForm(next);
      const v: Record<string, string> = {};
      for (const r of next.rows) if (!r.isGroup) v[r.id] = r.value;
      setValues(v);
      if (next.resultWarning) Alert.alert('Cảnh báo', next.resultWarning);
    } catch (error) {
      console.error('Error loading DRL form:', error);
      setForm(null);
      setLoadError(
        error instanceof Error && error.message
          ? error.message
          : 'Không lấy được dữ liệu từ hệ thống đào tạo. Vui lòng thử lại sau.',
      );
    } finally {
      setLoading(false);
    }
  };

  /** Lưu các ô đã đổi so với giá trị tải về (web: btnSave → drl-save) */
  const handleSave = () => {
    if (!form) return;
    const changed = form.rows
      .filter((r) => r.editable && (values[r.id] ?? '') !== r.value)
      .map((r) => ({ id: r.id, value: values[r.id] ?? '' }));
    if (changed.length === 0) {
      Alert.alert('Thông báo', 'Không có thay đổi để lưu');
      return;
    }
    Alert.alert('Xác nhận', `Bạn có chắc chắn lưu ${changed.length} dữ liệu không?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Lưu',
        onPress: async () => {
          setSaving(true);
          const r = await confirmationService.saveDrlScores(keHoach.ID, changed);
          setSaving(false);
          if (!r.success) {
            Alert.alert('Lỗi', r.message);
            return;
          }
          const summary = `Lưu thành công ${r.succeeded}/${r.total} dữ liệu`;
          Alert.alert(
            r.succeeded === r.total ? 'Thành công' : 'Cảnh báo',
            r.message ? `${summary}\n${r.message}` : summary,
          );
          loadForm();
        },
      },
    ]);
  };

  const handleFilePress = async (file: FileItem) => {
    try {
      if (file.DUONGDAN) {
        const canOpen = await Linking.canOpenURL(file.DUONGDAN);
        if (canOpen) {
          await Linking.openURL(file.DUONGDAN);
        } else {
          Alert.alert('Lỗi', 'Không thể mở file này');
        }
      }
    } catch (error) {
      console.error('Error opening file:', error);
      Alert.alert('Lỗi', 'Không thể mở file');
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getFileIcon = (fileName: string): string => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'picture-as-pdf';
      case 'doc':
      case 'docx':
        return 'description';
      case 'xls':
      case 'xlsx':
        return 'table-chart';
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
        return 'image';
      default:
        return 'insert-drive-file';
    }
  };

  const renderEvaluationRows = () => {
    if (!form) return null;
    return form.rows.map((row) =>
      row.isGroup ? (
        <View key={row.id} style={styles.tableRow}>
          <View style={[styles.tableCell, { width: 570 }]}>
            <Text style={styles.sectionTitle}>{row.name}</Text>
          </View>
        </View>
      ) : (
        <View key={row.id} style={styles.tableRow}>
          <View style={[styles.tableCell, { width: 250 }]}>
            <Text style={styles.cellText}>{row.name}</Text>
          </View>
          <View style={[styles.tableCell, { width: 80 }]}>
            {row.editable ? (
              <TextInput
                style={[
                  styles.scoreInput,
                  (values[row.id] ?? '') !== row.value && styles.scoreInputDirty,
                ]}
                value={values[row.id] ?? ''}
                onChangeText={(t) => setValues((p) => ({ ...p, [row.id]: t }))}
                keyboardType="decimal-pad"
                maxLength={50}
                editable={!saving}
              />
            ) : (
              <Text style={styles.cellText}>{row.value}</Text>
            )}
          </View>
          <View style={[styles.tableCell, { width: 80 }]} />
          <View style={[styles.tableCell, { width: 80 }]} />
          <View style={[styles.tableCell, { width: 80 }]}>
            {(form.files[row.id] ?? []).map((file) => (
              <TouchableOpacity key={file.ID} onPress={() => handleFilePress(file)}>
                <MaterialIcons name="cloud-download" size={22} color="#3B82F6" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ),
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#3B82F6', '#1E40AF']} style={styles.gradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chi tiết kế hoạch</Text>
          <View style={styles.backButton} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Ke Hoach Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <MaterialIcons name="description" size={32} color="#3B82F6" />
            <Text style={styles.infoTitle}>{keHoach.TEN}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Mã kế hoạch:</Text>
            <Text style={styles.infoValue}>{keHoach.MA}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Thời gian:</Text>
            <Text style={styles.infoValue}>
              {keHoach.TUNGAY} - {keHoach.DENNGAY}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Năm học:</Text>
            <Text style={styles.infoValue}>
              {keHoach.DAOTAO_THOIGIANDAOTAO_NAM} - Kỳ {keHoach.DAOTAO_THOIGIANDAOTAO_KY}
            </Text>
          </View>
        </View>

        {/* Tài liệu đính kèm Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialIcons name="cloud" size={24} color="#3B82F6" />
            <Text style={styles.sectionTitle}>Tài liệu đính kèm</Text>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Đang tải tài liệu...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="error-outline" size={48} color="#DC2626" />
              <Text style={styles.emptyText}>{loadError}</Text>
              <TouchableOpacity onPress={loadForm} style={styles.fileActionButton}>
                <MaterialIcons name="refresh" size={20} color="#3B82F6" />
                <Text style={styles.fileActionText}>Tải lại</Text>
              </TouchableOpacity>
            </View>
          ) : !form || form.rows.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialIcons name="inbox" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Kế hoạch chưa có tiêu chí đánh giá</Text>
            </View>
          ) : (
            <View style={styles.documentContainer}>
              {/* Document Preview */}
              <View style={styles.documentPreview}>
                <View style={styles.documentHeader}>
                  <Text style={styles.documentTitle}>
                    BỘ GIÁO DỤC VÀ ĐÀO TẠO
                  </Text>
                  <Text style={styles.documentSubtitle}>
                    CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM{'\n'}
                    Độc lập - Tự do - Hạnh phúc
                  </Text>
                </View>

                <Text style={styles.formTitle}>
                  PHIẾU ĐÁNH GIÁ KẾT QUẢ RÈN LUYỆN CHO SINH VIÊN
                </Text>

                {form.info && (
                  <View style={{ marginBottom: 12 }}>
                    {[
                      ['Họ tên', form.info.fullName],
                      ['Mã số SV', form.info.studentCode],
                      ['Lớp', form.info.className],
                      ['Khóa', form.info.cohort],
                      ['Khoa', form.info.faculty],
                      ['Ngày sinh', form.info.birthDate],
                      ['Học kỳ', form.info.semester],
                      ['Năm học', form.info.schoolYear],
                    ]
                      .filter(([, v]) => Boolean(v))
                      .map(([label, value]) => (
                        <Text key={label} style={styles.cellText}>
                          {label}: <Text style={{ fontWeight: '600' }}>{value}</Text>
                        </Text>
                      ))}
                  </View>
                )}

                {/* Evaluation Table */}
                <View style={styles.tableContainer}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                    <View>
                      {/* Table Header */}
                      <View style={styles.tableHeader}>
                        <View style={[styles.tableCell, styles.headerCell, { width: 250 }]}>
                          <Text style={styles.headerText}>Nội dung đánh giá</Text>
                        </View>
                        <View style={[styles.tableCell, styles.headerCell, { width: 80 }]}>
                          <Text style={styles.headerText}>SV tự{'\n'}đánh giá</Text>
                        </View>
                        <View style={[styles.tableCell, styles.headerCell, { width: 80 }]}>
                          <Text style={styles.headerText}>HD cấp{'\n'}khoa{'\n'}đánh giá</Text>
                        </View>
                        <View style={[styles.tableCell, styles.headerCell, { width: 80 }]}>
                          <Text style={styles.headerText}>HD cấp{'\n'}trường{'\n'}đánh giá</Text>
                        </View>
                        <View style={[styles.tableCell, styles.headerCell, { width: 80 }]}>
                          <Text style={styles.headerText}>Files{'\n'}minh{'\n'}chứng</Text>
                        </View>
                      </View>

                      {/* Table Rows */}
                      {renderEvaluationRows()}
                    </View>
                  </ScrollView>
                </View>

                {/* Lưu điểm tự đánh giá */}
                {form.rows.some((r) => r.editable) && (
                  <View style={styles.fileActions}>
                    <TouchableOpacity
                      style={[styles.fileActionButton, { justifyContent: 'center' }]}
                      onPress={handleSave}
                      disabled={saving}
                      activeOpacity={0.7}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color="#3B82F6" />
                      ) : (
                        <MaterialIcons name="save" size={20} color="#3B82F6" />
                      )}
                      <Text style={styles.fileActionText}>Lưu điểm tự đánh giá</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>

        {/* Hướng dẫn */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Hướng dẫn</Text>
          <View style={styles.instructionItem}>
            <MaterialIcons name="info" size={20} color="#3B82F6" />
            <Text style={styles.instructionText}>
              Nhập điểm ở cột "SV tự đánh giá" rồi bấm Lưu; nhấn biểu tượng tải về để xem file minh chứng
            </Text>
          </View>
          <View style={styles.instructionItem}>
            <MaterialIcons name="info" size={20} color="#3B82F6" />
            <Text style={styles.instructionText}>
              Nộp file minh chứng hiện làm trên cổng sinh viên web
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scoreInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 6,
    minWidth: 56,
    textAlign: 'center',
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  scoreInputDirty: {
    borderColor: '#F97316',
    backgroundColor: '#FFF7ED',
  },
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
  content: {
    flex: 1,
  },
  infoCard: {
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
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginLeft: 12,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    marginLeft: 8,
  },
  loadingContainer: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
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
  documentContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  documentPreview: {
    width: '100%',
  },
  documentHeader: {
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  documentTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#111827',
    textAlign: 'center',
  },
  documentSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 20,
    textTransform: 'uppercase',
  },
  tableContainer: {
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#D1D5DB',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#D1D5DB',
  },
  tableCell: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderColor: '#D1D5DB',
    minHeight: 40,
  },
  headerCell: {
    backgroundColor: '#EFF6FF',
  },
  headerText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E40AF',
    textAlign: 'center',
  },
  cellText: {
    fontSize: 12,
    color: '#374151',
    textAlign: 'left',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  fileActions: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  fileActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    marginBottom: 8,
  },
  fileActionText: {
    fontSize: 13,
    color: '#1E40AF',
    marginLeft: 8,
    flex: 1,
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

export default ConfirmationDetailScreen;
