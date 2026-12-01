export type ContactType = "budget" | "iou";
export type CycleStatus = "open" | "closed";

export interface Contact {
  id: string;
  name: string;
  emoji: string;
  type: ContactType;
  monthlyBudget?: number;
  order?: number;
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
