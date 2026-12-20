// Danh sách chức năng con của một mục menu cổng cán bộ (mở từ trang chủ giảng viên).
// Chức năng nào app đã hỗ trợ thì mở đúng màn; chưa hỗ trợ thì hiện mờ "Dùng trên web".
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';
import { processGroupForMenuPath } from '../../config/lecturerProfileConfig';
import { resolveLecturerItem } from '../../config/lecturerRoutes';
import type { LecturerMenuItem } from '../../services/giangVien/lecturerService';

type Params = { title?: string; items?: LecturerMenuItem[] };

const LecturerMenuSectionScreen = () => {
  useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { title = 'Chức năng', items = [] } = (route.params || {}) as Params;
  const [kw, setKw] = useState('');

  const rows = useMemo(() => {
    const sorted = [...items].sort((a, b) => parseInt(a.THUTU || '0', 10) - parseInt(b.THUTU || '0', 10));
    const withTarget = sorted.map((it) => ({ it, target: resolveLecturerItem(it), group: processGroupForMenuPath(it.DUONGDANFILE) }));
    // Chức năng dùng được lên trước
    withTarget.sort((a, b) => Number(!a.target) - Number(!b.target));
    const q = kw.trim().toLowerCase();
    return q ? withTarget.filter((x) => x.it.TENCHUCNANG.toLowerCase().includes(q)) : withTarget;
  }, [items, kw]);

  const usable = rows.filter((r) => r.target).length;

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1E40AF', '#1E3A8A', '#1E293B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
            <MaterialIcons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
            <Text style={styles.headerSub}>{items.length} chức năng · {usable} dùng được trên app</Text>
          </View>
        </View>
        {items.length > 6 && (
          <View style={styles.search}>
            <MaterialIcons name="search" size={18} color="rgba(255,255,255,0.75)" />
            <TextInput
              value={kw}
              onChangeText={setKw}
              placeholder="Tìm chức năng…"
              placeholderTextColor="rgba(255,255,255,0.6)"
              style={styles.searchInput}
            />
            {!!kw && (
              <TouchableOpacity onPress={() => setKw('')} hitSlop={8}>
                <MaterialIcons name="close" size={18} color="rgba(255,255,255,0.75)" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </LinearGradient>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.it.ID}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialIcons name="search-off" size={40} color="#CBD5E1" />
            <Text style={styles.muted}>{kw ? 'Không tìm thấy chức năng phù hợp' : 'Mục này chưa có chức năng con'}</Text>
          </View>
        }
        renderItem={({ item: { it, target, group } }) => {
          const color = group?.color || (target ? '#2563EB' : '#94A3B8');
          return (
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.row, !target && styles.rowOff]}
              onPress={() => {
                if (target) navigation.navigate(target.screen, target.params);
                else Alert.alert(it.TENCHUCNANG, 'Chức năng này hiện dùng trên cổng cán bộ web, chưa có trên ứng dụng.');
              }}
            >
              <View style={[styles.rowIcon, { backgroundColor: `${color}18` }]}>
                <MaterialIcons name={group?.icon || (target ? 'apps' : 'language')} size={22} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, !target && { color: '#64748B' }]} numberOfLines={2}>{it.TENCHUCNANG}</Text>
                {!target ? (
                  <Text style={styles.rowSub}>Dùng trên web</Text>
                ) : group?.entities.some((e) => e.readOnly) ? (
                  <Text style={styles.rowSub}>Xem trên app</Text>
                ) : null}
              </View>
              <MaterialIcons name={target ? 'chevron-right' : 'open-in-new'} size={20} color="#CBD5E1" />
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  header: { paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  headerBar: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 12, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowOff: { backgroundColor: '#F8FAFC' },
  rowIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  rowSub: { fontSize: 11.5, color: '#94A3B8', marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  muted: { color: '#64748B', fontSize: 13 },
}));

export default LecturerMenuSectionScreen;
