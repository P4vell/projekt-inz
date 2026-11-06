import { expect, test } from "@playwright/test";
import { e2eHost } from "./fixtures/constants";

test("invitee books → confirmation → cancel via link", async ({ page }) => {
  await page.goto(`/${e2eHost.slug}/${e2eHost.eventSlug}`);
  await expect(page.getByRole("heading", { name: e2eHost.eventName })).toBeVisible();

  const slots = page.locator('input[name="slot"]');
  if ((await slots.count()) === 0) {
    await page
      .getByRole("link", { name: /dostępne terminy/ })
      .first()
      .click();
  }
  await slots.first().check({ force: true });
  await page.getByRole("button", { name: /Dalej — podaj dane/ }).click();

  await page.getByLabel("Imię i nazwisko").fill("Paweł Gość");
  await page.getByLabel("Adres e-mail").fill("gosc@example.com");
  await page.getByRole("button", { name: "Potwierdź rezerwację" }).click();

  await expect(page).toHaveURL(/\/booking\/[^/?]+\?created=1/);
  await expect(page.getByRole("heading", { name: "Do zobaczenia!" })).toBeVisible();
  await expect(page.getByText("Potwierdzone")).toBeVisible();

  await page.getByRole("link", { name: "Anuluj spotkanie" }).click();
  await expect(page.getByRole("heading", { name: "Czy na pewno chcesz anulować?" })).toBeVisible();
  await page.getByLabel("Powód anulowania").fill("Zmiana planów");
  await page.getByRole("button", { name: "Anuluj spotkanie" }).click();

  await expect(page).toHaveURL(/\/booking\/cancelled/);
  await expect(page.getByRole("heading", { name: "Gotowe" })).toBeVisible();
});
