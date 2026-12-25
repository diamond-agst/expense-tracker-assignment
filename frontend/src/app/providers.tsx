"use client";

import { ConfigProvider } from "antd";
import type { ReactNode } from "react";
import { theme } from "@/lib/theme";

// ConfigProvider живёт в клиентском компоненте: layout.tsx остаётся серверным.
export function Providers({ children }: { children: ReactNode }) {
  return <ConfigProvider theme={theme}>{children}</ConfigProvider>;
}
