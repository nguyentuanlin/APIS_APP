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

export function installBrowserHeaders(): void {
  if (installed) return;
  const XHR: any = (global as any).XMLHttpRequest;
  if (!XHR || !XHR.prototype) return;
  installed = true;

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

installBrowserHeaders();
