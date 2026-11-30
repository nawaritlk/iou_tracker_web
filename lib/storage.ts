"use client";

import { Contact, Cycle, Expense, Settlement } from "./types";

const KEYS = {
  contacts: "iou_contacts",
  cycles: "iou_cycles",
  expenses: "iou_expenses",
  settlements: "iou_settlements",
};

function load<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function save<T>(key: string, data: T[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(data));
}

// Contacts
export function getContacts(): Contact[] {
  return load<Contact>(KEYS.contacts);
}

export function saveContact(contact: Contact): void {
  const list = getContacts();
  const idx = list.findIndex((c) => c.id === contact.id);
  if (idx >= 0) list[idx] = contact;
  else list.push(contact);
  save(KEYS.contacts, list);
}

export function deleteContact(id: string): void {
  save(
    KEYS.contacts,
    getContacts().filter((c) => c.id !== id),
  );
  getCyclesByContact(id).forEach((cy) => deleteCycle(cy.id));
}

// Cycles
export function getCycles(): Cycle[] {
  return load<Cycle>(KEYS.cycles);
}

export function getCyclesByContact(contactId: string): Cycle[] {
  return getCycles().filter((c) => c.contactId === contactId);
}

export function getCycle(id: string): Cycle | undefined {
  return getCycles().find((c) => c.id === id);
}

export function saveCycle(cycle: Cycle): void {
  const list = getCycles();
  const idx = list.findIndex((c) => c.id === cycle.id);
  if (idx >= 0) list[idx] = cycle;
  else list.push(cycle);
  save(KEYS.cycles, list);
}

export function deleteCycle(id: string): void {
  save(
    KEYS.cycles,
    getCycles().filter((c) => c.id !== id),
  );
  getExpensesByCycle(id).forEach((e) => deleteExpense(e.id));
  getSettlementsByCycle(id).forEach((s) => deleteSettlement(s.id));
}

// Expenses
export function getExpenses(): Expense[] {
  return load<Expense>(KEYS.expenses);
}

export function getExpensesByCycle(cycleId: string): Expense[] {
  return getExpenses().filter((e) => e.cycleId === cycleId);
}

export function saveExpense(expense: Expense): void {
  const list = getExpenses();
  const idx = list.findIndex((e) => e.id === expense.id);
  if (idx >= 0) list[idx] = expense;
  else list.push(expense);
  save(KEYS.expenses, list);
}

export function deleteExpense(id: string): void {
  save(
    KEYS.expenses,
    getExpenses().filter((e) => e.id !== id),
  );
}

// Settlements
export function getSettlements(): Settlement[] {
  return load<Settlement>(KEYS.settlements);
}

export function getSettlementsByCycle(cycleId: string): Settlement[] {
  return getSettlements().filter((s) => s.cycleId === cycleId);
}

export function saveSettlement(settlement: Settlement): void {
  const list = getSettlements();
  const idx = list.findIndex((s) => s.id === settlement.id);
  if (idx >= 0) list[idx] = settlement;
  else list.push(settlement);
  save(KEYS.settlements, list);
}

export function deleteSettlement(id: string): void {
  save(
    KEYS.settlements,
    getSettlements().filter((s) => s.id !== id),
  );
}
