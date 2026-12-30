// Web no-op stand-in for expo-haptics (native module unavailable in the offline bundle).
const noop = async () => {};
export const impactAsync = noop;
export const notificationAsync = noop;
export const selectionAsync = noop;
export const ImpactFeedbackStyle = { Light: 'light', Medium: 'medium', Heavy: 'heavy' };
export const NotificationFeedbackType = { Success: 'success', Warning: 'warning', Error: 'error' };
