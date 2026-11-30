import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Thanks({ params }: PageProps<"/[lang]/appointment/thanks">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-4xl md:text-5xl">{d.ap.thanksTitle}</h1>
      <p className="mt-4 text-lg" data-testid="thanks-text">{d.ap.thanksText}</p>
      <Link href={`/${lang}`} className="btn mt-8">{d.errors.home}</Link>
    </div>
  );
}
