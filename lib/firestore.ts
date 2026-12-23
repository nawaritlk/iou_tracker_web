"use client";

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  getDoc,
  getDocsFromServer,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { Contact, Cycle, Expense, Settlement } from "./types";
import { isDueForRollover, planNextCycle, todayISO } from "./utils";

// ─── Path helpers ───────────────────────────────────────────────────────────

const col = (uid: string, name: string) =>
  collection(db, "users", uid, name);

const ref = (uid: string, name: string, id: string) =>
  doc(db, "users", uid, name, id);

// ─── Real-time listeners ─────────────────────────────────────────────────────

export function listenContacts(
  uid: string,
  cb: (contacts: Contact[]) => void
): () => void {
  return onSnapshot(col(uid, "contacts"), (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Contact), id: d.id })));
  });
}

export function listenCyclesByContact(
  uid: string,
  contactId: string,
  cb: (cycles: Cycle[]) => void
): () => void {
  const q = query(col(uid, "cycles"), where("contactId", "==", contactId));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Cycle), id: d.id })));
  });
}

export function listenCycle(
  uid: string,
  cycleId: string,
  cb: (cycle: Cycle | undefined) => void
): () => void {
  return onSnapshot(ref(uid, "cycles", cycleId), (snap) => {
    cb(snap.exists() ? ({ ...(snap.data() as Cycle), id: snap.id }) : undefined);
  });
}

export function listenExpensesByCycle(
  uid: string,
  cycleId: string,
  cb: (expenses: Expense[]) => void
): () => void {
  const q = query(col(uid, "expenses"), where("cycleId", "==", cycleId));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Expense), id: d.id })));
  });
}

export function listenSettlementsByCycle(
  uid: string,
  cycleId: string,
  cb: (settlements: Settlement[]) => void
): () => void {
  const q = query(col(uid, "settlements"), where("cycleId", "==", cycleId));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Settlement), id: d.id })));
  });
}

// ─── One-time reads (for cascade deletes) ───────────────────────────────────

async function getCyclesByContact(uid: string, contactId: string): Promise<Cycle[]> {
  const q = query(col(uid, "cycles"), where("contactId", "==", contactId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as Cycle), id: d.id }));
}

async function getExpensesByCycle(uid: string, cycleId: string): Promise<Expense[]> {
  const q = query(col(uid, "expenses"), where("cycleId", "==", cycleId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as Expense), id: d.id }));
}

async function getSettlementsByCycle(uid: string, cycleId: string): Promise<Settlement[]> {
  const q = query(col(uid, "settlements"), where("cycleId", "==", cycleId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as Settlement), id: d.id }));
}

export async function getContact(uid: string, contactId: string): Promise<Contact | undefined> {
  const snap = await getDoc(ref(uid, "contacts", contactId));
  return snap.exists() ? ({ ...(snap.data() as Contact), id: snap.id }) : undefined;
}

// ─── Writes ──────────────────────────────────────────────────────────────────

function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as Partial<T>;
}

export async function saveContact(uid: string, contact: Contact): Promise<void> {
  await setDoc(ref(uid, "contacts", contact.id), stripUndefined(contact));
}

export async function swapContactOrder(
  uid: string,
  a: Contact, aOrder: number,
  b: Contact, bOrder: number,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(ref(uid, "contacts", a.id), { order: bOrder });
  batch.update(ref(uid, "contacts", b.id), { order: aOrder });
  await batch.commit();
}

export async function deleteContact(uid: string, contactId: string): Promise<void> {
  const cycles = await getCyclesByContact(uid, contactId);
  for (const cycle of cycles) {
    await deleteCycle(uid, cycle.id);
  }
  await deleteDoc(ref(uid, "contacts", contactId));
}

export async function saveCycle(uid: string, cycle: Cycle): Promise<void> {
  await setDoc(ref(uid, "cycles", cycle.id), stripUndefined(cycle));
}

export async function deleteCycle(uid: string, cycleId: string): Promise<void> {
  const expenses = await getExpensesByCycle(uid, cycleId);
  for (const e of expenses) {
    await deleteDoc(ref(uid, "expenses", e.id));
  }
  const settlements = await getSettlementsByCycle(uid, cycleId);
  for (const s of settlements) {
    await deleteDoc(ref(uid, "settlements", s.id));
  }
  await deleteDoc(ref(uid, "cycles", cycleId));
}

