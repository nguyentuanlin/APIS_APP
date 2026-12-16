/**
 * Tắt log debug ở bản build production (!__DEV__) để tránh lộ thông tin nội bộ
 * ra log thiết bị (iOS Console / Android logcat) và tối ưu hiệu năng.
 */
if (typeof __DEV__ !== 'undefined' && !__DEV__) {
  const noop = () => {};
  console.log = noop;
  console.debug = noop;
  console.info = noop;
}

export {};
