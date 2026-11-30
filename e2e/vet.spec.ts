import { expect, test, type Browser, type Page } from "@playwright/test";
import { cleanup } from "./db";

const stamp = String(Date.now()).slice(-6);
const email = `owner-${stamp}@e2e.example`;

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await cleanup();
});

const login = async (page: Page, who: string) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(`${who}@vetshow.demo`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/admin$/);
};
const newPage = async (browser: Browser) => (await browser.newContext()).newPage();
const nextWeekday = (weekday: number, min: number) => {
  const d = new Date(Date.now() + min * 86_400_000);
  while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const fillOwner = async (page: Page, name: string, mail: string) => {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(mail);
  await page.getByLabel("Phone").fill("+32 470 12 34 56");
};

test("public site: languages, SEO files, structured data, open badge, emergency line and vets", async ({ page, request }) => {
  await page.goto("/nl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Is het dringend");
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("C'est urgent");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /*/appointment/thanks");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/en/care");
  expect(sitemap).not.toContain("/thanks");
  await page.goto("/en");
  expect(await page.locator('script[type="application/ld+json"]').first().textContent()).toContain("VeterinaryCare");
  await expect(page.getByTestId("open-badge")).toContainText(/Open now|Consultations closed now/);
  await expect(page.getByTestId("emergency-number")).toHaveText("+32 15 55 01 01");
  await expect(page.getByTestId("species")).toHaveCount(5);
  await page.goto("/en/team");
  await expect(page.getByTestId("vet")).toHaveCount(3);
});

test("the symptom check: emergencies, weights, species-specific signs and very young animals", async ({ page }) => {
  await page.goto("/en/care");
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "NONE");
  await page.getByTestId("sym-BREATHING").check();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "EMERGENCY");
  await expect(page.getByTestId("advice")).toContainText("+32 15 55 01 01");
  await page.getByTestId("sym-BREATHING").uncheck();
  await page.getByTestId("sym-VOMITING").check();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "VISIT");
  await page.getByTestId("sym-LETHARGY").check();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "SAME_DAY");
  await expect(page.getByRole("link", { name: "Request a visit" }).last()).toBeVisible();
  await page.getByTestId("sc-species").selectOption("CAT");
  await expect(page.getByTestId("sym-BLOAT")).toHaveCount(0); // a dog-only sign
  await page.getByTestId("sym-STRAINING").check();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "EMERGENCY");
  await page.getByTestId("sc-species").selectOption("RABBIT");
  await expect(page.getByTestId("sym-RABBIT_NOT_EATING")).toBeVisible();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "NONE"); // ticks were cleared with the species
  await page.getByTestId("sc-species").selectOption("DOG");
  await page.getByTestId("sym-DIARRHEA").check();
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "ROUTINE");
  await page.getByTestId("sc-birth").fill(daysAgo(70)); // ten weeks old
  await expect(page.getByTestId("advice")).toHaveAttribute("data-advice", "SAME_DAY"); // a puppy with diarrhoea is seen the same day
});

test("the vaccination plan follows the birth date and the last shot", async ({ page }) => {
  await page.goto("/en/care");
  await page.getByTestId("vp-birth").fill(daysAgo(100));
  await expect(page.getByTestId("vp-item")).toHaveCount(4);
  await expect(page.locator('[data-testid=vp-item][data-code="PUPPY_1"]')).toHaveAttribute("data-state", "OVERDUE");
  await expect(page.locator('[data-testid=vp-item][data-code="PUPPY_3"]')).toHaveAttribute("data-state", "UPCOMING");
  await page.getByTestId("vp-last").fill(daysAgo(40));
  await expect(page.locator('[data-testid=vp-item][data-code="PUPPY_1"]')).toHaveAttribute("data-state", "DONE");
  await expect(page.locator('[data-testid=vp-item][data-code="PUPPY_2"]')).toHaveAttribute("data-state", "OVERDUE");
  await page.getByTestId("vp-species").selectOption("CAT");
  await expect(page.locator('[data-testid=vp-item][data-code="KITTEN_1"]')).toBeVisible();
  await page.getByTestId("vp-species").selectOption("BIRD");
  await expect(page.getByTestId("vp-none")).toBeVisible();
  await page.getByTestId("vp-species").selectOption("DOG");
  await page.getByTestId("vp-birth").fill(daysAgo(900)); // a grown dog that had its shot last year
  await page.getByTestId("vp-last").fill(daysAgo(300));
  await expect(page.locator('[data-testid=vp-item][data-code="ANNUAL"]')).toHaveAttribute("data-state", "UPCOMING");
});

test("requesting a visit: the vets for the species, the vet's days, emergencies are not booked, one open request per pet", async ({ page, browser }) => {
  await page.goto("/en/appointment");
  await page.getByTestId("species-select").selectOption("RABBIT");
  await expect(page.getByTestId("vet-select").locator("option", { hasText: "Dr. Eva Janssens" })).toHaveCount(0); // she treats dogs and cats
  await page.getByTestId("vet-select").selectOption({ label: "Dr. Nora Willems (Wed Sat)" });
  await page.getByTestId("date").fill(nextWeekday(4, 10)); // a Thursday
  await expect(page.getByTestId("day-warning")).toBeVisible();
  await page.getByTestId("date").fill(nextWeekday(3, 10)); // a Wednesday
  await expect(page.getByTestId("day-warning")).toHaveCount(0);
  await page.getByLabel("Pet's name").fill(`E2E Thumper ${stamp}`);
  await fillOwner(page, `E2E Owner ${stamp}`, email);
  await page.getByTestId("appointment-submit").click();
  await expect(page).toHaveURL(/\/appointment\/thanks/);
  // the same pet while the request is open
  await page.goto("/en/appointment");
  await page.getByTestId("date").fill(nextWeekday(2, 11));
  await page.getByLabel("Pet's name").fill(`e2e thumper ${stamp}`);
  await fillOwner(page, `E2E Owner ${stamp}`, email.toUpperCase());
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("already an open request");
  // an emergency sign blocks the form, and the server refuses it even if the button is forced
  await page.goto("/en/appointment");
  await page.getByTestId("sym-BREATHING").check();
  await expect(page.getByTestId("emergency-block")).toBeVisible();
  await expect(page.getByTestId("appointment-submit")).toBeDisabled();
  await page.getByTestId("date").fill(nextWeekday(2, 12));
  await page.getByLabel("Pet's name").fill(`E2E Rex ${stamp}`);
  await fillOwner(page, `E2E Owner ${stamp}`, `rex-${stamp}@e2e.example`);
  await page.getByTestId("appointment-submit").evaluate((b: HTMLButtonElement) => { b.disabled = false; });
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("emergency");
  // a visit with a mild symptom is accepted and the symptom check is saved for reception
  await page.goto("/en/appointment");
  await page.getByTestId("sym-VOMITING").check();
  await page.getByTestId("sym-LETHARGY").check();
  await page.getByTestId("date").fill(nextWeekday(2, 12));
  await page.getByLabel("Pet's name").fill(`E2E Bella ${stamp}`);
  await fillOwner(page, `E2E Owner ${stamp}`, `bella-${stamp}@e2e.example`);
  await page.getByTestId("appointment-submit").click();
  await expect(page).toHaveURL(/\/appointment\/thanks/);
  // a bot is refused
  await page.goto("/en/appointment");
  await page.getByTestId("date").fill(nextWeekday(2, 12));
  await page.getByLabel("Pet's name").fill("E2E Spam");
  await fillOwner(page, "E2E Bot", `bot-${stamp}@e2e.example`);
  await page.evaluate(() => ((document.getElementById("website") as HTMLInputElement).value = "http://spam.example"));
  await page.getByTestId("appointment-submit").click();
  await expect(page.getByTestId("appointment-error")).toContainText("spam");
  // reception sees the symptom check and follows up
  const staff = await newPage(browser);
  await login(staff, "reception");
  await staff.goto("/en/admin/requests");
  const row = staff.getByTestId("request-row").filter({ hasText: `E2E Bella ${stamp}` });
  await expect(row.getByTestId("triage")).toContainText("See a vet today");
  await row.getByTestId("to-CONTACTED").click();
  await expect(staff.getByTestId("request-row").filter({ hasText: `E2E Bella ${stamp}` })).toHaveAttribute("data-status", "CONTACTED");
  await staff.getByTestId("request-row").filter({ hasText: `E2E Bella ${stamp}` }).getByTestId("to-BOOKED").click();
  await expect(staff.getByTestId("request-row").filter({ hasText: `E2E Bella ${stamp}` })).toHaveAttribute("data-status", "BOOKED");
});

test("the owner adds a vet; staff cannot; a message reaches the inbox", async ({ page, browser }) => {
  const desk = await newPage(browser);
  await login(desk, "reception");
  await desk.goto("/en/admin/vets");
  await expect(desk).toHaveURL(/forbidden=1/);

  await login(page, "owner");
  await page.goto("/en/admin/vets");
  await page.locator("#newvt-name").fill(`E2E Dr. Test ${stamp}`);
  for (const l of ["En", "Nl", "Fr"]) { await page.locator(`#newvt-role${l}`).fill("Vet"); await page.locator(`#newvt-bio${l}`).fill("Created by the e2e test"); }
  await page.locator("#newvt-sp-BIRD").check();
  await page.locator("#newvt-wd-6").check();
  await page.getByTestId("newvt-submit").click();
  await expect(page.locator(`[data-testid=vet-row][data-name="E2E Dr. Test ${stamp}"]`)).toHaveCount(1);
  const visitor = await newPage(browser);
  await visitor.goto("/en/team");
  const card = visitor.getByTestId("vet").filter({ hasText: `E2E Dr. Test ${stamp}` });
  await expect(card).toContainText("Bird");
  await expect(card).toContainText("Saturday");

  await visitor.goto("/en/contact");
  await visitor.getByLabel("Your name").fill(`E2E Asker ${stamp}`);
  await visitor.getByLabel("Email").fill(`asker-${stamp}@e2e.example`);
  await visitor.getByLabel("Topic").fill("Boarding");
  await visitor.getByLabel("Your message").fill("Do you offer boarding for dogs during the holidays?");
  await visitor.getByTestId("contact-submit").click();
  await expect(visitor).toHaveURL(/\/contact\/thanks/);
  await page.goto("/en/admin/messages");
  const msg = page.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` });
  await expect(msg).toHaveAttribute("data-handled", "0");
  await msg.getByTestId("toggle-message").click();
  await expect(page.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` })).toHaveAttribute("data-handled", "1");
});
