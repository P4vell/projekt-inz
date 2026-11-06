import { expect, test } from "@playwright/test";

test("registration → onboarding → create event type", async ({ page }) => {
  const suffix = Date.now().toString(36);
  await page.goto("/register");
  await page.getByLabel("Imię i nazwisko").fill("Marta Testowa");
  await page.getByLabel("Adres e-mail").fill(`marta-${suffix}@slotly.test`);
  await page.getByLabel("Hasło", { exact: true }).fill("Bezpieczne!2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Utwórz konto" }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByRole("heading", { name: "Stwórz swój profil" })).toBeVisible();
  const slug = page.getByLabel("Twój publiczny adres");
  await slug.fill(`marta-${suffix}`);
  await expect(page.getByText("Adres jest dostępny")).toBeVisible();
  await page.getByRole("button", { name: "Dalej" }).click();

  await expect(page).toHaveURL(/step=2/);
  await page.getByRole("button", { name: /Pomiń ten krok|Dalej/ }).click();

  await expect(page).toHaveURL(/step=3/);
  await page.getByRole("button", { name: "Dalej" }).click();

  await expect(page).toHaveURL(/step=4/);
  await page.getByRole("button", { name: "Zakończ konfigurację" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Twój plan na dziś" })).toBeVisible();

  await page.goto("/app/event-types/new");
  await page.getByLabel("Nazwa").fill("Spotkanie wprowadzające");
  await page.getByRole("button", { name: "Utwórz typ wydarzenia" }).click();

  await expect(page).toHaveURL(/\/app\/event-types\?saved=created|\/app\/event-types$/);
  await expect(page.getByText("Spotkanie wprowadzające")).toBeVisible();
});