export async function saveExpense(uid: string, expense: Expense): Promise<void> {
  await setDoc(ref(uid, "expenses", expense.id), stripUndefined(expense));
}

export async function deleteExpense(uid: string, expenseId: string): Promise<void> {
  await deleteDoc(ref(uid, "expenses", expenseId));
}

export async function saveSettlement(uid: string, settlement: Settlement): Promise<void> {
  await setDoc(ref(uid, "settlements", settlement.id), stripUndefined(settlement));
}

export async function deleteSettlement(uid: string, settlementId: string): Promise<void> {
  await deleteDoc(ref(uid, "settlements", settlementId));
}

// Records the final payment and closes the cycle together
export async function settleAndCloseCycle(
  uid: string,
  cycle: Cycle,
  settlement: Settlement
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(ref(uid, "settlements", settlement.id), stripUndefined(settlement));
  batch.update(ref(uid, "cycles", cycle.id), { status: "closed", endDate: settlement.date });
  await batch.commit();
}

// ─── Budget auto close ───────────────────────────────────────────────────────

// Reads come from the server so the carryover is never computed from a partial cache
async function rolloverContact(uid: string, contact: Contact, today: string): Promise<void> {
  const snap = await getDocsFromServer(
    query(col(uid, "cycles"), where("contactId", "==", contact.id))
  );
  const cycles = snap.docs.map((d) => ({ ...(d.data() as Cycle), id: d.id }));
  const queue = cycles.filter((c) => isDueForRollover(c, today));

  // the queue grows while catching up on several missed periods
  for (let i = 0; i < queue.length; i++) {
    const due = queue[i] as Cycle & { periodEnd: string };
    const expenseSnap = await getDocsFromServer(
      query(col(uid, "expenses"), where("cycleId", "==", due.id))
    );
    const spent = expenseSnap.docs.reduce((s, d) => s + (d.data() as Expense).amount, 0);
    const next = planNextCycle(due, contact.monthlyBudget ?? 0, spent);
    // the user may already have added the following cycle by hand
    const hasLaterCycle = cycles.some((c) => c.startDate > due.periodEnd);

    const created = await runTransaction(db, async (tx) => {
      const current = await tx.get(ref(uid, "cycles", due.id));
      if (!current.exists() || !isDueForRollover(current.data() as Cycle, today)) return false;
      const existingNext = await tx.get(ref(uid, "cycles", next.id));
      tx.update(ref(uid, "cycles", due.id), {
        status: "closed",
        endDate: due.periodEnd,
        rolledOver: true,
        transferPending: true,
      });
      if (hasLaterCycle || existingNext.exists()) return false;
      tx.set(ref(uid, "cycles", next.id), stripUndefined(next));
      return true;
    });

    if (created) {
      cycles.push(next);
      if (isDueForRollover(next, today)) queue.push(next);
    }
  }
}

let rolloverRunning: Promise<void> | null = null;

export function rolloverBudgetCycles(uid: string): Promise<void> {
  rolloverRunning ??= (async () => {
    const today = todayISO();
    const snap = await getDocsFromServer(col(uid, "contacts"));
    for (const d of snap.docs) {
      const contact = { ...(d.data() as Contact), id: d.id };
      if (contact.type === "budget") await rolloverContact(uid, contact, today);
    }
  })().finally(() => {
    rolloverRunning = null;
  });
  return rolloverRunning;
}

// ─── Settings ────────────────────────────────────────────────────────────────

export function listenPromptPay(uid: string, cb: (promptPay: string) => void): () => void {
  return onSnapshot(
    ref(uid, "settings", "profile"),
    (snap) => cb((snap.data()?.promptPay as string | undefined) ?? ""),
    (err) => console.error("listenPromptPay failed:", err)
  );
}

export async function savePromptPay(uid: string, promptPay: string): Promise<void> {
  await setDoc(ref(uid, "settings", "profile"), { promptPay }, { merge: true });
}

export async function getAllExpenses(uid: string): Promise<Expense[]> {
  const snap = await getDocs(col(uid, "expenses"));
  return snap.docs.map((d) => ({ ...(d.data() as Expense), id: d.id }));
}
