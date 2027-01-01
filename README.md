# Todwai

Web version ของ Todwai (ชื่อเดิม IOU Tracker) สำหรับติดตามค่าใช้จ่ายและยอดค้าง

## Features

- **Budget**: จัดงบรายเดือนคงที่ คำนวณยอดโอนหลังหักค่าใช้จ่าย พร้อม carryover
- **IOU**: บันทึกค่าใช้จ่ายที่จ่ายแทน รองรับ settlement บางส่วน
- Custom cycle dates (ไม่ต้องตรงปฏิทิน)
- เก็บข้อมูลใน localStorage (ไม่มี backend)
- UI ภาษาไทย, สกุลเงิน ฿

## Tech Stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS v4
- localStorage (ไม่มี backend/database)

## Development

```bash
npm install
npm run dev
```

## Deploy to Cloudflare Pages

Build command ผลิต static files ใน `out/`:

```bash
npm run build
```

### Cloudflare Pages Settings

| Setting                | Value           |
| ---------------------- | --------------- |
| Build command          | `npm run build` |
| Build output directory | `out`           |
| Node.js version        | 20              |

### วิธี deploy

1. Push code ไปที่ GitHub repository
2. ไปที่ [Cloudflare Pages](https://pages.cloudflare.com)
3. Create a new project → Connect to Git
4. เลือก repository แล้วตั้งค่าตามตารางด้านบน
5. Deploy

หรือใช้ Wrangler CLI:

```bash
npm install -g wrangler
wrangler pages deploy out --project-name iou-tracker-web
```

## Data Models

```
Contact: id, name, emoji, type (budget|iou), monthlyBudget?
Cycle:   id, contactId, name, startDate, endDate?, status, carryover
Expense: id, cycleId, name, amount, date, note?
Settlement: id, cycleId, amount, date, note?  (IOU เท่านั้น)
```

## Budget Logic

```
transferAmount = monthlyBudget + carryover - totalExpenses
```

ถ้า `transferAmount < 0` แสดงว่าใช้เกิน → ค่านี้กลายเป็น carryover (ติดลบ) ในรอบถัดไป
