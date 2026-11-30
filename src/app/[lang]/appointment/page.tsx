import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { AppointmentForm } from "./AppointmentForm";
import { activeVets } from "@/lib/vet";
import { alternates } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/appointment">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.appointmentTitle, description: d.meta.appointmentDesc, alternates: alternates(lang, "/appointment") };
}

export default async function Appointment({ params }: PageProps<"/[lang]/appointment">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const vets = await activeVets();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl md:text-5xl">{d.ap.title}</h1>
      <p className="mt-3 text-lg text-muted">{d.ap.lead}</p>
      <div className="mt-8">
        <AppointmentForm lang={lang} t={d.ap} errors={d.aperr} sp={d.sp} reason={d.reason} sym={d.sym} dayNames={d.day} emergencyNumber={d.emergency.number} vets={vets.map((v) => ({ id: v.id, name: v.name, species: v.species, weekdays: v.weekdays }))} />
      </div>
    </div>
  );
}
