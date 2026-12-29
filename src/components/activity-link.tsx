"use client";

import NextLink, { useLinkStatus } from "next/link";
import { useEffect, type ComponentProps } from "react";
import { beginActivity } from "@/lib/site-activity";

function LinkActivity() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (pending) return beginActivity();
  }, [pending]);
  return null;
}

export default function ActivityLink({
  children,
  ...props
}: ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <LinkActivity />
    </NextLink>
  );
}
