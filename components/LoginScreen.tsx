"use client";

import { useAuth } from "@/context/AuthContext";
import Button from "./ui/Button";

export default function LoginScreen() {
  const { signInWithGoogle } = useAuth();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-8"
      style={{ backgroundColor: "#F1EFE8" }}
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center gap-6">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
          style={{ backgroundColor: "#2C2C2A" }}
        >
          💸
        </div>

        <div>
          <h1 className="text-xl font-bold mb-1" style={{ color: "#2C2C2A" }}>
            IOU Tracker
          </h1>
          <p className="text-sm" style={{ color: "#888780" }}>
            ติดตามค่าใช้จ่ายและยอดค้าง
          </p>
        </div>

        <div
          className="w-full rounded-2xl p-4 text-sm"
          style={{ backgroundColor: "#E8E6DF", color: "#888780" }}
        >
          ข้อมูลเก็บบน Cloud — เข้าถึงได้ทุก device
        </div>

        <Button variant="primary" fullWidth onClick={signInWithGoogle}>
          <GoogleIcon />
          <span className="ml-2">เข้าสู่ระบบด้วย Google</span>
        </Button>
        <p className="text-xs text-gray-500">
          version {process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path
        fill="#FFC107"
        d="M43.6 20H24v8h11.3C33.7 33.1 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 20-9 20-20 0-1.3-.1-2.7-.4-4z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.5 16 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-1.9 13.5-5.1l-6.2-5.2C29.4 35.5 26.8 36 24 36c-5.2 0-9.6-2.9-11.3-7H6.1C9.5 39.7 16.2 44 24 44z"
      />
      <path
        fill="#1565C0"
        d="M43.6 20H24v8h11.3c-.8 2.3-2.4 4.2-4.4 5.5l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.7-.4-4z"
      />
    </svg>
  );
}
