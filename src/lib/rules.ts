// Pure veterinary-clinic rules (no database): opening hours with holidays, a vaccination plan from a pet's birth date, a symptom check that
// says how urgent a visit is, which days can be requested, and status moves.
import { addDays, parseDay, weekdayOf } from "./common";

// ---- Brussels clock, holidays, opening hours ----

export function brusselsClock(at: Date): { day: Date; weekday: number; minute: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]));
  const day = parseDay(`${p.year}-${p.month}-${p.day}`)!;
  return { day, weekday: weekdayOf(day), minute: Number(p.hour) * 60 + Number(p.minute) };
}
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}
export function isHoliday(day: Date): boolean {
  const fixed = [[1, 1], [5, 1], [7, 21], [8, 15], [11, 1], [11, 11], [12, 25]];
  if (fixed.some(([m, d]) => day.getUTCMonth() + 1 === m && day.getUTCDate() === d)) return true;
  const e = easter(day.getUTCFullYear());
  return [1, 39, 50].some((n) => addDays(e, n).getTime() === day.getTime());
}
/** Consultation hours as [start, end) minutes per weekday. Outside them there is always the emergency line. */
export const OPENING: Record<number, [number, number][]> = {
  1: [[480, 720], [780, 1140]], 2: [[480, 720], [780, 1140]], 3: [[480, 720], [780, 1140]], 4: [[480, 720], [780, 1140]], 5: [[480, 720], [780, 1140]], 6: [[540, 960]], 7: [],
};
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
export const closedAllDay = (day: Date) => weekdayOf(day) === 7 || isHoliday(day);
export type OpenStatus = { open: boolean; closesAtMinute: number | null; next: { day: Date; minute: number } | null };
export function openStatus(now: Date): OpenStatus {
  const { day, weekday, minute } = brusselsClock(now);
  if (!closedAllDay(day)) {
    for (const [s, e] of OPENING[weekday]) {
      if (minute >= s && minute < e) return { open: true, closesAtMinute: e, next: null };
      if (minute < s) return { open: false, closesAtMinute: null, next: { day, minute: s } };
    }
  }
  for (let i = 1; i <= 14; i++) {
    const d = addDays(day, i);
    if (!closedAllDay(d)) return { open: false, closesAtMinute: null, next: { day: d, minute: OPENING[weekdayOf(d)][0][0] } };
  }
  return { open: false, closesAtMinute: null, next: null };
}

// ---- Species ----

export const SPECIES = ["DOG", "CAT", "RABBIT", "BIRD", "REPTILE"] as const;
export type Species = (typeof SPECIES)[number];
export const REASONS = ["CHECKUP", "VACCINATION", "ILLNESS", "SURGERY", "OTHER"] as const;
export const isSpecies = (s: string): s is Species => (SPECIES as readonly string[]).includes(s);

// ---- Vaccination plan ----

export type VaccineState = "DONE" | "OVERDUE" | "UPCOMING";
export type VaccineItem = { code: string; due: Date; state: VaccineState };
/** The first shots of the series, in weeks of age; every pet then gets a booster at one year (52 weeks) and a yearly one after that. */
const SERIES: Record<string, { code: string; weeks: number }[]> = {
  DOG: [{ code: "PUPPY_1", weeks: 8 }, { code: "PUPPY_2", weeks: 12 }, { code: "PUPPY_3", weeks: 16 }],
  CAT: [{ code: "KITTEN_1", weeks: 9 }, { code: "KITTEN_2", weeks: 12 }],
  RABBIT: [{ code: "FIRST", weeks: 8 }],
};
export const hasVaccinePlan = (species: string) => species in SERIES && Object.prototype.hasOwnProperty.call(SERIES, species);
export const BOOSTER_WEEKS = 52;
const DONE_MARGIN_DAYS = 7;

