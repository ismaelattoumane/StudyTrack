import { test, expect } from '@playwright/test'

// Chaque test part d'un contexte neuf : base IndexedDB vide.

const ROUTES = ['/', '/subjects', '/revisions', '/statistics', '/objectives', '/bac', '/bulletin', '/planning', '/settings', '/search?q=maths']

test.describe('affichage', () => {
  for (const route of ROUTES) {
    test(`${route} s'affiche sans débordement horizontal`, async ({ page }) => {
      await page.goto(route)
      await expect(page.locator('main h1, main h2').first()).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})

test('matière : création puis apparition dans la liste', async ({ page }) => {
  await page.goto('/subjects')
  await page.getByRole('button', { name: 'Ajouter une matière' }).first().click()
  await page.getByLabel('Nom').fill('Mathématiques')
  await page.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByText('Mathématiques').first()).toBeVisible()
})

test('bac : la moyenne provisoire se calcule avec les épreuves anticipées', async ({ page }) => {
  await page.goto('/bac')
  await page.getByLabel(/Français écrit \(coef\. 5\)/).fill('14')
  await page.getByLabel(/Français oral \(coef\. 5\)/).fill('16')
  await expect(page.getByText('15,00').first()).toBeVisible()
  await expect(page.getByText('Bien').first()).toBeVisible()
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Bac enregistré.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel(/Français écrit \(coef\. 5\)/)).toHaveValue('14')
})

test('bac : une note invalide bloque l’enregistrement', async ({ page }) => {
  await page.goto('/bac')
  await page.getByLabel(/Français écrit \(coef\. 5\)/).fill('25')
  await expect(page.getByText('Entrez une note entre 0 et 20').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
})

test('planning : un cours de l’emploi du temps est enregistré', async ({ page }) => {
  await page.goto('/planning')
  await page.getByRole('tab', { name: 'Emploi du temps' }).click()
  await page.getByLabel('Cours ou activité').fill('Maths')
  await page.getByLabel('Lundi').first().check()
  await page.getByRole('button', { name: 'Ajouter au planning' }).click()
  await expect(page.getByText(/Maths/).first()).toBeVisible()
})

test.describe('mobile', () => {
  test.skip(({ isMobile }) => !isMobile, 'barre basse visible seulement sur téléphone')
  test('la barre de navigation basse est visible', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'Navigation rapide' })).toBeVisible()
  })
})
