import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { CareTools } from "./CareTools";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/care">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.careTitle, description: d.meta.careDesc, alternates: alternates(lang, "/care") };
}

export default async function Care({ params }: PageProps<"/[lang]/care">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-4xl md:text-5xl">{d.care.title}</h1>
      <p className="mt-3 text-lg text-muted">{d.care.lead}</p>
      <div className="mt-8"><CareTools lang={lang} t={d.care} sp={d.sp} sym={d.sym} adv={d.adv} vac={d.vac} emergency={d.emergency} st={d.cstate} /></div>
    </div>
  );
}
