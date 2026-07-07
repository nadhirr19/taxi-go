/**
 * Format a price in Tunisian dinar (millime precision, 3 decimals).
 * e.g. 2.5 -> "2.500 DT". Kept locale-agnostic (Latin digits + "DT") so the
 * amount reads the same regardless of UI language.
 */
export function formatDinar(amount: number): string {
  return `${amount.toFixed(3)} DT`;
}
