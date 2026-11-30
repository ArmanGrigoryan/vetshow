import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { OpenBadge } from "@/components/OpenBadge";
import { activeVets } from "@/lib/vet";
import { SPECIES } from "@/lib/rules";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: { absolute: d.meta.homeTitle }, description: d.meta.homeDesc, alternates: alternates(lang), openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc } };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const h = d.home;
  const vets = await activeVets();
  const ld = { "@context": "https://schema.org", "@type": "VeterinaryCare", name: "Pootjes Veterinary Clinic (demo)", description: d.meta.homeDesc, areaServed: "Leuven", openingHours: ["Mo-Fr 08:00-12:00", "Mo-Fr 13:00-19:00", "Sa 09:00-16:00"] };
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="hero-meadow">
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[1.4fr_1fr] md:py-24">
          <div>
            <p className="eyebrow">{h.kicker}</p>
            <h1 className="mt-3 text-4xl md:text-6xl">{h.title}</h1>
            <p className="mt-6 max-w-xl text-lg text-white/85">{h.lead}</p>
            <div className="mt-6"><OpenBadge lang={lang} d={d} /></div>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href={`/${lang}/care`} className="btn btn-accent" data-testid="cta-care">{h.ctaCare}</Link>
              <Link href={`/${lang}/appointment`} className="btn btn-ghost !border-white !text-white">{h.cta}</Link>
            </div>
          </div>
          <aside className="rounded-3xl border-2 border-[var(--accent)] p-5" aria-label={d.emergency.title}>
            <h2 className="text-xl text-[var(--accent)]">{d.emergency.title}</h2>
            <p className="mt-2 text-3xl font-black" data-testid="emergency-number">{d.emergency.number}</p>
            <p className="mt-2 text-sm text-white/85">{d.emergency.text}</p>
          </aside>
        </div>
      </section>
      <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="sp">
        <h2 id="sp" className="text-3xl">{h.speciesTitle}</h2>
        <ul className="mt-4 flex flex-wrap gap-3">{SPECIES.map((s) => <li key={s} className="chip !text-base" data-testid="species">{d.sp[s]}</li>)}</ul>
      </section>
      <section className="mx-auto my-14 max-w-6xl px-4" aria-labelledby="vt">
        <h2 id="vt" className="text-3xl">{h.teamTitle}</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">{vets.map((v) => <li key={v.id} className="card"><h3 className="text-xl">{v.name}</h3><p className="mt-1 text-sm text-muted">{pick(v, "role", lang)}</p></li>)}</ul>
      </section>
    </div>
  );
}
