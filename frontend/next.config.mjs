// Браузер ходит на /api/* того же origin, а Next.js проксирует запросы в backend.
// Адрес backend задаётся на этапе сборки (BACKEND_URL), в Docker это http://backend:8000.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
