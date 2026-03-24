type LocalStorageDump = Record<string, unknown>;

export const getAllLocalStorageData = (): LocalStorageDump => {
  if (typeof window === "undefined" || !window.localStorage) {
    return {};
  }

  const dump: LocalStorageDump = {};

  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;

    const raw = window.localStorage.getItem(key);
    if (raw == null) {
      dump[key] = null;
      continue;
    }

    try {
      dump[key] = JSON.parse(raw);
    } catch {
      dump[key] = raw;
    }
  }

  return dump;
};

export const downloadLocalStorageBackup = (filename = "backup.json"): void => {
  const payload = {
    exportedAt: new Date().toISOString(),
    data: getAllLocalStorageData(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
};
