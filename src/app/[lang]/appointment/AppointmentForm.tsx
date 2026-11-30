"use client";

import { useActionState, useState } from "react";
import { appointmentAction, type AppointmentState } from "./actions";
import { addDays, dayString, parseDay, todayIn, weekdayOf } from "@/lib/common";
import { REASONS, SPECIES, ageInWeeks, symptomsFor, triage, type Species } from "@/lib/rules";

type D = Record<string, string>;
type Vet = { id: string; name: string; species: string[]; weekdays: number[] };

export function AppointmentForm({ lang, t, errors, sp, reason, sym, dayNames, vets, emergencyNumber }: { lang: string; t: D; errors: D; sp: D; reason: D; sym: D; dayNames: D; vets: Vet[]; emergencyNumber: string }) {
  const [state, action, pending] = useActionState<AppointmentState, FormData>(appointmentAction.bind(null, lang), null);
  const [species, setSpecies] = useState<Species>("DOG");
  const [vetId, setVetId] = useState("");
  const [date, setDate] = useState("");
  const [birth, setBirth] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const msg = state?.error ? (errors[state.error] ?? errors.generic) : null;
  const today = todayIn(new Date());
  const forSpecies = vets.filter((v) => v.species.includes(species));
  const vet = forSpecies.find((v) => v.id === vetId);
  const day = parseDay(date);
  const b = birth ? parseDay(birth) : null;
  const age = b && b.getTime() <= today.getTime() ? ageInWeeks(b, today) : null;
  const result = triage(species, picked, age);
  const emergency = result.advice === "EMERGENCY";
  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="species">{t.species}</label>
          <select id="species" name="species" className="field" value={species} onChange={(e) => { setSpecies(e.target.value as Species); setVetId(""); setPicked([]); }} data-testid="species-select">{SPECIES.map((s) => <option key={s} value={s}>{sp[s]}</option>)}</select></div>
        <div><label className="label" htmlFor="petName">{t.petName}</label><input id="petName" name="petName" className="field" required minLength={2} maxLength={40} /></div>
        <div><label className="label" htmlFor="petBirth">{t.petBirth}</label><input id="petBirth" name="petBirth" type="date" className="field" max={dayString(today)} value={birth} onChange={(e) => setBirth(e.target.value)} /></div>
        <div><label className="label" htmlFor="reason">{t.reason}</label>
          <select id="reason" name="reason" className="field">{REASONS.map((r) => <option key={r} value={r}>{({ ...reason } as D)[r]}</option>)}</select></div>
      </div>
      <fieldset><legend className="label">{t.symptoms}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {symptomsFor(species).map((s) => (
            <label key={s} className="flex items-center gap-2 rounded-lg border border-line bg-white p-2">
              <input type="checkbox" name="symptoms" value={s} checked={picked.includes(s)} onChange={(e) => setPicked(e.target.checked ? [...picked, s] : picked.filter((x) => x !== s))} data-testid={`sym-${s}`} /> {sym[s]}
            </label>
          ))}
        </div>
      </fieldset>
      {emergency && <p className="advice" data-advice="EMERGENCY" role="alert" data-testid="emergency-block"><strong>{t.emergencyBlock}</strong> <a href={`tel:${emergencyNumber.replace(/\s/g, "")}`} className="underline">{emergencyNumber}</a></p>}
      <div><label className="label" htmlFor="vetId">{t.vet}</label>
        <select id="vetId" name="vetId" className="field" value={vetId} onChange={(e) => setVetId(e.target.value)} data-testid="vet-select">
          <option value="">{t.anyVet}</option>
          {forSpecies.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.weekdays.map((w) => dayNames[String(w)].slice(0, 3)).join(" ")})</option>)}
        </select></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="date">{t.date}</label>
          <input id="date" name="date" type="date" className="field" required min={dayString(addDays(today, 1))} max={dayString(addDays(today, 45))} value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="date-note" data-testid="date" />
          <p id="date-note" className="mt-1 text-xs text-muted">{t.dateNote}</p>
          {vet && day && !vet.weekdays.includes(weekdayOf(day)) && <p className="err" data-testid="day-warning">{errors.BAD_DAY_FOR_VET}</p>}</div>
        <div><label className="label" htmlFor="part">{t.part}</label>
          <select id="part" name="part" className="field"><option value="MORNING">{t.MORNING}</option><option value="AFTERNOON">{t.AFTERNOON}</option></select></div>
      </div>
      <div><label className="label" htmlFor="note">{t.note}</label><textarea id="note" name="note" className="field" maxLength={300} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="owner">{t.owner}</label><input id="owner" name="owner" autoComplete="name" className="field" required minLength={2} maxLength={80} /></div>
        <div><label className="label" htmlFor="email">{t.email}</label><input id="email" name="email" type="email" autoComplete="email" className="field" required maxLength={120} /></div>
        <div><label className="label" htmlFor="phone">{t.phone}</label><input id="phone" name="phone" type="tel" autoComplete="tel" className="field" required maxLength={20} /></div>
      </div>
      <div className="hp" aria-hidden><label htmlFor="website">{t.hp}</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {msg && <p className="err" role="alert" data-testid="appointment-error">{msg}</p>}
      <p className="text-xs text-muted">{t.privacy}</p>
      <button className="btn w-fit" disabled={pending || emergency} data-testid="appointment-submit">{pending ? t.submitting : t.submit}</button>
    </form>
  );
}
