import type { Role } from "@/lib/session";

/** The one project-specific file of the shell: brand, public navigation and the admin menu per role. */
export const brand = { name: "Pootjes", initial: "P", tagline: "Veterinary clinic · Leuven" };

export const publicNav: { path: string; key: string }[] = [
  { path: "/care", key: "care" },
  { path: "/team", key: "team" },
  { path: "/appointment", key: "appointment" },
  { path: "/contact", key: "contact" },
];

export function adminItems(role: Role): [string, string][] {
  const base: [string, string][] = [["", "dashboard"], ["/requests", "requests"], ["/messages", "messages"]];
  if (role === "OWNER") return [...base, ["/vets", "vets"], ["/activity", "activity"]];
  return base;
}
