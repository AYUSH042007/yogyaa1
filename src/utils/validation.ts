/**
 * @file validation.ts
 * Pure client/server-shared form validators (Unicode names, student DOB limits).
 */

export const MIN_STUDENT_AGE = 13;
export const MAX_STUDENT_AGE = 40;

/**
 * Supports Latin, Devanagari, Bengali, and other Unicode letters + combining marks,
 * spaces, dots, apostrophes (' / ’), and hyphens, 3 to 100 characters.
 */
export const PERSON_NAME_REGEX = /^\p{L}[\p{L}\p{M}\s.'’-]{2,99}$/u;

export function isValidPersonName(value: string | null | undefined): boolean {
  const trimmed = (value ?? '').trim();
  if (trimmed.length < 3 || trimmed.length > 100) return false;
  return PERSON_NAME_REGEX.test(trimmed);
}

export function parseDobDate(dobString: string): Date | null {
  const trimmed = (dobString ?? '').trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
      return null;
    }
    return d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function calculateAgeFromDob(dobString: string, refDate: Date = new Date()): number {
  const birthDate = parseDobDate(dobString);
  if (!birthDate) return 0;
  let age = refDate.getFullYear() - birthDate.getFullYear();
  const monthDiff = refDate.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function getMaxDobIso(minAge: number = MIN_STUDENT_AGE, refDate: Date = new Date()): string {
  const targetYear = refDate.getFullYear() - minAge;
  const month = refDate.getMonth();
  const day = refDate.getDate();
  const d = new Date(targetYear, month, day);
  // Clamp Feb 29 on leap years when target year is non-leap
  if (d.getMonth() !== month) {
    d.setDate(0);
  }
  const yyyy = String(d.getFullYear()).padStart(4, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
