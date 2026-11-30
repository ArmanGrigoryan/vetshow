"use server";

import { redirect } from "next/navigation";
import { requestVisit } from "@/lib/vet";
import { asLocale } from "@/lib/common";
import { AppError } from "@/lib/svc";

export type AppointmentState = { error?: string } | null;

/** The symptom check is repeated on the server: an emergency is never booked online, whatever the browser did. */
export async function appointmentAction(lang: string, _prev: AppointmentState, fd: FormData): Promise<AppointmentState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const l = asLocale(lang);
  try {
    await requestVisit({
      species: s("species"), petName: s("petName"), petBirth: s("petBirth") || undefined, reason: s("reason"), symptoms: fd.getAll("symptoms").map(String), vetId: s("vetId") || undefined,
      date: s("date"), part: s("part"), note: s("note"), owner: s("owner"), email: s("email"), phone: s("phone"), locale: l, website: s("website"),
    });
  } catch (e) {
    if (e instanceof AppError) return { error: e.code };
    throw e;
  }
  redirect(`/${l}/appointment/thanks`);
}
