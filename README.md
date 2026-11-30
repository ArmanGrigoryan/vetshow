# Pootjes – veterinary clinic in Leuven

A demo veterinary clinic site that helps an owner decide: is it an emergency, when are the next vaccinations due, and which vet treats my animal on which day. Emergencies are never booked online; everything else becomes a visit request.

All vets, advice and schedules are fictional and no substitute for real veterinary advice. No emails are sent and the emergency number is not real.

## Features

**Public site (EN / NL / FR)**
- **Open now?** A badge computed from the consultation hours (Brussels time) and Belgian public holidays, plus the 24-hour emergency line.
- **Symptom check:** pick the species (and optionally the birth date) and tick what you notice. Emergency signs (breathing, collapse, seizure, heavy bleeding, poison, trauma, a hard swollen belly in dogs, a cat straining to pee, a rabbit not eating for 12 hours) say "call now"; otherwise the advice scales with the total weight: same day, book a visit, mention it at the next routine visit. Very young animals with vomiting or diarrhoea are seen the same day at the latest. Signs that do not fit the species are ignored.
- **Vaccination plan:** from the birth date (and the date of the last shot) for dogs, cats and rabbits: the series by age, the one-year booster and the yearly reminder, each marked done, overdue or coming up.
- Vets with the species they treat and their working days. **Request a visit:** species, pet, reason, optional symptoms, a vet (only vets for that species), a day and morning/afternoon. Contact form (honeypot, limits). The sitemap lists public pages only.

**Staff area (`/{lang}/admin`, roles OWNER and STAFF = receptionist)**
- Dashboard: new, contacted and booked requests, active vets.
- Requests with the stored symptom check: mark contacted → booked, or decline. Messages inbox.
- Owner only: vets (species, working days, active) and the activity log.

## Rules (tested)
- Consultation hours: Monday to Friday 08:00–12:00 and 13:00–19:00, Saturday 09:00–16:00, closed on Sundays and Belgian public holidays (Easter Monday, Ascension and Whit Monday from the Easter calculation).
- Vaccination plan (fictional demo schedule): dog 8/12/16 weeks, cat 9/12 weeks, rabbit 8 weeks, booster at 52 weeks, then 12 months after the last shot (month arithmetic that never spills into the next month). Shots due up to a week after the last shot count as done.
- Visit requests: tomorrow to 45 days ahead, not Sundays or holidays; the day must suit the chosen vet (or at least one vet who treats that species); a vet must treat the species; the symptom check is repeated on the server and an emergency is refused; one open request per owner and pet (partial unique index: 3 simultaneous requests → 1 row); 3 requests per email per day. Database CHECKs keep species, reasons and weekdays valid.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js v5 · Zod · Vitest · Playwright. Shared shell (`src/lib/common.ts`, `svc.ts`, `admin-run.ts`, contact form, messages inbox) plus the clinic domain in `src/lib/rules.ts` (pure, also used in the browser) and `vet.ts` (service). Dictionaries are generated from `scripts/dictionary.py`.

## Run locally
```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy
npx prisma db seed          # demo data; also resets it (dates relative to today)
npm run dev
```
Demo logins (fake, password `demo1234`): `owner@vetshow.demo`, `reception@vetshow.demo`.

## Tests
```bash
npx vitest run              # 14 rule unit tests + 9 integration tests (use the configured database)
npm run build && npx playwright test
BASE_URL=https://your-deployment.vercel.app npx playwright test
node scripts/check-i18n.mjs
```

## Deploy
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL`.

## Limitations
A visit is a request that reception confirms; no emails or SMS; the advice and vaccine schedule are a fictional demo rule set; no pet records or microchip data.
