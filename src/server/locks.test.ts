import { describe, expect, it } from "vitest";
import { ageInYearsAt, effectiveUnlockDate, isUnlocked } from "./locks";

const dob = new Date(Date.UTC(2020, 5, 15)); // June 15 2020

describe("ageInYearsAt", () => {
  it("computes age before birthday", () => {
    expect(ageInYearsAt(dob, new Date(Date.UTC(2030, 4, 1)))).toBe(9);
  });
  it("computes age on birthday", () => {
    expect(ageInYearsAt(dob, new Date(Date.UTC(2030, 5, 15)))).toBe(10);
  });
  it("computes age after birthday", () => {
    expect(ageInYearsAt(dob, new Date(Date.UTC(2030, 6, 1)))).toBe(10);
  });
});

describe("effectiveUnlockDate", () => {
  it("returns null when no constraints", () => {
    expect(effectiveUnlockDate({ unlockAt: null, unlockAtAge: null }, { dob })).toBeNull();
  });
  it("uses explicit date when only date set", () => {
    const d = new Date(Date.UTC(2040, 0, 1));
    expect(effectiveUnlockDate({ unlockAt: d, unlockAtAge: null }, { dob })).toEqual(d);
  });
  it("uses dob+age when only age set", () => {
    expect(
      effectiveUnlockDate({ unlockAt: null, unlockAtAge: 18 }, { dob }),
    ).toEqual(new Date(Date.UTC(2038, 5, 15)));
  });
  it("uses LATER of the two when both set", () => {
    const earlier = new Date(Date.UTC(2030, 0, 1));
    expect(
      effectiveUnlockDate({ unlockAt: earlier, unlockAtAge: 18 }, { dob }),
    ).toEqual(new Date(Date.UTC(2038, 5, 15)));
  });
});

describe("isUnlocked", () => {
  it("locked when no constraints (defensive)", () => {
    expect(isUnlocked({ unlockAt: null, unlockAtAge: null }, { dob })).toBe(false);
  });
  it("locked before effective date", () => {
    expect(
      isUnlocked(
        { unlockAt: null, unlockAtAge: 10 },
        { dob },
        new Date(Date.UTC(2030, 5, 14)),
      ),
    ).toBe(false);
  });
  it("unlocked on effective date", () => {
    expect(
      isUnlocked(
        { unlockAt: null, unlockAtAge: 10 },
        { dob },
        new Date(Date.UTC(2030, 5, 15)),
      ),
    ).toBe(true);
  });
});
