const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { LeavePage } = require('../pages/LeavePage');

test.describe('OrangeHRM Leave Management E2E @smoke', () => {
  test('should login, apply leave, and verify entry in My Leave list', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const leavePage = new LeavePage(page);

    const username = process.env.OHRM_USER || 'Admin';
    const password = process.env.OHRM_PASS || 'admin123';
    const comment = `Medical appointment - Playwright JS ${Date.now().toString().slice(-4)}`;
    const candidateDates = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29'];

    await loginPage.goto();
    await loginPage.login(username, password);
    await leavePage.openApplyLeave('CAN - Personal');

    let submitted = false;
    for (const date of candidateDates) {
      await leavePage.applyLeave({
        leaveType: 'CAN - Personal',
        fromDate: date,
        toDate: date,
        comment,
      });

      const overlapWarning = page.getByText(/Overlapping Leave Request/i);
      const toastVisible = await leavePage.toastMessage.waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
      if (toastVisible && /Success/i.test(await leavePage.toastMessage.innerText())) {
        submitted = true;
        break;
      }
      if (await overlapWarning.isVisible().catch(() => false)) {
        await leavePage.applyTab.click();
        await leavePage.waitForLoader();
        continue;
      }
    }

    expect(submitted, 'Expected leave application to succeed on an available date').toBeTruthy();
    await leavePage.verifyLeaveInMyLeaveList(comment);
  });

  test('should show validation error when Apply is clicked without Leave Type', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const leavePage = new LeavePage(page);

    await loginPage.goto();
    await loginPage.login(process.env.OHRM_USER || 'Admin', process.env.OHRM_PASS || 'admin123');

    await leavePage.openApplyLeave('CAN - Personal');
    await leavePage.waitForLoader();
    await leavePage.applyButton.click();
    await expect(page.getByText('Required').first()).toBeVisible();
  });
});
