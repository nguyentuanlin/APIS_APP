// Hồ sơ cá nhân — lối vào các nhóm quá trình của cán bộ/giảng viên.
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, createAdaptiveStyleSheet } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { PROFILE_HUB_GROUPS } from '../../config/lecturerProfileConfig';

const LecturerProfileHubScreen = () => {
  useTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth() as any;
  const rawName = String(user?.fullname || '').trim();
  // fullname đôi khi là GUID (tài khoản chưa có tên) → không hiện
  const name = /^[0-9a-f-]{20,}$/i.test(rawName) ? '' : rawName;

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1E40AF', '#1E3A8A', '#1E293B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
            <MaterialIcons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Hồ sơ cá nhân</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.heroRow}>
          <View style={styles.avatar}>
            <MaterialIcons name="person" size={30} color="#1E40AF" />
          </View>
          <View style={{ flex: 1 }}>
            {!!name && <Text style={styles.heroName} numberOfLines={1}>{name}</Text>}
            <Text style={styles.heroSub}>Cập nhật quá trình công tác, đào tạo, lương… ngay trên điện thoại</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        <View style={styles.grid}>
          {PROFILE_HUB_GROUPS.map((g) => (
            <TouchableOpacity
              key={g.key}
              activeOpacity={0.85}
              style={styles.tile}
              onPress={() => navigation.navigate('LecturerProcess', { group: g.key })}
            >
              <View style={[styles.tileIcon, { backgroundColor: `${g.color}18` }]}>
                <MaterialIcons name={g.icon} size={24} color={g.color} />
              </View>
              <Text style={styles.tileTitle} numberOfLines={2}>{g.title}</Text>
              <Text style={styles.tileSub} numberOfLines={2}>{g.subtitle}</Text>
              {g.entities.length > 1 && (
                <View style={[styles.tileBadge, { backgroundColor: `${g.color}14` }]}>
                  <Text style={[styles.tileBadgeText, { color: g.color }]}>{g.entities.length} mục</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = createAdaptiveStyleSheet(StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  header: { paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  heroName: { color: '#fff', fontSize: 17, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48.5%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0', minHeight: 140, shadowColor: '#0F172A', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  tileIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  tileTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', lineHeight: 19 },
  tileSub: { fontSize: 12, color: '#64748B', marginTop: 4, lineHeight: 16 },
  tileBadge: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  tileBadgeText: { fontSize: 11, fontWeight: '800' },
}));

export default LecturerProfileHubScreen;
