"use client";

import { useEffect, useRef } from "react";
import type { AnalyticsEvent } from "@/lib/analytics-events";

export function sendCatalogActivity(activity: AnalyticsEvent) {
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (privacy.globalPrivacyControl || navigator.doNotTrack === "1") return;
  void fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify(activity),
  }).catch(() => {});
}

export function CatalogActivity({
  activity,
  viewKey,
}: {
  activity: AnalyticsEvent;
  viewKey?: string;
}) {
  const last = useRef("");
  useEffect(() => {
    const key = JSON.stringify([activity, viewKey]);
    if (last.current === key) return;
    last.current = key;
    sendCatalogActivity(activity);
  }, [activity, viewKey]);
  return null;
}
