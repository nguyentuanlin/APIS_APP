/**
 * Bus sự kiện bảo mật phiên & kết nối mạng toàn cục:
 * - onSessionExpired: kích hoạt khi bất kỳ API nào (fetch hoặc axios) trả 401 Unauthorized
 *   khi người dùng đang đăng nhập → tự động đăng xuất sạch sẽ & đưa về màn Đăng nhập.
 * - onNetworkStatus: cập nhật trạng thái online/offline khi request thất bại do mất mạng
 *   hoặc thành công trở lại.
 */

type SessionExpiredListener = (reason?: string) => void;
type NetworkListener = (isOffline: boolean) => void;

const sessionListeners = new Set<SessionExpiredListener>();
const networkListeners = new Set<NetworkListener>();

let lastSessionEmitAt = 0;
const SESSION_EMIT_COOLDOWN_MS = 4000;

let _isOffline = false;

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function emitSessionExpired(reason?: string): void {
  const now = Date.now();
  // Chống bắn lặp nhiều Alert khi nhiều API cùng trả 401 song song
  if (now - lastSessionEmitAt < SESSION_EMIT_COOLDOWN_MS) return;
  lastSessionEmitAt = now;
  sessionListeners.forEach((fn) => {
    try {
      fn(reason);
    } catch {}
  });
}

export function resetSessionExpiredCooldown(): void {
  lastSessionEmitAt = 0;
}

export function onNetworkStatus(listener: NetworkListener): () => void {
  networkListeners.add(listener);
  listener(_isOffline);
  return () => {
    networkListeners.delete(listener);
  };
}

export function setNetworkOffline(offline: boolean): void {
  if (_isOffline === offline) return;
  _isOffline = offline;
  networkListeners.forEach((fn) => {
    try {
      fn(offline);
    } catch {}
  });
}

export function isNetworkOffline(): boolean {
  return _isOffline;
}
