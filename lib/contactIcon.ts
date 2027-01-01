import type { Contact } from "./types";

export const CONTACT_ICONS = [
  { name: "user", label: "คน" },
  { name: "heart", label: "คนรัก" },
  { name: "child", label: "ลูก" },
  { name: "family", label: "ครอบครัว" },
  { name: "friend", label: "เพื่อน" },
  { name: "home", label: "บ้าน" },
  { name: "office", label: "ออฟฟิศ" },
  { name: "work", label: "งาน" },
  { name: "study", label: "เรียน" },
  { name: "car", label: "รถ" },
  { name: "trip", label: "ทริป" },
  { name: "star", label: "พิเศษ" },
] as const;

export type ContactIconName = (typeof CONTACT_ICONS)[number]["name"];

// contacts saved before icons only have an emoji; any face falls back to "user"
const FROM_EMOJI: Record<string, ContactIconName> = {
  "👩‍❤️‍👨": "heart",
  "🏠": "home",
  "🏢": "office",
  "💼": "work",
  "🎓": "study",
  "🌟": "star",
  "💫": "star",
  "🤝": "friend",
};

export function contactIcon(contact: Pick<Contact, "icon" | "emoji">): ContactIconName {
  const known = CONTACT_ICONS.find((i) => i.name === contact.icon);
  return known?.name ?? FROM_EMOJI[contact.emoji ?? ""] ?? "user";
}
