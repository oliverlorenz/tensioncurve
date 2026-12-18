import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Jeder Bildschirm der Hauptwege, hell und dunkel (Issue #85, #94). Ernste und kritische Verstöße lassen den Test scheitern.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const screens: Record<string, (page: Page) => Promise<void>> = {
  Start: async () => {},
  Ergebnis: async (page) => {
    await button(page, 'Herz rast').click();
    await button(page, 'Fertig, das reicht').click();
  },
  'Sehr hoch': async (page) => {
    await button(page, 'Ich spüre gerade nichts').click();
    await button(page, 'Fertig').click();
  },
  'Weiß nicht': async (page) => {
    await button(page, 'Weiß nicht').click();
  },
  Einrichten: async (page) => {
    await button(page, 'Einrichten').click();
  },
  'Momente und Anruf': async (page) => {
    await button(page, 'Einrichten').click();
    await button(page, 'Momente und Anruf').click();
  },
  'Meine Zeichen': async (page) => {
    await button(page, 'Einrichten').click();
    await button(page, 'Meine Zeichen').click();
    await button(page, 'Los geht’s').click();
  },
  'Deine Daten': async (page) => {
    await button(page, 'Einrichten').click();
    await button(page, 'Deine Daten').click();
  },
};

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
    for (const [name, open] of Object.entries(screens)) {
      test(name, async ({ page }) => {
        await page.goto('/');
        await open(page);
        await expect(page.locator('main h1')).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      });
    }
  });
}
