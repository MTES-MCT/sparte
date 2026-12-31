import { expect, test, type Page } from '@playwright/test';

/**
 * Parcours au clavier des composants communs (RGAA 7.1, 7.3, 10.11, 12.7, 12.8, 13.9).
 *
 * Lecture seule, sans compte, sur le même territoire que rapport-utilisateur.spec.ts.
 */

const territoire = process.env.E2E_TERRITOIRE_URL ?? '/diagnostic/commune/69123-lyon';

const titrePrincipal = (page: Page) => page.locator('#contenu').getByRole('heading', { level: 1 });

const ouvrir = async (page: Page, url: string) => {
    await page.goto(url);
    const refuser = page.getByRole('button', { name: 'Tout refuser' });
    // bandeau de consentement : présent au premier affichage seulement
    await refuser.waitFor({ timeout: 5000 }).then(() => refuser.click()).catch(() => undefined);
    await expect(titrePrincipal(page)).toBeVisible({ timeout: 60 * 1000 });
};

test.describe('Accessibilité : parcours au clavier', () => {
    test("le lien d'évitement est le premier élément atteint et mène au contenu", async ({ page }) => {
        await ouvrir(page, '/plan-du-site');
        await page.reload();
        await page.keyboard.press('Tab');
        const lien = page.getByRole('link', { name: 'Contenu', exact: true });
        await expect(lien).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#contenu$/);
    });

    test("un panneau d'explication prend le focus, se ferme avec Échap et rend le focus", async ({ page }) => {
        await ouvrir(page, `${territoire}/friches`);
        const declencheur = page.getByRole('button', { name: 'Définition', exact: true });
        await declencheur.focus();
        await page.keyboard.press('Enter');

        const panneau = page.getByRole('dialog', { name: 'Définition' });
        await expect(panneau).toBeVisible();
        await expect(panneau.getByRole('button', { name: 'Fermer' })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        expect(await panneau.evaluate((element) => element.contains(document.activeElement))).toBe(true);

        await page.keyboard.press('Escape');
        await expect(panneau).toBeHidden();
        await expect(declencheur).toBeFocused();
    });

    test('le tableau des friches se trie au clavier et indique le sens du tri', async ({ page }) => {
        await ouvrir(page, `${territoire}/friches`);
        const entete = page.getByRole('columnheader', { name: /Trier par nom/ });
        const tri = entete.getByRole('button', { name: 'Trier par nom' });
        await tri.focus();
        await page.keyboard.press('Enter');
        await expect(entete).toHaveAttribute('aria-sort', 'ascending');
        await page.keyboard.press('Enter');
        await expect(entete).toHaveAttribute('aria-sort', 'descending');
        await expect(tri).toBeFocused();
    });

    test('changer de page place le focus sur le titre et nomme la page et le territoire', async ({ page }) => {
        await ouvrir(page, territoire);
        await page.getByRole('navigation').getByRole('link', { name: 'Friches', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(titrePrincipal(page)).toHaveText('Friches');
        await expect(titrePrincipal(page)).toBeFocused();
        await expect(page).toHaveTitle(/^Friches - .+ \| Mon Diagnostic Artificialisation$/);
    });

    test('replier le menu du diagnostic garde le focus et retire ses liens du parcours', async ({ page }) => {
        await ouvrir(page, territoire);
        await page.getByRole('button', { name: 'Fermer la barre latérale' }).focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('button', { name: 'Ouvrir la barre latérale' })).toBeFocused();
        await expect(page.locator('#menu-diagnostic a').first()).toBeHidden();
    });
});

test.describe('Accessibilité : écran de 320 px', () => {
    test.use({ viewport: { width: 320, height: 800 } });

    test("le menu de l'en-tête s'ouvre et se ferme au clavier", async ({ page }) => {
        await ouvrir(page, territoire);
        const menu = page.getByRole('banner').getByRole('button', { name: 'Menu' });
        await menu.focus();
        await page.keyboard.press('Enter');
        const fenetre = page.getByRole('dialog', { name: 'Menu' });
        await expect(fenetre).toBeVisible();
        expect(await fenetre.evaluate((element) => element.contains(document.activeElement))).toBe(true);
        await page.keyboard.press('Escape');
        await expect(fenetre).toBeHidden();
        await expect(menu).toBeFocused();
    });

    test('le menu du diagnostic prend le focus, se ferme avec Échap et rend le focus', async ({ page }) => {
        await ouvrir(page, territoire);
        await page.getByRole('button', { name: 'Ouvrir la barre latérale' }).focus();
        await page.keyboard.press('Enter');
        const menu = page.getByRole('dialog', { name: 'Menu du diagnostic' });
        await expect(menu.getByRole('button', { name: 'Fermer la barre latérale' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(page.getByRole('button', { name: 'Ouvrir la barre latérale' })).toBeFocused();
    });

    for (const chemin of ['', '/consommation', '/artificialisation', '/friches', '/trajectoires', '/vacance-des-logements']) {
        test(`aucun défilement horizontal : ${chemin || '/synthèse'}`, async ({ page }) => {
            await ouvrir(page, `${territoire}${chemin}`);
            await page.waitForTimeout(3000);
            const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
            expect(largeur).toBeLessThanOrEqual(320);
        });
    }
});
