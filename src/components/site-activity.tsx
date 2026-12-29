"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  activityDuringServerRender,
  activityPending,
  beginActivity,
  isSiteRequest,
  subscribeActivity,
  withActivity,
} from "@/lib/site-activity";

function observeSiteFetches() {
  const original = window.fetch;
  const trackedFetch: typeof window.fetch = (input, init) => {
    const run = () => original.call(window, input, init);
    // Preserve fetch's behavior for malformed input; it will report its own error.
    let tracked = false;
    try {
      tracked = isSiteRequest(
        input,
        init,
        window.location.origin,
        document.baseURI,
      );
    } catch {
      return run();
    }
    return tracked ? withActivity(run) : run();
  };

  window.fetch = trackedFetch;
  return () => {
    if (window.fetch === trackedFetch) window.fetch = original;
  };
}

function observeDocumentNavigation() {
  const navigation = window.navigation;
  if (!navigation) return;
  let complete: (() => void) | undefined;
  const clear = () => complete?.();

  function start(event: NavigateEvent) {
    clear();
    if (
      event.hashChange ||
      event.downloadRequest != null ||
      (event.destination.sameDocument && event.navigationType !== "traverse") ||
      new URL(event.destination.url).origin !== window.location.origin ||
      event.signal.aborted
    )
      return;
    const finish = beginActivity();
    const end = () => {
      event.signal.removeEventListener("abort", end);
      finish();
      if (complete === end) complete = undefined;
    };
    complete = end;
    event.signal.addEventListener("abort", end, { once: true });
  }

  navigation.addEventListener("navigate", start);
  navigation.addEventListener("navigatesuccess", clear);
  navigation.addEventListener("navigateerror", clear);
  window.addEventListener("pagehide", clear);
  return () => {
    clear();
    navigation.removeEventListener("navigate", start);
    navigation.removeEventListener("navigatesuccess", clear);
    navigation.removeEventListener("navigateerror", clear);
    window.removeEventListener("pagehide", clear);
  };
}

export function SiteActivity() {
  const pending = useSyncExternalStore(
    subscribeActivity,
    activityPending,
    activityDuringServerRender,
  );
  const bar = useRef<HTMLDivElement>(null);

  useEffect(observeSiteFetches, []);
  useEffect(observeDocumentNavigation, []);

  useEffect(() => {
    const element = bar.current;
    if (!element?.showPopover) return;
    if (pending && !element.matches(":popover-open")) element.showPopover();
    if (!pending && element.matches(":popover-open")) element.hidePopover();
  }, [pending]);

  return (
    <>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {pending ? "Loading" : ""}
      </span>
      <div
        className="vesper-activity-bar"
        ref={bar}
        popover="manual"
        data-active={pending ? "true" : undefined}
        data-vesper-loader="global"
        aria-hidden="true"
      >
        <span />
      </div>
    </>
  );
}
