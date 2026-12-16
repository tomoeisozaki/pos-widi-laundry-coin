const ACTIVE_STAFF_KEY = 'widi.activeStaff';

export function readActiveStaff() {
  try {
    return JSON.parse(sessionStorage.getItem(ACTIVE_STAFF_KEY) || 'null');
  } catch {
    return null;
  }
}

export function saveActiveStaff(staff) {
  sessionStorage.setItem(ACTIVE_STAFF_KEY, JSON.stringify(staff));
}

export function clearActiveStaff() {
  sessionStorage.removeItem(ACTIVE_STAFF_KEY);
  // Legacy key written by the old "Ganti shift" flow.
  localStorage.removeItem(ACTIVE_STAFF_KEY);
}
