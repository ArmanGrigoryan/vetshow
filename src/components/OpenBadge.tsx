import type { Dictionary } from "@/app/[lang]/dictionaries";
import { brusselsClock, dayKey, openStatus } from "@/lib/rules";
import type { Lang } from "@/lib/site";

const time = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** "Open now until 12:00" or "Consultations closed now · Opens tomorrow at 08:00": computed on the server from the hours and the Belgian holidays. */
export function OpenBadge({ lang, d }: { lang: Lang; d: Dictionary }) {
  const now = new Date();
  const s = openStatus(now);
  const o = d.open;
  let text: string;
  if (s.open) text = `${o.now} ${o.until.replace("{time}", time(s.closesAtMinute!))}`;
  else if (!s.next) text = o.closed;
  else {
    const today = brusselsClock(now).day;
    const when = dayKey(s.next.day) === dayKey(today)
      ? o.today.replace("{time}", time(s.next.minute))
      : o.on.replace("{day}", new Intl.DateTimeFormat(`${lang}-BE`, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(s.next.day)).replace("{time}", time(s.next.minute));
    text = `${o.closed} · ${o.next.replace("{when}", when)}`;
  }
  return <p className="badge" data-testid="open-badge" data-open={s.open ? "1" : "0"}><span className={`dot ${s.open ? "dot-open" : "dot-closed"}`} aria-hidden />{text}</p>;
}
