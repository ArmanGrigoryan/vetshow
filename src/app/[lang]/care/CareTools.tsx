"use client";

import Link from "next/link";
import { useState } from "react";
import { SPECIES, ageInWeeks, hasVaccinePlan, symptomsFor, triage, vaccinationPlan, type Species } from "@/lib/rules";
import { parseDay, todayIn } from "@/lib/common";

type D = Record<string, string>;

/** Two guides in one page: how urgent are these symptoms, and which shots are due. Both run in the browser with the same rules the server uses. */
export function CareTools({ lang, t, sp, sym, adv, vac, emergency, st }: { lang: string; t: D; sp: D; sym: D; adv: D; vac: D; emergency: D; st: D }) {
  const today = todayIn(new Date());
  const fmt = (d: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { dateStyle: "long", timeZone: "UTC" }).format(d);

  const [species, setSpecies] = useState<Species>("DOG");
  const [picked, setPicked] = useState<string[]>([]);
  const [birth, setBirth] = useState("");
  const b = birth ? parseDay(birth) : null;
  const age = b && b.getTime() <= today.getTime() ? ageInWeeks(b, today) : null;
  const result = triage(species, picked, age);
  const symptoms = symptomsFor(species);

  const [vSpecies, setVSpecies] = useState<Species>("DOG");
  const [vBirth, setVBirth] = useState("");
  const [last, setLast] = useState("");
  const vb = vBirth ? parseDay(vBirth) : null;
  const vl = last ? parseDay(last) : null;
  const plan = vb && hasVaccinePlan(vSpecies) ? vaccinationPlan(vSpecies, vb, today, vl) : null;

  return (
    <div className="grid gap-10">
      <section className="card" aria-labelledby="sc">
        <h2 id="sc" className="text-3xl">{t.symptomTitle}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="sc-species">{t.species}</label>
            <select id="sc-species" className="field" value={species} onChange={(e) => { setSpecies(e.target.value as Species); setPicked([]); }} data-testid="sc-species">{SPECIES.map((s) => <option key={s} value={s}>{sp[s]}</option>)}</select></div>
          <div><label className="label" htmlFor="sc-birth">{t.birth}</label><input id="sc-birth" type="date" className="field" value={birth} max={today.toISOString().slice(0, 10)} onChange={(e) => setBirth(e.target.value)} data-testid="sc-birth" /></div>
        </div>
        <fieldset className="mt-4"><legend className="label">{t.symptoms}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {symptoms.map((s) => (
              <label key={s} className="flex items-center gap-2 rounded-lg border border-line bg-white p-2">
                <input type="checkbox" checked={picked.includes(s)} onChange={(e) => setPicked(e.target.checked ? [...picked, s] : picked.filter((x) => x !== s))} data-testid={`sym-${s}`} /> {sym[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="advice mt-5" aria-live="polite" data-testid="advice" data-advice={result.advice}>
          <p className="text-2xl font-black">{adv[result.advice]}</p>
          <p className="mt-1 text-sm text-muted">{t.score.replace("{n}", String(result.score))}</p>
          {result.advice === "EMERGENCY" && <p className="mt-2 text-lg font-bold">{t.callNow} <a href={`tel:${emergency.number.replace(/\s/g, "")}`} className="underline">{emergency.number}</a></p>}
          {(result.advice === "SAME_DAY" || result.advice === "VISIT") && <Link href={`/${lang}/appointment`} className="btn mt-3">{t.book}</Link>}
        </div>
      </section>

      <section className="card" aria-labelledby="vp">
        <h2 id="vp" className="text-3xl">{t.vaccineTitle}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="vp-species">{t.species}</label>
            <select id="vp-species" className="field" value={vSpecies} onChange={(e) => setVSpecies(e.target.value as Species)} data-testid="vp-species">{SPECIES.map((s) => <option key={s} value={s}>{sp[s]}</option>)}</select></div>
          <div><label className="label" htmlFor="vp-birth">{t.vaccineBirth}</label><input id="vp-birth" type="date" className="field" value={vBirth} max={today.toISOString().slice(0, 10)} onChange={(e) => setVBirth(e.target.value)} data-testid="vp-birth" /></div>
          <div><label className="label" htmlFor="vp-last">{t.last}</label><input id="vp-last" type="date" className="field" value={last} max={today.toISOString().slice(0, 10)} onChange={(e) => setLast(e.target.value)} data-testid="vp-last" /></div>
        </div>
        <div className="mt-4" aria-live="polite">
          {!hasVaccinePlan(vSpecies) ? <p className="text-muted" data-testid="vp-none">{t.noPlan}</p>
            : vBirth && !plan ? <p className="err" data-testid="vp-invalid">{t.invalidDate}</p>
            : plan ? (
              <ol className="grid gap-2" data-testid="vp-list">
                {plan.map((i) => <li key={i.code} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white p-3" data-testid="vp-item" data-code={i.code} data-state={i.state}><span className="font-bold">{vac[i.code]}</span><span>{fmt(i.due)}</span><span className="chip">{st[i.state]}</span></li>)}
              </ol>
            ) : null}
        </div>
      </section>
    </div>
  );
}
