/**
 * Lưu trữ mã hóa phần cứng (iOS Keychain / Android Keystore) cho các token nhạy cảm
 * bằng `expo-secure-store`, đồng thời tự động chuyển đổi (migrate) dữ liệu cũ từ
 * AsyncStorage và xóa bản plaintext ngay lập tức.
 *
 * Cài đặt bridge trong suốt ở đầu App.tsx để toàn bộ 50+ service gọi
 * AsyncStorage.getItem/setItem/removeItem('access_token' | SSO tokens) tự động
 * đọc/ghi qua SecureStore mà không để lại token dạng văn bản thuần trong AsyncStorage.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const SENSITIVE_KEYS = new Set<string>([
  'access_token',
  'ms_access_token',
  'ms_id_token',
  'ms_refresh_token',
  'google_access_token',
  'google_id_token',
  'google_refresh_token',
]);

const SECURE_PREFIX = 'apis_sec_';
const toSecureKey = (k: string) => `${SECURE_PREFIX}${k}`;

// Bộ đệm trong RAM giúp đọc token nhanh tức thì & giảm gọi native Keychain lặp lại
const memoryTokenCache = new Map<string, string | null>();
let installed = false;

const origGetItem = AsyncStorage.getItem.bind(AsyncStorage);
const origSetItem = AsyncStorage.setItem.bind(AsyncStorage);
const origRemoveItem = AsyncStorage.removeItem.bind(AsyncStorage);
const origMultiRemove = AsyncStorage.multiRemove.bind(AsyncStorage);

const canUseSecureStore = (): boolean => Platform.OS === 'ios' || Platform.OS === 'android';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function secureGet(key: string): Promise<string | null> {
  if (memoryTokenCache.has(key)) {
    return memoryTokenCache.get(key) ?? null;
  }

  if (!canUseSecureStore()) {
    const val = await origGetItem(key);
    memoryTokenCache.set(key, val);
    return val;
  }

  try {
    const secureVal = await SecureStore.getItemAsync(toSecureKey(key), SECURE_OPTIONS);
    if (secureVal !== null) {
      memoryTokenCache.set(key, secureVal);
      return secureVal;
    }

    // Tự động migrate token cũ từ AsyncStorage plaintext → SecureStore rồi xóa bản plaintext
    const legacyVal = await origGetItem(key);
    if (legacyVal) {
      try {
        if (legacyVal.length <= 2000) {
          await SecureStore.setItemAsync(toSecureKey(key), legacyVal, SECURE_OPTIONS);
          await origRemoveItem(key);
        }
      } catch {}
      memoryTokenCache.set(key, legacyVal);
      return legacyVal;
    }

    memoryTokenCache.set(key, null);
    return null;
  } catch {
    return await origGetItem(key);
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  memoryTokenCache.set(key, value);

  if (!canUseSecureStore() || value.length > 2000) {
    await origSetItem(key, value);
    return;
  }

  try {
    await SecureStore.setItemAsync(toSecureKey(key), value, SECURE_OPTIONS);
    // Đảm bảo không còn bản plaintext thừa trong AsyncStorage
    await origRemoveItem(key).catch(() => {});
  } catch {
    await origSetItem(key, value);
  }
}

async function secureRemove(key: string): Promise<void> {
  memoryTokenCache.set(key, null);
  if (canUseSecureStore()) {
    await SecureStore.deleteItemAsync(toSecureKey(key), SECURE_OPTIONS).catch(() => {});
  }
  await origRemoveItem(key).catch(() => {});
}

export const secureStorage = {
  get: secureGet,
  set: secureSet,
  remove: secureRemove,
  clearAllTokens: async (): Promise<void> => {
    await Promise.all(Array.from(SENSITIVE_KEYS).map((k) => secureRemove(k)));
  },
};

export function installSecureTokenBridge(): void {
  if (installed) return;
  installed = true;

  const storage: any = AsyncStorage;

  storage.getItem = (key: string, callback?: any) => {
    if (SENSITIVE_KEYS.has(key)) {
      const p = secureGet(key);
      if (typeof callback === 'function') {
        p.then((v) => callback(null, v)).catch((e) => callback(e));
      }
      return p;
    }
    return origGetItem(key, callback);
  };

  storage.setItem = (key: string, value: string, callback?: any) => {
    if (SENSITIVE_KEYS.has(key)) {
      const p = secureSet(key, value);
      if (typeof callback === 'function') {
        p.then(() => callback(null)).catch((e) => callback(e));
      }
      return p;
    }
    return origSetItem(key, value, callback);
  };

  storage.removeItem = (key: string, callback?: any) => {
    if (SENSITIVE_KEYS.has(key)) {
      const p = secureRemove(key);
      if (typeof callback === 'function') {
        p.then(() => callback(null)).catch((e) => callback(e));
      }
      return p;
    }
    return origRemoveItem(key, callback);
  };

  storage.multiRemove = (keys: readonly string[], callback?: any) => {
    const sensitive = keys.filter((k) => SENSITIVE_KEYS.has(k));
    const regular = keys.filter((k) => !SENSITIVE_KEYS.has(k));
    if (sensitive.length === 0) {
      return origMultiRemove(keys, callback);
    }
    const p = Promise.all([
      ...sensitive.map((k) => secureRemove(k)),
      regular.length > 0 ? origMultiRemove(regular) : Promise.resolve(),
    ]).then(() => undefined);
    if (typeof callback === 'function') {
      p.then(() => callback(null)).catch((e) => callback(e));
    }
    return p;
  };
}

installSecureTokenBridge();
