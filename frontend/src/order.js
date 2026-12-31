// The saved order, shared by App, Shop and Login.
export const savedOrder = () => { try { return JSON.parse(sessionStorage.getItem('av-order')) ?? {}; } catch { return {}; } };
export const hasItems = () => Object.values(savedOrder().basket ?? {}).some(q => q > 0);
// True from the pickup step onwards, for a signed-in visitor with something in the cart.
export const isOrdering = () => {
  try { return !!localStorage.getItem('av-token') && savedOrder().step > 1 && hasItems(); } catch { return false; }
};