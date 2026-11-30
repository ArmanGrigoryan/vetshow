import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "./db";
import { createVet, requestVisit, setRequestStatus, stats, updateVet } from "./vet";
import { codeOf } from "./svc";

const stamp = Date.now().toString(36);
let n = 0;
const mail = () => `it${++n}-${stamp}@it.example`;
const now = new Date("2040-03-15T10:00:00Z"); // a Thursday
let reptileVet = ""; // works Wednesdays only, treats reptiles
let dogVet = ""; // works Mondays and Tuesdays, treats dogs
const form = (over: Record<string, unknown> = {}) => ({
  species: "DOG", petName: `IT Rex ${++n}`, reason: "CHECKUP", date: "2040-03-20", part: "MORNING", owner: "IT Owner", email: mail(), phone: "+32 470 12 34 56", ...over,
});
const vet = (name: string, species: string[], weekdays: number[]) =>
  createVet({ name: `IT ${name}`, roleEn: "Vet", roleNl: "Dierenarts", roleFr: "Vétérinaire", bioEn: "Bio one", bioNl: "Bio een", bioFr: "Bio un", species, weekdays }, "it").then((v) => v.id);

beforeAll(async () => {
  reptileVet = await vet("Reptiles", ["REPTILE"], [3]);
  dogVet = await vet("Dogs", ["DOG"], [1, 2]);
});
afterAll(async () => {
  await db.request.deleteMany({ where: { email: { endsWith: "@it.example" } } });
  await db.vet.deleteMany({ where: { name: { startsWith: "IT " } } });
  await db.activityLog.deleteMany({ where: { actor: { in: ["it", "visitor"] }, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  await db.$disconnect();
});

describe("requesting a visit", () => {
  it("accepts a good request, stores the symptom check and refuses bad input and spam", async () => {
    const r = await requestVisit(form({ symptoms: ["VOMITING", "LETHARGY"], petBirth: "2036-01-01" }), now);
    expect([r.status, r.triage]).toEqual(["NEW", "SAME_DAY:6:VOMITING,LETHARGY"]);
    expect((await requestVisit(form(), now)).triage).toBeNull();
    expect(await codeOf(requestVisit(form({ species: "DRAGON" }), now))).toBe("INVALID");
    expect(await codeOf(requestVisit(form({ reason: "FUN" }), now))).toBe("INVALID");
    expect(await codeOf(requestVisit(form({ petName: "R" }), now))).toBe("INVALID");
    expect(await codeOf(requestVisit(form({ phone: "" }), now))).toBe("INVALID");
    expect(await codeOf(requestVisit(form({ part: "NIGHT" }), now))).toBe("INVALID");
    expect(await codeOf(requestVisit(form({ petBirth: "2041-01-01" }), now))).toBe("INVALID"); // not born yet
    expect(await codeOf(requestVisit(form({ petBirth: "1990-01-01" }), now))).toBe("INVALID"); // 50 years old
    expect(await codeOf(requestVisit(form({ website: "http://spam" }), now))).toBe("SPAM");
  });
  it("does not book an emergency online", async () => {
    expect(await codeOf(requestVisit(form({ symptoms: ["BREATHING"] }), now))).toBe("EMERGENCY");
    expect(await codeOf(requestVisit(form({ species: "CAT", symptoms: ["STRAINING"] }), now))).toBe("EMERGENCY");
    expect(await codeOf(requestVisit(form({ species: "CAT", symptoms: ["BLOAT"] }), now))).toBe("OK"); // a bloated belly is a dog emergency only
    expect(await db.request.count({ where: { triage: { startsWith: "EMERGENCY" } } })).toBe(0);
  });
  it("checks the day: tomorrow to 45 days, not Sunday or holidays", async () => {
    expect(await codeOf(requestVisit(form({ date: "2040-03-15" }), now))).toBe("BAD_DATE");
    expect(await codeOf(requestVisit(form({ date: "2040-03-18" }), now))).toBe("BAD_DATE"); // Sunday
    expect(await codeOf(requestVisit(form({ date: "2040-04-02" }), now))).toBe("BAD_DATE"); // Easter Monday
    expect(await codeOf(requestVisit(form({ date: "2040-05-01" }), now))).toBe("BAD_DATE"); // too far (and a holiday)
    expect(await codeOf(requestVisit(form({ date: "2040-03-16" }), now))).toBe("OK"); // tomorrow
  });
  it("only offers days when a vet who treats the species works", async () => {
    // the exotics vet in the seed works Wednesdays and Saturdays
    expect(await codeOf(requestVisit(form({ species: "BIRD", date: "2040-03-23" }), now))).toBe("BAD_DATE"); // Friday
    expect(await codeOf(requestVisit(form({ species: "BIRD", date: "2040-03-24" }), now))).toBe("OK"); // Saturday
  });
  it("sends a reptile to the one vet who treats them, on her day only", async () => {
    // two vets treat reptiles in the database (seeded and IT): the day must suit at least one of them
    expect(await codeOf(requestVisit(form({ species: "REPTILE", date: "2040-03-20" }), now))).toBe("BAD_DATE"); // Tuesday: neither works
    expect(await codeOf(requestVisit(form({ species: "REPTILE", date: "2040-03-21" }), now))).toBe("OK"); // Wednesday
    expect(await codeOf(requestVisit(form({ species: "REPTILE", vetId: reptileVet, date: "2040-03-24" }), now))).toBe("BAD_DAY_FOR_VET"); // Saturday: this vet only works Wednesday
    expect(await codeOf(requestVisit(form({ species: "REPTILE", vetId: reptileVet, date: "2040-03-28" }), now))).toBe("OK");
    expect(await codeOf(requestVisit(form({ species: "CAT", vetId: reptileVet, date: "2040-03-28" }), now))).toBe("VET_DOES_NOT_TREAT");
    expect(await codeOf(requestVisit(form({ vetId: dogVet, date: "2040-03-21" }), now))).toBe("BAD_DAY_FOR_VET"); // Wednesday
    expect(await codeOf(requestVisit(form({ vetId: "nope" }), now))).toBe("INVALID");
  });
  it("refuses a species nobody treats", async () => {
    const before = await db.vet.findMany({ where: { active: true, species: { has: "BIRD" } } });
    await db.vet.updateMany({ where: { id: { in: before.map((v) => v.id) } }, data: { active: false } });
    try {
      expect(await codeOf(requestVisit(form({ species: "BIRD" }), now))).toBe("NO_VET_FOR_SPECIES");
    } finally {
      await db.vet.updateMany({ where: { id: { in: before.map((v) => v.id) } }, data: { active: true } });
    }
  });
  it("limits requests per email and allows one open request per owner and pet", async () => {
    const e = mail();
    const codes: string[] = [];
    for (let k = 0; k < 4; k++) codes.push(await codeOf(requestVisit(form({ email: e, petName: `IT Pet ${k}` }), now)));
    expect(codes).toEqual(["OK", "OK", "OK", "TOO_MANY"]);
    const f = mail();
    const r = await Promise.all([1, 2, 3].map(() => codeOf(requestVisit(form({ email: f.toUpperCase(), petName: "IT Same Pet" }), now))));
    expect(r.filter((x) => x === "OK")).toHaveLength(1);
    expect(r.filter((x) => x === "DUPLICATE")).toHaveLength(2);
    const open = await db.request.findFirstOrThrow({ where: { email: f } });
    await setRequestStatus(open.id, "DECLINED", "it");
    expect(await codeOf(requestVisit(form({ email: f, petName: "it same pet" }), now))).toBe("OK"); // allowed again once closed
  });
});

describe("follow-up and vets", () => {
  it("follows the status moves", async () => {
    const r = await requestVisit(form(), now);
    expect(await codeOf(setRequestStatus(r.id, "BOOKED", "it"))).toBe("BAD_STATE");
    expect(await codeOf(setRequestStatus(r.id, "CONTACTED", "it"))).toBe("OK");
    expect(await codeOf(setRequestStatus(r.id, "BOOKED", "it"))).toBe("OK");
    expect(await codeOf(setRequestStatus(r.id, "DECLINED", "it"))).toBe("BAD_STATE");
    expect(await codeOf(setRequestStatus("missing", "CONTACTED", "it"))).toBe("NOT_FOUND");
  });
  it("validates vets", async () => {
    const base = { name: "IT Check", roleEn: "Vet", roleNl: "Dierenarts", roleFr: "Vétérinaire", bioEn: "Bio one", bioNl: "Bio een", bioFr: "Bio un", species: ["DOG", "DOG", "CAT"], weekdays: [5, 1, 1] };
    const v = await createVet(base, "it");
    const row = await db.vet.findUniqueOrThrow({ where: { id: v.id } });
    expect([row.species, row.weekdays]).toEqual([["DOG", "CAT"], [1, 5]]);
    expect(await codeOf(createVet({ ...base, species: [] }, "it"))).toBe("INVALID");
    expect(await codeOf(createVet({ ...base, species: ["DRAGON"] }, "it"))).toBe("INVALID");
    expect(await codeOf(createVet({ ...base, weekdays: [7] }, "it"))).toBe("INVALID");
    expect(await codeOf(updateVet(v.id, { ...base, weekdays: [2], active: false }, "it"))).toBe("OK");
    expect(await codeOf(updateVet("missing", base, "it"))).toBe("NOT_FOUND");
    expect((await stats()).requests.NEW).toBeGreaterThan(0);
  });
});
