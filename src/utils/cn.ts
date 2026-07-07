/**
 * Join class names, dropping falsy values.
 * Small dependency-free helper used by every UI component.
 */
export type ClassValue = string | number | false | null | undefined;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