/** The same day number n months later; the 29th-31st fall back to the end of a shorter month. */
export function addMonths(d: Date, n: number): Date {
  const y = d.getUTCFullYear() + Math.floor((d.getUTCMonth() + n) / 12);
  const m = (((d.getUTCMonth() + n) % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
}

/**
 * The shots a pet needs: the series by age, the one-year booster and then the yearly one. `last` is the date of the most recent shot, if any:
 * shots due up to a week after it count as done, and a pet that is up to date gets a yearly reminder 12 months after it.
 * Returns null for species without a routine plan, or a birth date in the future.
 */
export function vaccinationPlan(species: string, birth: Date, today: Date, last: Date | null): VaccineItem[] | null {
  if (!hasVaccinePlan(species) || birth.getTime() > today.getTime()) return null;
  const stateOf = (due: Date): VaccineState => (due.getTime() < today.getTime() ? "OVERDUE" : "UPCOMING");
  const items = [...SERIES[species].map((s) => ({ code: s.code, due: addDays(birth, s.weeks * 7) })), { code: "BOOSTER_1Y", due: addDays(birth, BOOSTER_WEEKS * 7) }];
  if (!last) return items.map((i) => ({ ...i, state: stateOf(i.due) }));
  const cutoff = addDays(last, DONE_MARGIN_DAYS).getTime();
  const done = items.filter((i) => i.due.getTime() <= cutoff).map((i) => ({ ...i, state: "DONE" as const }));
  const rest = items.filter((i) => i.due.getTime() > cutoff).map((i) => ({ ...i, state: stateOf(i.due) }));
  if (rest.length > 0) return [...done, ...rest];
  const annual = addMonths(last, 12);
  return [...done, { code: "ANNUAL", due: annual, state: stateOf(annual) }];
}

// ---- Symptom check ----

export type Advice = "EMERGENCY" | "SAME_DAY" | "VISIT" | "ROUTINE" | "NONE";
/** A symptom with its weight, whether it is an emergency by itself, and the species it applies to (all if empty). */
export const SYMPTOMS: Record<string, { weight: number; emergency: boolean; species?: Species[] }> = {
  BREATHING: { weight: 10, emergency: true }, COLLAPSE: { weight: 10, emergency: true }, SEIZURE: { weight: 10, emergency: true }, BLEEDING: { weight: 10, emergency: true },
  POISON: { weight: 10, emergency: true }, TRAUMA: { weight: 10, emergency: true }, BLOAT: { weight: 10, emergency: true, species: ["DOG"] },
  STRAINING: { weight: 10, emergency: true, species: ["CAT"] }, RABBIT_NOT_EATING: { weight: 10, emergency: true, species: ["RABBIT"] },
  VOMITING: { weight: 3, emergency: false, species: ["DOG", "CAT", "RABBIT"] }, DIARRHEA: { weight: 2, emergency: false }, LETHARGY: { weight: 3, emergency: false },
  NOT_EATING: { weight: 2, emergency: false }, LIMPING: { weight: 2, emergency: false, species: ["DOG", "CAT", "RABBIT"] }, COUGH: { weight: 2, emergency: false },
  EYE: { weight: 2, emergency: false }, ITCHING: { weight: 1, emergency: false }, EAR: { weight: 1, emergency: false }, LUMP: { weight: 1, emergency: false },
};
export const symptomsFor = (species: Species) => Object.keys(SYMPTOMS).filter((k) => !SYMPTOMS[k].species || SYMPTOMS[k].species!.includes(species));
const ORDER: Advice[] = ["NONE", "ROUTINE", "VISIT", "SAME_DAY", "EMERGENCY"];
const atLeast = (a: Advice, b: Advice) => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

/**
 * Any emergency symptom: come now. Otherwise by total weight: 6 or more same day, 3 to 5 book a visit, 1 to 2 routine, none nothing.
 * Very young animals (under 16 weeks) with vomiting or diarrhoea are seen the same day at the latest. Symptoms that do not fit the species are ignored.
 */
export function triage(species: Species, symptoms: string[], ageWeeks: number | null): { advice: Advice; score: number; used: string[] } {
  const used = [...new Set(symptoms)].filter((s) => s in SYMPTOMS && symptomsFor(species).includes(s));
  const score = used.reduce((t, s) => t + SYMPTOMS[s].weight, 0);
  let advice: Advice = used.some((s) => SYMPTOMS[s].emergency) ? "EMERGENCY" : score >= 6 ? "SAME_DAY" : score >= 3 ? "VISIT" : score >= 1 ? "ROUTINE" : "NONE";
  if (ageWeeks !== null && ageWeeks < 16 && (used.includes("VOMITING") || used.includes("DIARRHEA"))) advice = atLeast(advice, "SAME_DAY");
  return { advice, score, used };
}

// ---- Requests ----

export const PARTS = ["MORNING", "AFTERNOON"] as const;
/** From tomorrow up to 45 days ahead, not on Sundays or holidays, on a day the chosen vet works (any weekday Monday-Saturday without a vet). */
export function requestableDay(day: Date, today: Date, vetWeekdays: number[] | null): boolean {
  if (day.getTime() < addDays(today, 1).getTime() || day.getTime() > addDays(today, 45).getTime()) return false;
  if (closedAllDay(day)) return false;
  return vetWeekdays ? vetWeekdays.includes(weekdayOf(day)) : true;
}
/** A pet's age in whole weeks on a day. */
export const ageInWeeks = (birth: Date, on: Date) => Math.floor((on.getTime() - birth.getTime()) / (7 * 86_400_000));

export type RequestStatus = "NEW" | "CONTACTED" | "BOOKED" | "DECLINED";
const NEXT: Record<RequestStatus, RequestStatus[]> = { NEW: ["CONTACTED", "DECLINED"], CONTACTED: ["BOOKED", "DECLINED"], BOOKED: [], DECLINED: [] };
export const checkMove = (from: RequestStatus, to: RequestStatus) => NEXT[from].includes(to);
export const nextStatuses = (from: RequestStatus) => NEXT[from];
