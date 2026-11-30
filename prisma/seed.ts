import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });
type T3 = [string, string, string];

const vets: { name: string; role: T3; bio: T3; species: string[]; weekdays: number[] }[] = [
  { name: "Dr. Eva Janssens", role: ["Vet, dogs and cats", "Dierenarts, honden en katten", "Vétérinaire, chiens et chats"], bio: ["Twenty years of calm check-ups and gentle vaccinations.", "Twintig jaar rustige controles en zachte vaccinaties.", "Vingt ans de contrôles sereins et de vaccins en douceur."], species: ["DOG", "CAT"], weekdays: [1, 2, 3, 4, 5] },
  { name: "Dr. Tom Verlinden", role: ["Vet, surgery", "Dierenarts, chirurgie", "Vétérinaire, chirurgie"], bio: ["Soft-tissue surgery and orthopaedics for dogs and cats.", "Weke-delenchirurgie en orthopedie voor honden en katten.", "Chirurgie des tissus mous et orthopédie pour chiens et chats."], species: ["DOG", "CAT"], weekdays: [2, 4, 6] },
  { name: "Dr. Nora Willems", role: ["Vet, exotic pets", "Dierenarts, exoten", "Vétérinaire, NAC"], bio: ["Rabbits, birds and reptiles, one patient at a time.", "Konijnen, vogels en reptielen, één patiënt per keer.", "Lapins, oiseaux et reptiles, un patient à la fois."], species: ["RABBIT", "BIRD", "REPTILE"], weekdays: [3, 6] },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.message.deleteMany();
  await db.request.deleteMany();
  await db.vet.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@vetshow.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "reception@vetshow.demo", name: "Demo Receptionist", passwordHash: hash, role: "STAFF" } });
  const v: { id: string }[] = [];
  for (const x of vets) v.push(await db.vet.create({ data: { name: x.name, roleEn: x.role[0], roleNl: x.role[1], roleFr: x.role[2], bioEn: x.bio[0], bioNl: x.bio[1], bioFr: x.bio[2], species: x.species, weekdays: x.weekdays } }));

  const day = (n: number) => { const x = new Date(); x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() + n); while (x.getUTCDay() === 0) x.setUTCDate(x.getUTCDate() + 1); return x; };
  await db.request.create({ data: { owner: "Anna Verbeke", email: "anna@example.com", phone: "+32 470 12 34 56", petName: "Milo", species: "DOG", petBirth: day(-200), reason: "VACCINATION", vetId: v[0].id, day: day(6), part: "MORNING" } });
  await db.request.create({ data: { owner: "Bram Claes", email: "bram@example.com", phone: "+32 470 98 76 54", petName: "Tiny", species: "RABBIT", reason: "CHECKUP", day: day(9), part: "AFTERNOON", status: "CONTACTED", triage: "ROUTINE:1:ITCHING" } });
  console.log("Seeded.");
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
