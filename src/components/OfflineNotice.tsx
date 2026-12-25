import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

const listen = (changed: () => void) => {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
};

// Says above the page what works without a connection (src/data/offlineStore.ts).
export const OfflineNotice = () => {
  const online = useSyncExternalStore(listen, () => navigator.onLine);
  return (
    <div role="status" className="print:hidden">
      {!online && (
        <p className="flex items-start gap-3 bg-card px-4 py-3 text-sm sm:px-8">
          <WifiOff aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          You are offline. You see what was loaded last, and the study timer works. Other changes need a connection.
        </p>
      )}
    </div>
  );
};
