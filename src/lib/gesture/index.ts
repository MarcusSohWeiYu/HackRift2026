// Nod / shake detection, kept swappable (D-017). The glasses hardware is unknown:
// today the gyroscope detector runs on the glasses side and POSTs /api/confirm.
// A camera-motion detector (SPEC §6.3) can implement the same GestureDetector later.
export type { GestureDetector, ImuThresholds } from "./imu";
export { createGestureDetector as createImuGestureDetector, classifyGesture } from "./imu";
