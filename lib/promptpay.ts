// Thai QR Payment payload (EMVCo merchant-presented format) for a personal PromptPay transfer

const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

// CRC-16/CCITT-FALSE
function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// id: digits only, as returned by normalizePromptPay
export function promptPayPayload(id: string, amount: number): string {
  const target =
    id.length === 15 ? field("03", id) // e-Wallet
    : id.length === 13 ? field("02", id) // national ID
    : field("01", `0066${id.slice(1)}`); // phone with the country code
  const body =
    field("00", "01") +
    field("01", "12") + // one-time: the amount is fixed
    field("29", field("00", "A000000677010111") + target) +
    field("58", "TH") +
    field("53", "764") +
    field("54", amount.toFixed(2)) +
    "6304";
  return body + crc16(body);
}

// 081-xxx-5678
export function maskPromptPay(id: string): string {
  return id.length === 10 ? `${id.slice(0, 3)}-xxx-${id.slice(-4)}` : `xxx-${id.slice(-4)}`;
}
