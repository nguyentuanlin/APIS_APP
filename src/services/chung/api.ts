import axios, { AxiosInstance, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_HOSTS } from '../../config/apiHosts';
import { emitSessionExpired, setNetworkOffline } from './sessionEvents';

const API_BASE_URL = API_HOSTS.cms;

// Tạo axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Thêm token vào header
apiClient.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Xử lý lỗi
apiClient.interceptors.response.use(
  (response) => {
    setNetworkOffline(false);
    return response;
  },
  async (error: AxiosError) => {
    if (!error.response && error.message && /network error/i.test(error.message)) {
      setNetworkOffline(true);
    }
    if (error.response?.status === 401) {
      const reqUrl = String(error.config?.url || '');
      const isAuthReq = /login|dangnhap|authenticate/i.test(reqUrl);
      if (!isAuthReq) {
        // Token hết hạn / bị thu hồi -> xóa token và thông báo AuthContext đẩy về Login
        await AsyncStorage.removeItem('access_token');
        await AsyncStorage.removeItem('userData');
        await AsyncStorage.removeItem('session_expires_at');
        emitSessionExpired('Axios 401');
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
export { API_BASE_URL };
