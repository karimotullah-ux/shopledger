"use client";

import { useEffect, useState } from "react";

export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then(async (registration) => {
          await registration.update();
          const ready = await navigator.serviceWorker.ready;
          ready.active?.postMessage("WARM_CACHE");
        })
        .catch(() => undefined);
    }
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-[#46305a] px-4 py-2 text-center text-sm font-medium text-[#fbf5e9]"
    >
      You are offline — showing last synced data. Sales recording needs network
      for now.
    </div>
  );
}
