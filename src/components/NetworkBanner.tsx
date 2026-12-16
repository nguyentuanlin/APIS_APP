import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, AppState } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { onNetworkStatus, setNetworkOffline } from '../services/chung/sessionEvents';
import { API_HOST } from '../config/apiHosts';

/**
 * Thanh thông báo nổi nhẹ nhàng khi mất kết nối tới máy chủ trường
 * (tự động ẩn ngay khi mạng khôi phục hoặc người dùng bấm "Thử lại").
 */
const NetworkBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    return onNetworkStatus(setOffline);
  }, []);

  const checkReachability = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 5000);
      await fetch(API_HOST, { method: 'HEAD', signal: controller.signal });
      clearTimeout(t);
      setNetworkOffline(false);
    } catch {
      // Vẫn đang mất kết nối
    } finally {
      setChecking(false);
    }
  };

  // Tự kiểm tra lại khi người dùng quay lại app từ nền
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && offline) {
        checkReachability();
      }
    });
    return () => sub.remove();
  }, [offline]);

  if (!offline) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { top: Math.max(insets.top + 6, 42) }]}
    >
      <View style={styles.pill}>
        <MaterialIcons name="wifi-off" size={16} color="#FEF2F2" />
        <Text style={styles.text} numberOfLines={1}>
          Không có kết nối tới máy chủ trường
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={checkReachability}
          disabled={checking}
          activeOpacity={0.8}
        >
          <Text style={styles.retryText}>{checking ? 'Đang thử...' : 'Thử lại'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9998,
    elevation: 9998,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#B91C1C',
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 99,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  text: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  retryBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  retryText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default NetworkBanner;
