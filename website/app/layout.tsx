import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "沪宅图鉴 · 上海 800–1500 万",
  description:
    "按 800–1500 万总价、2010 年及以后建成，查看上海 380 个可买小区档案。相对比较，不是投资建议。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hans">
      <body className="antialiased">{children}</body>
    </html>
  );
}
