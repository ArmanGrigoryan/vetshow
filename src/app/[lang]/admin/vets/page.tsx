import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createVetAction, updateVetAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { SPECIES } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type X = { name?: string; roleEn?: string; roleNl?: string; roleFr?: string; bioEn?: string; bioNl?: string; bioFr?: string; species?: string[]; weekdays?: number[]; active?: boolean };

function Fields({ x, pre, t, days, sp }: { x: X; pre: string; t: Record<string, string>; days: Record<string, string>; sp: Record<string, string> }) {
  return (
    <>
      <div><label className="label" htmlFor={`${pre}-name`}>{t.name}</label><input id={`${pre}-name`} name="name" className="field" required minLength={2} maxLength={60} defaultValue={x.name} /></div>
      {(["roleEn", "roleNl", "roleFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={80} defaultValue={x[k]} /></div>)}
      {(["bioEn", "bioNl", "bioFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={300} defaultValue={x[k]} /></div>)}
      <fieldset className="md:col-span-3"><legend className="label">{t.species}</legend>
        <div className="flex flex-wrap gap-4">{SPECIES.map((s) => <label key={s} className="flex items-center gap-2"><input id={`${pre}-sp-${s}`} type="checkbox" name={`sp-${s}`} defaultChecked={x.species?.includes(s) ?? s === "DOG"} /> {sp[s]}</label>)}</div></fieldset>
      <fieldset className="md:col-span-3"><legend className="label">{t.weekdays}</legend>
        <div className="flex flex-wrap gap-4">{[1, 2, 3, 4, 5, 6].map((w) => <label key={w} className="flex items-center gap-2"><input id={`${pre}-wd-${w}`} type="checkbox" name={`wd-${w}`} defaultChecked={x.weekdays?.includes(w) ?? w <= 5} /> {days[String(w)]}</label>)}</div></fieldset>
      <label className="flex items-center gap-2 font-bold"><input id={`${pre}-active`} type="checkbox" name="active" defaultChecked={x.active ?? true} /> {t.active}</label>
    </>
  );
}

export default async function AdminVets({ params, searchParams }: PageProps<"/[lang]/admin/vets">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.vt;
  const list = await db.vet.findMany({ orderBy: { name: "asc" } });
  return (
    <div>
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <form action={createVetAction.bind(null, lang)} className="card mt-6 grid gap-3 md:grid-cols-3" aria-labelledby="newvt">
        <h2 id="newvt" className="text-2xl md:col-span-3">{t.new}</h2>
        <Fields x={{}} pre="newvt" t={t} days={d.day} sp={d.sp} />
        <button className="btn w-fit" data-testid="newvt-submit">{d.admin.create}</button>
      </form>
      <ul className="mt-8 grid gap-4">
        {list.map((x) => (
          <li key={x.id} className="card" data-testid="vet-row" data-name={x.name}>
            <form action={updateVetAction.bind(null, lang, x.id)} className="grid gap-3 md:grid-cols-3">
              <Fields x={x} pre={x.id} t={t} days={d.day} sp={d.sp} />
              <button className="btn btn-ghost w-fit" data-testid="vet-save">{d.admin.save}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
