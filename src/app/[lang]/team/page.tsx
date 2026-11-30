import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { activeVets } from "@/lib/vet";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/team">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.teamTitle, description: d.meta.teamDesc, alternates: alternates(lang, "/team") };
}

export default async function Team({ params }: PageProps<"/[lang]/team">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const t = d.tm;
  const list = await activeVets();
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <p className="mt-3 text-lg text-muted">{t.lead}</p>
      <ul className="mt-8 grid gap-5 md:grid-cols-2">
        {list.map((v) => (
          <li key={v.id} className="card" data-testid="vet">
            <h2 className="text-2xl">{v.name}</h2>
            <p className="text-sm font-bold text-muted">{pick(v, "role", lang)}</p>
            <p className="mt-2">{pick(v, "bio", lang)}</p>
            <p className="mt-3 text-sm font-bold uppercase tracking-wider text-muted">{t.treats}</p>
            <p className="mt-1 flex flex-wrap gap-2">{v.species.map((s) => <span key={s} className="chip">{d.sp[s as "DOG"]}</span>)}</p>
            <p className="mt-3 text-sm font-bold uppercase tracking-wider text-muted">{t.days}</p>
            <p className="mt-1 flex flex-wrap gap-2">{v.weekdays.map((w) => <span key={w} className="chip">{d.day[String(w) as "1"]}</span>)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
