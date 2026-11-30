import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { AutoRefresh } from "@/components/AutoRefresh";
import { stats } from "@/lib/vet";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;
  const s = await stats();
  const cards: [string, number, string][] = [
    [t.new, s.requests.NEW ?? 0, "stat-new"], [t.contacted, s.requests.CONTACTED ?? 0, "stat-contacted"], [t.booked, s.requests.BOOKED ?? 0, "stat-booked"], [t.vets, s.vets, "stat-vets"],
  ];
  return (
    <div>
      <AutoRefresh seconds={20} />
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      {sp.forbidden && <p className="err mt-3" role="alert">{d.admin.forbidden}</p>}
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, id]) => <div key={id} className="card !p-4"><dt className="text-xs font-bold uppercase tracking-wider text-muted">{label}</dt><dd className="big-num mt-1" data-testid={id}>{value}</dd></div>)}
      </dl>
    </div>
  );
}
