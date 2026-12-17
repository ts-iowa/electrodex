import type { Page } from '@playwright/test';

/**
 * Open a menu of the station's menu bar and, if given, one of its submenus (by the item's name),
 * so the caller can pick an item from it.
 */
export async function openMenu(page: Page, title: string, submenu?: string) {
  await page.getByRole('menubar').getByRole('menuitem', { name: title, exact: true }).click();
  if (submenu) await page.getByRole('menu', { name: title, exact: true }).getByRole('menuitem', { name: submenu }).click();
}
