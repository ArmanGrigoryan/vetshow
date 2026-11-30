// The veterinary clinic's service layer: visit requests checked against the vet's days and species and a symptom check (emergencies are
// not booked online), request follow-up, and vets.
import { z } from "zod";
import { db } from "@/lib/db";
import { isSpam, parseDay, todayIn, validEmail, validName, validPhone } from "@/lib/common";
import { AppError, isUnique, log, text } from "@/lib/svc";
import { REASONS, SPECIES, checkMove, isSpecies, openStatus, requestableDay, triage, ageInWeeks, type RequestStatus } from "@/lib/rules";

export const activeVets = () => db.vet.findMany({ where: { active: true }, orderBy: { name: "asc" } });

const requestInput = z.object({
  species: z.string(), petName: text(2, 40), petBirth: z.string().optional(), reason: z.string(), symptoms: z.array(z.string()).default([]),
  vetId: z.string().optional(), date: z.string(), part: z.string(), note: z.string().trim().max(300).optional(),
  owner: z.string().trim(), email: z.string().trim(), phone: z.string().trim(), locale: z.enum(["en", "nl", "fr"]).default("en"), website: z.string().optional(),
});

/**
 * A visit request. The symptom check runs here: an emergency is refused (the owner must call or come in, no online booking), otherwise the result
 * is stored with the request. The day must suit the vet (or one of the vets who treat that species); one open request per owner and pet.
 */
export async function requestVisit(raw: unknown, now = new Date()) {
  const p = requestInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  const i = p.data;
  if (isSpam(i.website)) throw new AppError("SPAM");
  if (!isSpecies(i.species) || !(REASONS as readonly string[]).includes(i.reason)) throw new AppError("INVALID");
  if (!validName(i.owner) || !validEmail(i.email) || !i.phone || !validPhone(i.phone)) throw new AppError("INVALID");
  const day = parseDay(i.date);
  if (!day) throw new AppError("INVALID");
  if (i.part !== "MORNING" && i.part !== "AFTERNOON") throw new AppError("INVALID");
  const today = todayIn(now);
  let birth: Date | null = null;
  if (i.petBirth) {
    birth = parseDay(i.petBirth);
    if (!birth || birth.getTime() > today.getTime() || ageInWeeks(birth, today) > 52 * 40) throw new AppError("INVALID");
  }
  const vets = await db.vet.findMany({ where: { active: true, species: { has: i.species } } });
  if (vets.length === 0) throw new AppError("NO_VET_FOR_SPECIES");
  let weekdays: number[];
  if (i.vetId) {
    const v = await db.vet.findFirst({ where: { id: i.vetId, active: true } });
    if (!v) throw new AppError("INVALID");
    if (!v.species.includes(i.species)) throw new AppError("VET_DOES_NOT_TREAT");
    weekdays = v.weekdays;
  } else {
    weekdays = [...new Set(vets.flatMap((v) => v.weekdays))];
  }
  if (!requestableDay(day, today, weekdays)) throw new AppError(i.vetId ? "BAD_DAY_FOR_VET" : "BAD_DATE");
  const t = triage(i.species, i.symptoms, birth ? ageInWeeks(birth, today) : null);
  if (t.advice === "EMERGENCY") throw new AppError("EMERGENCY");
  const email = i.email.toLowerCase();
  if ((await db.request.count({ where: { email, createdAt: { gte: new Date(now.getTime() - 86_400_000) } } })) >= 3) throw new AppError("TOO_MANY");
  try {
    const r = await db.request.create({
      data: { owner: i.owner, email, phone: i.phone, petName: i.petName, species: i.species, petBirth: birth, reason: i.reason, vetId: i.vetId || null, day, part: i.part, note: i.note || null, triage: t.used.length ? `${t.advice}:${t.score}:${t.used.join(",")}` : null, locale: i.locale, createdAt: now },
    });
    await log(db, "visitor", "request.created", "Request", r.id, `#${r.reqNo}`);
    return r;
  } catch (e) {
    if (isUnique(e)) throw new AppError("DUPLICATE"); // the partial unique index: this owner already has an open request for this pet
    throw e;
  }
}

export async function setRequestStatus(id: string, to: RequestStatus, actor: string) {
  const r = await db.request.findUnique({ where: { id } });
  if (!r) throw new AppError("NOT_FOUND");
  if (!checkMove(r.status, to)) throw new AppError("BAD_STATE");
  try {
    const u = await db.request.updateMany({ where: { id, status: r.status }, data: { status: to } });
    if (u.count === 0) throw new AppError("BAD_STATE");
  } catch (e) {
    if (isUnique(e)) throw new AppError("DUPLICATE");
    throw e;
  }
  await log(db, actor, `request.${to.toLowerCase()}`, "Request", id, `#${r.reqNo}`);
}

const vetInput = z.object({
  name: text(2, 60), roleEn: text(2, 80), roleNl: text(2, 80), roleFr: text(2, 80), bioEn: text(2, 300), bioNl: text(2, 300), bioFr: text(2, 300),
  species: z.array(z.enum(SPECIES)).min(1), weekdays: z.array(z.number().int().min(1).max(6)).min(1), active: z.boolean().default(true),
});
const clean = (v: z.infer<typeof vetInput>) => ({ ...v, species: [...new Set(v.species)], weekdays: [...new Set(v.weekdays)].sort() });
export async function createVet(raw: unknown, actor: string) {
  const p = vetInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  const v = await db.vet.create({ data: clean(p.data) });
  await log(db, actor, "vet.created", "Vet", v.id);
  return v;
}
export async function updateVet(id: string, raw: unknown, actor: string) {
  const p = vetInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  if (!(await db.vet.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
  await db.vet.update({ where: { id }, data: clean(p.data) });
  await log(db, actor, "vet.updated", "Vet", id);
}

export const clinicStatus = (now = new Date()) => openStatus(now);

export async function stats() {
  const [byStatus, vets] = await Promise.all([db.request.groupBy({ by: ["status"], _count: true }), db.vet.count({ where: { active: true } })]);
  return { requests: Object.fromEntries(byStatus.map((s) => [s.status, s._count])) as Record<string, number>, vets };
}
