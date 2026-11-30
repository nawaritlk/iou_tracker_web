import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IOU Tracker",
  description: "ติดตามค่าใช้จ่ายและยอดค้าง",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className="h-full">
      <body className="min-h-full" style={{ backgroundColor: "#F1EFE8" }}>
        {children}
      </body>
    </html>
  );
}
