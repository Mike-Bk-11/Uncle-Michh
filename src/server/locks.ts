/**
 * Single source of truth for "is this letter readable right now?".
 * A letter is unlocked when ALL specified conditions are satisfied:
 *   - if unlockAt is set: now >= unlockAt
 *   - if unlockAtAge is set: child's age at `now` >= unlockAtAge
 * If neither is set, the letter is treated as locked forever (defensive default).
 */
export interface LetterLockInput {
  unlockAt: Date | null;
  unlockAtAge: number | null;
}

export interface CapsuleAgeInput {
  dob: Date;
}

export function ageInYearsAt(dob: Date, at: Date): number {
  let age = at.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    at.getUTCMonth() < dob.getUTCMonth() ||
    (at.getUTCMonth() === dob.getUTCMonth() && at.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function effectiveUnlockDate(
  letter: LetterLockInput,
  capsule: CapsuleAgeInput,
): Date | null {
  const dates: Date[] = [];
  if (letter.unlockAt) dates.push(letter.unlockAt);
  if (letter.unlockAtAge != null) {
    const target = new Date(
      Date.UTC(
        capsule.dob.getUTCFullYear() + letter.unlockAtAge,
        capsule.dob.getUTCMonth(),
        capsule.dob.getUTCDate(),
      ),
    );
    dates.push(target);
  }
  if (dates.length === 0) return null;
  // Effective unlock is the LATEST of the constraints (all must be satisfied).
  return new Date(Math.max(...dates.map((d) => d.getTime())));
}

export function isUnlocked(
  letter: LetterLockInput,
  capsule: CapsuleAgeInput,
  now: Date = new Date(),
): boolean {
  const effective = effectiveUnlockDate(letter, capsule);
  if (!effective) return false;
  return now.getTime() >= effective.getTime();
}
