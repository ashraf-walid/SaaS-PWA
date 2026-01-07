// src/app/components/ClientWrapper.js
"use client";

import { useEffect, useState } from "react";
import UpdateNotification from "./UpdateNotification";

export default function ClientWrapper({ children }) {
    const [updateAvailable, setUpdateAvailable] = useState(false);
    const [updateInfo, setUpdateInfo] = useState(null);

    useEffect(() => {
      // Don't register service worker in development
      if (process.env.NODE_ENV === "development") {
        return;
      }

      if ("serviceWorker" in navigator) {
        // Register the Service Worker
        navigator.serviceWorker
          .register("/sw.js?v=1.1.1")
          .then((registration) => {
            console.log("✅ Service Worker Registered");
            // Check for updates
            registration.update();
          })
          .catch((error) => {
            console.warn("❌ Service Worker registration failed:", error);
          });

          // Reload the page when the new Service Worker takes control
          let refreshing = false;
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (!refreshing) {
              refreshing = true;
              window.location.reload();
            }
          });

        // Listen for update notifications from service worker
        const handleMessage = (event) => {
          if (event.data?.type === "SW_UPDATE_AVAILABLE") {
            setUpdateAvailable(true);
            setUpdateInfo(event.data);
          }
        };

        navigator.serviceWorker.addEventListener("message", handleMessage);
        return () => navigator.serviceWorker.removeEventListener("message", handleMessage);
      }
    }, []);

  return (
    <>
      {updateAvailable && updateInfo && (
        <UpdateNotification
          updateInfo={updateInfo}
          onDismiss={() => setUpdateAvailable(false)}
        />
      )}
      {children}
    </>
  );
}