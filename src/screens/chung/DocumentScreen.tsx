import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  RefreshControl,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import StudentHeader from '../../components/StudentHeader';
import { useAdaptiveStyles } from '../../contexts/ThemeContext';
import documentService, { VanBanItem } from '../../services/chung/documentService';

const DocumentScreen = () => {
  const insets = useSafeAreaInsets();
  const styles = useAdaptiveStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<VanBanItem[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await documentService.getVanBanList();
      setList(data);
    } catch (e: any) {
      console.error('[Document] load error:', e);
      setError(e?.message || 'Không tải được danh sách văn bản');
      setList([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (it) =>
        (it.TENVANBAN || '').toLowerCase().includes(q) ||
        (it.SOHIEU || '').toLowerCase().includes(q),
    );
  }, [list, search]);

  const handleOpenFile = async (item: VanBanItem) => {
    try {
      setOpening(item.ID);
      const file = await documentService.getFile(item.ID);
      if (!file?.url) {
        Alert.alert('Không có file', 'Văn bản này chưa có file đính kèm');
        return;
      }
      await Linking.openURL(file.url);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể mở file');
    } finally {
      setOpening(null);
    }
  };

  return (
    <View style={styles.container}>
      <StudentHeader
        title="Văn bản, quy định"
        subtitle={loading ? 'Đang tải...' : `${filteredList.length} tài liệu`}
        rightIcon="refresh"
        onRightPress={onRefresh}
        rightDisabled={loading || refreshing}
      >
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={18} color="#DBEAFE" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm tên văn bản hoặc số hiệu..."
            placeholderTextColor="rgba(255,255,255,0.72)"
            style={styles.searchInput}
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialIcons name="close" size={18} color="#DBEAFE" />
            </TouchableOpacity>
          )}
        </View>
      </StudentHeader>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 32) }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1E40AF" />}
      >
        {loading && !refreshing ? (
          <View style={{ gap: 10 }}>
            {[1, 2, 3, 4].map((k) => (
              <View key={k} style={styles.skeletonCard} />
            ))}
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEF2F2' }]}>
              <MaterialIcons name="cloud-off" size={32} color="#DC2626" />
            </View>
            <Text style={styles.emptyTitle}>Không tải được văn bản</Text>
            <Text style={styles.emptySub}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadData}>
              <MaterialIcons name="refresh" size={16} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : filteredList.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons name="description" size={34} color="#2563EB" />
            </View>
            <Text style={styles.emptyTitle}>
              {search ? 'Không tìm thấy văn bản phù hợp' : 'Chưa có văn bản nào'}
            </Text>
          </View>
        ) : (
          filteredList.map((item, idx) => (
            <TouchableOpacity
              key={`${item.ID}_${idx}`}
              style={styles.card}
              onPress={() => handleOpenFile(item)}
              disabled={opening === item.ID}
              activeOpacity={0.78}
            >
              <View style={styles.iconBox}>
                <MaterialIcons name="description" size={24} color="#1E40AF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.TENVANBAN || '(Không có tên)'}
                </Text>
                <View style={styles.metaRow}>
                  {!!item.SOHIEU && (
                    <View style={styles.metaPill}>
                      <MaterialIcons name="tag" size={12} color="#1E40AF" />
                      <Text style={styles.metaPillText}>{item.SOHIEU}</Text>
                    </View>
                  )}
                  {!!item.NGAYBANHANH && (
                    <View style={styles.metaDateRow}>
                      <MaterialIcons name="event" size={13} color="#64748B" />
                      <Text style={styles.cardMeta}>{item.NGAYBANHANH}</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.downloadBtn}>
                {opening === item.ID ? (
                  <ActivityIndicator size="small" color="#1E40AF" />
                ) : (
                  <MaterialIcons name="file-download" size={20} color="#1E40AF" />
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#FFFFFF', padding: 0 },
  body: { flex: 1, padding: 16 },
  skeletonCard: { height: 86, borderRadius: 16, backgroundColor: '#E2E8F0' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 2,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 20 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  metaPillText: { fontSize: 11.5, fontWeight: '700', color: '#1E40AF' },
  metaDateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardMeta: { fontSize: 12, color: '#64748B' },
  downloadBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 36,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  emptySub: { fontSize: 13.5, color: '#64748B', textAlign: 'center', marginTop: 6 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E40AF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 14,
  },
  retryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
});

export default DocumentScreen;
