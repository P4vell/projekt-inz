import { expect, test } from "@playwright/test";
import { e2eHost, warsawDate } from "./fixtures/constants";

test("manual meeting with conflict → pick suggestion", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Adres e-mail").fill(e2eHost.email);
  await page.getByLabel("Hasło").fill(e2eHost.password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/bookings");
  await page.getByRole("button", { name: "Nowe spotkanie" }).click();
  const dialog = page.getByRole("dialog", { name: "Wybierz najlepszy termin" });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Tytuł spotkania").fill("Rozmowa z klientem");
  await dialog.getByLabel("Data").fill(warsawDate(1));
  await dialog.getByLabel("Godzina").fill("10:00");
  await dialog.getByLabel("Czas (min)").fill("60");

  await expect(dialog.getByText("Ten termin jest już zajęty przez inne spotkanie")).toBeVisible();
  await expect(dialog.getByText(e2eHost.existingMeeting)).toBeVisible();
  const create = dialog.getByRole("button", { name: "Utwórz spotkanie" });
  await expect(create).toBeDisabled();

  const suggestions = dialog.getByRole("group", { name: "Polecane terminy" }).getByRole("button");
  await expect(suggestions.first()).toBeVisible();
  await suggestions.first().click();
  await expect(dialog.getByLabel("Godzina")).not.toHaveValue("10:00");
  await expect(dialog.getByText("Ten termin jest już zajęty przez inne spotkanie")).toBeHidden();

  await dialog.getByLabel("Uczestnik").fill("Karolina Klient");
  await dialog.getByLabel("E-mail uczestnika").fill("karolina@example.com");
  await expect(create).toBeEnabled();
  await create.click();

  await expect(page.getByText("Spotkanie utworzone.")).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.goto("/app/bookings?q=Rozmowa");
  await expect(page.getByText("Rozmowa z klientem")).toBeVisible();
});
