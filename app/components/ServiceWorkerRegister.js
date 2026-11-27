"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// ---------------------------------------------------------------------------
// Registers the service worker (needed for push notifications) and, only when
// the app is opened as a KIOSK, shows a "sleep screen": after IDLE_SECONDS with
// no touch or scrolling, a full-screen video plays. Tap anywhere to wake it.
//
// Turn kiosk mode ON for a device:  open the app once at  /?kiosk=1
// Turn it OFF again:                 open the app once at  /?kiosk=0
// Regular members never see the sleep screen.
// ---------------------------------------------------------------------------
const IDLE_SECONDS = 10;
const VIDEO_SRC = "/gai-overview.mp4";
const KIOSK_KEY = "gai_kiosk";

export default function ServiceWorkerRegister() {
  const pathname = usePathname();
  const videoRef = useRef(null);
  const [kiosk, setKiosk] = useState(false);
  const [idleMs, setIdleMs] = useState(IDLE_SECONDS * 1000);
  const [asleep, setAsleep] = useState(false);

  // Register the service worker (push notifications)
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("Service worker registration failed:", err);
      });
    }
  }, []);

  // Work out whether this device is a kiosk
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const flag = params.get("kiosk");
      if (flag === "1" || flag === "true") localStorage.setItem(KIOSK_KEY, "1");
      if (flag === "0" || flag === "false") localStorage.removeItem(KIOSK_KEY);
      setKiosk(localStorage.getItem(KIOSK_KEY) === "1");
      const idle = Number(params.get("idle"));
      if (idle >= 3 && idle <= 600) setIdleMs(idle * 1000);
    } catch {
      // Storage blocked: stay in normal (non-kiosk) mode.
    }
  }, []);

  const active = kiosk && !pathname.startsWith("/admin");

  // Start the sleep countdown; any touch, click, key or scroll restarts it
  useEffect(() => {
    if (!active || asleep) return;
    let timer;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.visibilityState === "visible") setAsleep(true);
        else restart();
      }, idleMs);
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"];
    events.forEach((e) => window.addEventListener(e, restart, { passive: true, capture: true }));
    restart();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, restart, { capture: true }));
    };
  }, [active, asleep, idleMs]);

  // Play the video while asleep (with sound if the browser allows it)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (asleep) {
      v.currentTime = 0;
      v.muted = false;
      const p = v.play();
      if (p && p.catch) {
        p.catch(() => {
          v.muted = true;
          v.play().catch(() => {});
        });
      }
    } else {
      v.pause();
    }
  }, [asleep]);

  function wake(e) {
    e.preventDefault();
    e.stopPropagation();
    setAsleep(false);
  }

  if (!active) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Tap to wake"
      onClick={wake}
      onKeyDown={wake}
      style={{
        display: asleep ? "flex" : "none",
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: "#040a1c",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      <style>{`@keyframes gaiPulse{0%,100%{opacity:.55;transform:translateX(-50%) scale(1)}50%{opacity:1;transform:translateX(-50%) scale(1.05)}}`}</style>
      <video
        ref={videoRef}
        src={VIDEO_SRC}
        loop
        playsInline
        preload="auto"
        style={{ width: "100%", height: "100%", objectFit: "contain" }}
      />
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: "5%",
          background: "#ffbf00",
          color: "#1a1a1a",
          border: "3px solid #1a1a1a",
          borderRadius: 999,
          padding: "14px 34px",
          fontWeight: 800,
          fontSize: "1.25rem",
          fontFamily: "Inter, system-ui, sans-serif",
          boxShadow: "0 8px 30px rgba(0,0,0,.5)",
          animation: "gaiPulse 2s ease-in-out infinite",
          pointerEvents: "none",
        }}
      >
        Tap to wake
      </div>
    </div>
  );
}
