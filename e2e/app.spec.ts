import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(heading(page, 'Im Körper')).toBeVisible();
});

test('Zeichen antippen führt zum Ergebnis, Zurück wieder zur Auswahl', async ({ page }) => {
  await button(page, 'Herz rast').click();
  await button(page, 'Fertig, das reicht').click();
  await expect(heading(page, 'Deine Anspannung')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Herz rast' })).toBeVisible();
  await button(page, 'Zurück').click();
  await expect(button(page, 'Herz rast')).toHaveAttribute('aria-pressed', 'true');
});

test('korrigiertes Level erst mit „Speichern“ übernehmen, danach von vorn (Issue #134)', async ({ page }) => {
  await button(page, 'Herz rast').click();
  await button(page, 'Fertig, das reicht').click();
  await expect(button(page, 'Speichern')).toHaveCount(0);
  await page.locator('button.level', { has: page.locator('strong', { hasText: /^2$/ }) }).click();
  await button(page, 'Speichern').click();
  await expect(heading(page, 'Gespeichert')).toBeVisible();
  await expect(heading(page, 'Im Körper')).toBeVisible({ timeout: 5000 });
});

test('„Weiß nicht“ ist eine erlaubte Antwort', async ({ page }) => {
  await button(page, 'Weiß nicht').click();
  await expect(heading(page, 'Das lässt sich gerade nicht greifen.')).toBeVisible();
  await button(page, 'Zurück').click();
  await expect(heading(page, 'Im Körper')).toBeVisible();
});

test('eigene Momente dienen als Gegenprobe', async ({ page }) => {
  await button(page, 'Einrichten').click();
  await button(page, 'Momente und Anruf').click();
  await page.getByLabel('Da war ich ruhig').fill('Sonntag am See');
  await page.getByLabel('Da war ich angespannt').fill('Streit im Büro');
  await page.getByLabel('Viel, aber noch machbar').fill('Umzug letzten Sommer');
  await button(page, 'Speichern').click();
  await button(page, 'Herz rast').click();
  await button(page, 'Fertig, das reicht').click();
  await expect(page.getByText('Fühlt es sich an wie hier?')).toBeVisible();
  await button(page, 'Ungefähr so').click();
  await expect(heading(page, 'Deine Anspannung')).toBeVisible();
});

test('Einrichtung der Zeichen bis zum Speichern', async ({ page }) => {
  await button(page, 'Einrichten').click();
  await button(page, 'Meine Zeichen').click();
  await button(page, 'Los geht’s').click();
  for (let i = 0; i < 5; i++) await button(page, 'Weiter').click();
  await button(page, 'Fertig und speichern').click();
  await expect(heading(page, 'Im Körper')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tensioncurve.signs'))).not.toBeNull();
});

test('„Alles löschen“ entfernt alles von diesem Gerät', async ({ page }) => {
  await button(page, 'Einrichten').click();
  await button(page, 'Momente und Anruf').click();
  await page.getByLabel('Da war ich ruhig').fill('Sonntag am See');
  await button(page, 'Speichern').click();
  await button(page, 'Einrichten').click();
  await button(page, 'Deine Daten').click();
  await button(page, 'Alles löschen').click();
  await button(page, 'Ja, löschen').click();
  await expect(heading(page, 'Alles gelöscht.')).toBeVisible();
  const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tensioncurve.')));
  expect(left).toEqual([]);
});

test('startet nach dem ersten Besuch auch ohne Netz', async ({ page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, 'Im Körper')).toBeVisible();
});
