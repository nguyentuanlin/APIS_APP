/**
 * Gắn header "kiểu trình duyệt" cho mọi request gọi API trường.
 *
 * Từ bản ATTT, Apis.CommonV1 APIs.TryRetrieveToken (mọi API có [Authorize])
 * chỉ nhận token khi request có:
 *   - Referer chứa ".aspx"            (không có → 05.NO_REFERER, sai → 04.REFERER_INVALID)
 *   - Accept-Language                 (không có → 08.NO_ACCEPT_LANGUAGE)
 *   - User-Agent chứa "Mozilla"       (không có/sai → 07/06)
 * React Native không tự gửi Referer và User-Agent mặc định là "…CFNetwork/Darwin"
 * / "okhttp" → token bị bỏ → IIS trả trang HTML 401 cho mọi API.
 *
 * Vá ở XMLHttpRequest vì cả fetch (whatwg-fetch của RN) lẫn axios đều đi qua nó,
 * nên không phải sửa từng service. Header nào service đã tự đặt thì giữ nguyên.
 */
import { Platform } from 'react-native';
import { API_HOST } from '../../config/apiHosts';
import { emitSessionExpired, setNetworkOffline } from './sessionEvents';

const FETCH_TIMEOUT_MS = 30000;
const AUTH_EXEMPT_PATH_RE = /\/(Login|DangNhap|Authenticate|Logout)/i;

const REFERER = `${API_HOST}/qtdh/index.aspx`;
const USER_AGENT =
  Platform.OS === 'ios'
    ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile APIS_APP'
    : 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Mobile APIS_APP';

const DEFAULT_HEADERS: Record<string, string> = {
  Referer: REFERER,
  'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
  'User-Agent': USER_AGENT,
};

const hostOf = (url: string): string => {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url || '');
  return m ? m[1].toLowerCase() : '';
};

const API_HOSTNAME = hostOf(API_HOST);

let installed = false;

function mergeHeadersForApi(input: any, initHeaders: any): Record<string, string> {
  const merged: Record<string, string> = {};
  const lowerKeys = new Set<string>();

  const addEntry = (k: string, v: string) => {
    const lk = String(k).toLowerCase();
    for (const existing of Object.keys(merged)) {
      if (existing.toLowerCase() === lk) {
        delete merged[existing];
        break;
      }
    }
    merged[k] = String(v);
    lowerKeys.add(lk);
  };

  const ingest = (h: any) => {
    if (!h) return;
    if (typeof h.forEach === 'function') {
      h.forEach((v: string, k: string) => addEntry(k, v));
    } else if (Array.isArray(h)) {
      for (const pair of h) {
        if (Array.isArray(pair) && pair.length >= 2) {
          addEntry(pair[0], pair[1]);
        }
      }
    } else if (typeof h === 'object') {
      for (const [k, v] of Object.entries(h)) {
        if (v !== undefined && v !== null) addEntry(k, String(v));
      }
    }
  };

  if (input && typeof input === 'object' && input.headers) {
    ingest(input.headers);
  }
  ingest(initHeaders);

  for (const [k, v] of Object.entries(DEFAULT_HEADERS)) {
    if (!lowerKeys.has(k.toLowerCase())) {
      merged[k] = v;
    }
  }

  return merged;
}

export function installBrowserHeaders(): void {
  if (installed) return;
  installed = true;

  // 1) Patch XMLHttpRequest (axios & RN fetch legacy)
  const XHR: any = (global as any).XMLHttpRequest;
  if (XHR && XHR.prototype) {
    const proto = XHR.prototype;
    const origOpen = proto.open;
    const origSetHeader = proto.setRequestHeader;
    const origSend = proto.send;

    proto.open = function (method: string, url: string, ...rest: any[]) {
      this.__apisUrl = url;
      this.__apisHeaders = {};
      return origOpen.call(this, method, url, ...rest);
    };

    proto.setRequestHeader = function (name: string, value: string) {
      if (this.__apisHeaders) this.__apisHeaders[String(name).toLowerCase()] = true;
      return origSetHeader.call(this, name, value);
    };

    proto.send = function (body?: any) {
      try {
        if (API_HOSTNAME && hostOf(this.__apisUrl) === API_HOSTNAME) {
          const set = this.__apisHeaders || {};
          Object.keys(DEFAULT_HEADERS).forEach((k) => {
            if (!set[k.toLowerCase()]) origSetHeader.call(this, k, DEFAULT_HEADERS[k]);
          });
        }
      } catch {
        // không chặn request nếu gắn header lỗi
      }
      return origSend.call(this, body);
    };
  }

  // 2) Patch globalThis.fetch (bắt buộc trên Expo SDK 55+/58 vì expo/fetch không đi qua XMLHttpRequest)
  //    Đồng thời gắn:
  //    - AbortController timeout mặc định 30s (chống treo mạng vô hạn)
  //    - Bắt lỗi 401 Unauthorized trên API có Bearer token -> tự động kích hoạt đăng xuất phiên hết hạn
  //    - Theo dõi trạng thái online / offline cho NetworkBanner
  const g: any = typeof globalThis !== 'undefined' ? globalThis : global;
  const origFetch = g?.fetch;
  if (typeof origFetch === 'function') {
    g.fetch = function (input: any, init?: any) {
      try {
        const url =
          typeof input === 'string'
            ? input
            : input && typeof input === 'object' && 'url' in input
            ? String(input.url)
            : String(input || '');

        if (API_HOSTNAME && hostOf(url) === API_HOSTNAME) {
          const headers = mergeHeadersForApi(input, init?.headers);
          const hasAuthHeader = Object.keys(headers).some(
            (k) => k.toLowerCase() === 'authorization' && /^bearer\s+\S+/i.test(headers[k] || ''),
          );

          let controller: AbortController | null = null;
          let timeoutId: ReturnType<typeof setTimeout> | null = null;
          const nextInit: any = { ...(init || {}), headers };

          if (!nextInit.signal && typeof AbortController !== 'undefined') {
            controller = new AbortController();
            nextInit.signal = controller.signal;
            timeoutId = setTimeout(() => {
              controller?.abort();
            }, FETCH_TIMEOUT_MS);
          }

          return origFetch
            .call(this, input, nextInit)
            .then((res: any) => {
              if (timeoutId) clearTimeout(timeoutId);
              setNetworkOffline(false);
              if (
                res &&
                res.status === 401 &&
                hasAuthHeader &&
                !AUTH_EXEMPT_PATH_RE.test(url)
              ) {
                emitSessionExpired('HTTP 401');
              }
              return res;
            })
            .catch((err: any) => {
              if (timeoutId) clearTimeout(timeoutId);
              const msg = String(err?.message || '');
              const isAbort = err?.name === 'AbortError' || /abort/i.test(msg);
              if (!isAbort && /network request failed|failed to fetch|network error/i.test(msg)) {
                setNetworkOffline(true);
              }
              throw err;
            });
        }
      } catch {
        // không chặn request nếu gắn header lỗi
      }
      return origFetch.call(this, input, init);
    };
  }
}

installBrowserHeaders();
