import type { Metadata, Viewport } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
});

export const metadata: Metadata = {
  title: "IOU Tracker",
  description: "ติดตามค่าใช้จ่ายและยอดค้าง",
};

export const viewport: Viewport = {
  themeColor: "#0E1117",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className={`h-full ${anuphan.variable}`}>
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
