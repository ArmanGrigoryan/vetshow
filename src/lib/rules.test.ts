import { describe, expect, it } from "vitest";
import { parseDay } from "./common";
import { addMonths, ageInWeeks, checkMove, hasVaccinePlan, openStatus, requestableDay, symptomsFor, triage, vaccinationPlan } from "./rules";

const d = (s: string) => parseDay(s)!;
const at = (s: string) => new Date(s);
const ymd = (x: Date) => x.toISOString().slice(0, 10);
const plan = (species: string, birth: string, today: string, last: string | null = null) => vaccinationPlan(species, d(birth), d(today), last ? d(last) : null)?.map((i) => `${i.code} ${ymd(i.due)} ${i.state}`);

describe("open now", () => {
  it("is open in consultation blocks and says when it opens next", () => {
    expect(openStatus(at("2040-03-21T09:00:00Z"))).toMatchObject({ open: true, closesAtMinute: 720 }); // Wednesday 10:00
    const lunch = openStatus(at("2040-03-21T11:30:00Z")); // 12:30
    expect(lunch.open).toBe(false);
    expect(lunch.next).toMatchObject({ minute: 780 });
  });
  it("closes at 19:00 on weekdays, 16:00 on Saturdays and skips Sundays and holidays", () => {
    expect(openStatus(at("2040-03-21T17:59:00Z")).open).toBe(true); // 18:59
    const eve = openStatus(at("2040-03-21T18:00:00Z")); // 19:00
    expect(eve.open).toBe(false);
    expect(ymd(eve.next!.day)).toBe("2040-03-22");
    expect(openStatus(at("2040-03-24T14:59:00Z")).open).toBe(true); // Saturday 15:59
    const sat = openStatus(at("2040-03-24T15:00:00Z")); // 16:00
    expect(sat.open).toBe(false);
    expect(ymd(sat.next!.day)).toBe("2040-03-26"); // Monday: Sunday skipped
    const easterMonday = openStatus(at("2040-04-02T08:00:00Z"));
    expect(easterMonday.open).toBe(false);
    expect(ymd(easterMonday.next!.day)).toBe("2040-04-03");
  });
});

describe("vaccination plan", () => {
  it("knows which species have a routine plan", () => {
    expect(hasVaccinePlan("DOG")).toBe(true);
    expect(hasVaccinePlan("RABBIT")).toBe(true);
    expect(hasVaccinePlan("BIRD")).toBe(false);
    expect(hasVaccinePlan("toString")).toBe(false);
    expect(vaccinationPlan("BIRD", d("2040-01-01"), d("2040-02-01"), null)).toBeNull();
    expect(vaccinationPlan("DOG", d("2040-03-01"), d("2040-02-01"), null)).toBeNull(); // born in the future
  });
  it("plans a puppy's series and booster from the birth date", () => {
    expect(plan("DOG", "2040-01-01", "2040-02-01")).toEqual([
      "PUPPY_1 2040-02-26 UPCOMING", "PUPPY_2 2040-03-25 UPCOMING", "PUPPY_3 2040-04-22 UPCOMING", "BOOSTER_1Y 2040-12-30 UPCOMING",
    ]);
  });
  it("marks shots that are past their date as overdue", () => {
    expect(plan("DOG", "2040-01-01", "2040-03-30")).toEqual([
      "PUPPY_1 2040-02-26 OVERDUE", "PUPPY_2 2040-03-25 OVERDUE", "PUPPY_3 2040-04-22 UPCOMING", "BOOSTER_1Y 2040-12-30 UPCOMING",
    ]);
    expect(plan("DOG", "2040-01-01", "2040-02-26")![0]).toBe("PUPPY_1 2040-02-26 UPCOMING"); // due today is not overdue
  });
  it("counts shots up to a week before the last shot as done and keeps the rest", () => {
    expect(plan("DOG", "2040-01-01", "2040-03-01", "2040-02-28")).toEqual([
      "PUPPY_1 2040-02-26 DONE", "PUPPY_2 2040-03-25 UPCOMING", "PUPPY_3 2040-04-22 UPCOMING", "BOOSTER_1Y 2040-12-30 UPCOMING",
    ]);
    expect(plan("CAT", "2040-01-01", "2040-03-30", "2040-03-05")).toEqual(["KITTEN_1 2040-03-04 DONE", "KITTEN_2 2040-03-25 OVERDUE", "BOOSTER_1Y 2040-12-30 UPCOMING"]);
  });
  it("gives a grown pet a yearly reminder 12 months after the last shot", () => {
    expect(plan("CAT", "2038-01-01", "2040-03-01", "2039-06-15")).toEqual(["KITTEN_1 2038-03-05 DONE", "KITTEN_2 2038-03-26 DONE", "BOOSTER_1Y 2038-12-31 DONE", "ANNUAL 2040-06-15 UPCOMING"]);
    expect(plan("RABBIT", "2038-01-01", "2040-03-01", "2038-12-31")).toEqual(["FIRST 2038-02-26 DONE", "BOOSTER_1Y 2038-12-31 DONE", "ANNUAL 2039-12-31 OVERDUE"]);
  });
  it("adds months without spilling into the next month", () => {
    expect(ymd(addMonths(d("2039-01-31"), 1))).toBe("2039-02-28");
    expect(ymd(addMonths(d("2040-02-29"), 12))).toBe("2041-02-28");
    expect(ymd(addMonths(d("2040-11-15"), 3))).toBe("2041-02-15");
  });
});

