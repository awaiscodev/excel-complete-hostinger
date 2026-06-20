import { useEffect, useRef } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const POLL_INTERVAL_MS = 4000;
const VERSION_KEY = "sheetVaultRealtimeVersion";

// Polls the backend realtime version. When ANY user changes a sheet row status,
// the server version bumps and every open page reloads automatically
// (no manual refresh needed).
export default function useGlobalReload() {
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return undefined;
    startedRef.current = true;

    let timer = null;
    let stopped = false;

    const getToken = () =>
      localStorage.getItem("token") || localStorage.getItem("authToken") || "";

    const poll = async () => {
      try {
        const token = getToken();
        const res = await fetch(`${API_BASE_URL}/api/sheets/realtime/version`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (res.ok) {
          const data = await res.json();
          const version = Number(data?.version ?? 0);
          const storedRaw = sessionStorage.getItem(VERSION_KEY);

          if (storedRaw === null) {
            // First load in this tab: remember the baseline, do not reload.
            sessionStorage.setItem(VERSION_KEY, String(version));
          } else if (version > Number(storedRaw)) {
            // Someone changed a status somewhere: refresh this page.
            sessionStorage.setItem(VERSION_KEY, String(version));
            window.location.reload();
            return;
          }
        }
      } catch {
        // ignore network blips, keep polling
      }

      if (!stopped) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    poll();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);
}
