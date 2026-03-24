const STORAGE_PREFIX = "crm.local.";

export const saveData = <T>(key: string, data: T): void => {
  localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(data));
};

export const getData = <T>(key: string, fallback: T): T => {
  const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};