describe("symptom check", () => {
  it("sends emergency symptoms straight to an emergency", () => {
    for (const s of ["BREATHING", "COLLAPSE", "SEIZURE", "BLEEDING", "POISON", "TRAUMA"]) expect(triage("DOG", [s], 200).advice).toBe("EMERGENCY");
    expect(triage("DOG", ["BLOAT"], 200).advice).toBe("EMERGENCY");
    expect(triage("CAT", ["STRAINING"], 200).advice).toBe("EMERGENCY");
    expect(triage("RABBIT", ["RABBIT_NOT_EATING"], 200).advice).toBe("EMERGENCY");
  });
  it("ignores symptoms that do not belong to the species", () => {
    expect(triage("CAT", ["BLOAT"], 200)).toEqual({ advice: "NONE", score: 0, used: [] });
    expect(triage("DOG", ["STRAINING", "RABBIT_NOT_EATING"], 200).advice).toBe("NONE");
    expect(triage("BIRD", ["LIMPING", "VOMITING"], 200).advice).toBe("NONE");
    expect(symptomsFor("BIRD")).not.toContain("VOMITING");
    expect(symptomsFor("DOG")).toContain("BLOAT");
    expect(symptomsFor("CAT")).not.toContain("BLOAT");
  });
  it("scales with the total weight and counts a symptom once", () => {
    expect(triage("DOG", [], 200).advice).toBe("NONE");
    expect(triage("DOG", ["ITCHING"], 200)).toMatchObject({ advice: "ROUTINE", score: 1 });
    expect(triage("DOG", ["ITCHING", "EAR"], 200).advice).toBe("ROUTINE"); // 2
    expect(triage("DOG", ["VOMITING"], 200).advice).toBe("VISIT"); // 3
    expect(triage("DOG", ["VOMITING", "DIARRHEA"], 200).advice).toBe("VISIT"); // 5
    expect(triage("DOG", ["VOMITING", "LETHARGY"], 200).advice).toBe("SAME_DAY"); // 6
    expect(triage("DOG", ["VOMITING", "VOMITING"], 200).score).toBe(3);
    expect(triage("DOG", ["NOT_A_SYMPTOM"], 200).used).toEqual([]);
  });
  it("sees very young animals with an upset stomach the same day", () => {
    expect(triage("DOG", ["DIARRHEA"], 10).advice).toBe("SAME_DAY"); // 2 would be routine
    expect(triage("DOG", ["DIARRHEA"], 16).advice).toBe("ROUTINE");
    expect(triage("CAT", ["ITCHING"], 10).advice).toBe("ROUTINE"); // not a stomach symptom
    expect(triage("DOG", ["BREATHING", "DIARRHEA"], 10).advice).toBe("EMERGENCY"); // never lowered
    expect(triage("DOG", ["DIARRHEA"], null).advice).toBe("ROUTINE");
  });
});

describe("requests", () => {
  const today = d("2040-03-19"); // Monday
  it("takes days from tomorrow up to 45 days, not Sundays or holidays, and follows the vet", () => {
    expect(requestableDay(d("2040-03-19"), today, null)).toBe(false);
    expect(requestableDay(d("2040-03-20"), today, null)).toBe(true);
    expect(requestableDay(d("2040-05-03"), today, null)).toBe(true); // day 45 (a Thursday)
    expect(requestableDay(d("2040-05-04"), today, null)).toBe(false);
    expect(requestableDay(d("2040-03-25"), today, null)).toBe(false); // Sunday
    expect(requestableDay(d("2040-04-02"), today, null)).toBe(false); // Easter Monday
    expect(requestableDay(d("2040-03-22"), today, [1, 2])).toBe(false); // the vet works Monday and Tuesday
    expect(requestableDay(d("2040-03-20"), today, [1, 2])).toBe(true);
  });
  it("counts a pet's age in weeks and allows the documented moves", () => {
    expect(ageInWeeks(d("2040-01-01"), d("2040-01-08"))).toBe(1);
    expect(ageInWeeks(d("2040-01-01"), d("2040-01-07"))).toBe(0);
    expect(checkMove("NEW", "CONTACTED")).toBe(true);
    expect(checkMove("NEW", "BOOKED")).toBe(false);
    expect(checkMove("BOOKED", "DECLINED")).toBe(false);
  });
});
