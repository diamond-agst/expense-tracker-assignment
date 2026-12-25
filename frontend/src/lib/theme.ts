import type { ThemeConfig } from "antd";

// Единая тема Ant Design: используется в приложении (providers.tsx) и в тестах.
export const theme: ThemeConfig = {
  token: {
    colorPrimary: "#4f46e5",
    borderRadius: 8,
    colorBgLayout: "#f5f6fa",
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
};
