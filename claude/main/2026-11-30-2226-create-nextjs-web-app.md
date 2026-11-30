# Task

## Branch

main

## Date

Mon Nov 30 2026

---

# User Request

สร้าง Next.js web project สำหรับ IOU Tracker ที่ deploy บน Cloudflare Pages

---

# Current Problem

ต้องการ web version ของ Flutter iOS app ที่ /Users/nawarit/iou_tracker

---

# Investigation

- อ่าน Flutter data models: Contact, Cycle, Expense, Settlement
- ศึกษา screens: Home, ContactDetail, CycleDetail, AddForms
- ตรวจสอบ Next.js 16 static export docs และ Cloudflare Pages requirements

---

# Root Cause

ไม่มี web version — ต้องสร้างใหม่จาก scratch

---

# Plan

1. create-next-app v16 + TypeScript + Tailwind
2. lib/types.ts, lib/storage.ts, lib/utils.ts
3. components: ContactForm, CycleForm, ExpenseForm, SettlementForm, UI primitives
4. Pages: / (home), /contact (detail), /cycle (detail)
5. next.config.ts: output: 'export' สำหรับ Cloudflare Pages
6. Build + test

---

# Files To Modify

- next.config.ts — output: 'export', images: { unoptimized: true }
- app/globals.css — neutral gray color scheme
- app/layout.tsx — Thai lang, background color
- app/page.tsx — Home screen
- app/contact/page.tsx — Contact Detail screen
- app/cycle/page.tsx — Cycle Detail screen
- lib/types.ts — TypeScript interfaces
- lib/storage.ts — localStorage CRUD
- lib/utils.ts — formatBaht, formatDate, generateId
- components/ui/Modal.tsx
- components/ui/Button.tsx
- components/ui/Input.tsx (+ TextArea, Select)
- components/ContactForm.tsx
- components/CycleForm.tsx
- components/ExpenseForm.tsx
- components/SettlementForm.tsx
- README.md

---

# Risks

- localStorage ไม่ sync ระหว่าง tabs (acceptable สำหรับ personal use)
- Static export ต้องใช้ query params แทน dynamic route segments

---

# Git Context

## Git Status

```bash
(new project)
```

---

# Progress

- ✅ Next.js 16 project created
- ✅ All data models + storage layer
- ✅ All UI components and forms
- ✅ All 3 screens (Home, Contact Detail, Cycle Detail)
- ✅ Cloudflare Pages static export configured
- ✅ Build passes, no errors
- ✅ App tested in browser — all flows work correctly

---

# Final Result

Project สร้างเสร็จที่ /Users/nawarit/iou-tracker-web

- `npm run build` → generates `out/` (static export)
- Deploy: set Cloudflare Pages build output to `out`
- Budget math ทำงานถูกต้อง: monthlyBudget + carryover - totalExpenses
- IOU tracking ทำงานถูกต้อง พร้อม settlement

---

# TODO

- เพิ่ม close cycle flow ใน budget (ตั้ง carryover สำหรับรอบถัดไป)
- Dark mode (ถ้าต้องการ)
- PWA (ถ้าต้องการ)
