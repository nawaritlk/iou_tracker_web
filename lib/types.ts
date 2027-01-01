export type ContactType = "budget" | "iou";
export type CycleStatus = "open" | "closed";

export interface Contact {
  id: string;
  name: string;
  icon?: string;
  emoji?: string; // replaced by icon; still read for older contacts
  type: ContactType;
  monthlyBudget?: number;
  order?: number;
  autoCreate?: boolean; // budget: open the next cycle when one closes; unset means on
}

export interface Cycle {
  id: string;
  contactId: string;
  name: string;
  startDate: string;
  endDate?: string;
  status: CycleStatus;
  carryover: number;
  periodEnd?: string; // budget: planned last day (inclusive); endDate is the day it was closed
  transferPending?: boolean; // budget: closed, leftover not yet transferred
  rolledOver?: boolean; // set by auto close so a reopened cycle is not closed again
}

export interface Expense {
  id: string;
  cycleId: string;
  name: string;
  amount: number;
  date: string;
  note?: string;
  createdAt?: number;
  installment?: { no: number; total: number }; // budget: paid over several cycles, this is no. of total
}

export interface Settlement {
  id: string;
  cycleId: string;
  amount: number;
  date: string;
  note?: string;
}

export interface BudgetSummary {
  monthlyBudget: number;
  carryover: number;
  totalExpenses: number;
  transferAmount: number;
}

export interface IOUSummary {
  totalExpenses: number;
  totalSettled: number;
  remaining: number;
}
