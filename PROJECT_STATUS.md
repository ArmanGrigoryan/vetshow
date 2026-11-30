# PROJECT_STATUS – 033 Pootjes (Veterinary Clinic Showcase)

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/vetshow (branch `main`)
- Live demo: https://vetshow.vercel.app (Vercel Hobby + Neon free Postgres)
- Demo logins (fake, password `demo1234`): `owner@vetshow.demo`, `reception@vetshow.demo`

## Architecture
Vet (species and weekdays) / Request (pet, reason, stored symptom check) plus the shell (User, Message, ActivityLog). Pure rules in `src/lib/rules.ts` (Brussels clock, Easter and Belgian holidays, opening hours and next opening, vaccination plan with month arithmetic, symptom triage with species-specific signs and a young-animal rule, requestable days, status moves), shared by the server and the browser tools; `src/lib/vet.ts` is the service layer. Database: CHECKs on species, reasons, part of day and vet weekdays, and a partial unique index (one open request per owner and pet).

## Verified (actually run)
- `npx vitest run`: 23 passed (14 rules: open hours at boundaries incl. Saturday and holidays; vaccination plan for dog, cat and rabbit incl. overdue, last-shot matching, yearly reminders and month arithmetic; triage for every emergency sign, species filtering, weights and the young-animal rule; requestable days; moves; 9 integration: good and refused requests, emergencies refused and nothing stored, day rules, vets and species (incl. a species nobody treats), daily limit, one open request per pet with 3 simultaneous → 1, status moves, vet validation).
- Playwright e2e locally: 5 passed (EN/NL/FR, SEO, JSON-LD, open badge, emergency number, species and vets; symptom check incl. emergency advice with the number, weights, species change clearing ticks, dog-only and cat-only signs, a puppy rule; vaccination plan states for several birth and last-shot dates and species; request flow with the species' vets, vet day warning, duplicate pet refusal, emergency block with the button forced open and server refusal, stored symptom check seen by reception, spam; owner adds a vet, staff blocked, message inbox).
- Playwright e2e against the production URL: 5 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma e2e` clean; `node scripts/check-i18n.mjs` ok (226 keys per language). axe-core: 0 violations on /en /nl /fr, care, team, appointment, contact, login, privacy.

## Known limitations
- A visit is a request (no live agenda); no emails or SMS; fictional advice and vaccine schedule; no pet records.
- Lighthouse not run. Demo and production share one Neon database; `npx prisma db seed` resets it (dates relative to the day it runs).
