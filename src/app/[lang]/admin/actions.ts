"use server";

import { STAFF, on, run, str } from "@/lib/admin-run";
import { createVet, setRequestStatus, updateVet } from "@/lib/vet";
import type { RequestStatus } from "@/lib/rules";
import { AppError } from "@/lib/svc";

export async function requestStatusAction(lang: string, id: string, fd: FormData) {
  const to = str(fd, "to") as RequestStatus;
  await run(lang, "/requests", STAFF, (a) => (["CONTACTED", "BOOKED", "DECLINED"].includes(to) ? setRequestStatus(id, to, a) : Promise.reject(new AppError("INVALID"))));
}

const vetFields = (fd: FormData) => ({
  name: str(fd, "name"), roleEn: str(fd, "roleEn"), roleNl: str(fd, "roleNl"), roleFr: str(fd, "roleFr"), bioEn: str(fd, "bioEn"), bioNl: str(fd, "bioNl"), bioFr: str(fd, "bioFr"),
  species: ["DOG", "CAT", "RABBIT", "BIRD", "REPTILE"].filter((s) => on(fd, `sp-${s}`)), weekdays: [1, 2, 3, 4, 5, 6].filter((w) => on(fd, `wd-${w}`)), active: on(fd, "active"),
});
export async function createVetAction(lang: string, fd: FormData) {
  await run(lang, "/vets", ["OWNER"], (a) => createVet(vetFields(fd), a));
}
export async function updateVetAction(lang: string, id: string, fd: FormData) {
  await run(lang, "/vets", ["OWNER"], (a) => updateVet(id, vetFields(fd), a));
}
