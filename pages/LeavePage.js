const { expect } = require('@playwright/test');

class LeavePage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.leaveMenu = page.getByRole('link', { name: 'Leave' });
    this.applyTab = page.getByRole('link', { name: 'Apply' });
    this.myLeaveTab = page.getByRole('link', { name: 'My Leave' });

    this.formLoader = page.locator('.oxd-form-loader');
    this.noBalanceText = page.getByText('No Leave Types with Leave Balance');
    this.leaveTypeDropdown = page.locator('.oxd-select-text').first();
    this.fromDateInput = page.locator('label:has-text("From Date")').locator('..').locator('..').locator('input');
    this.toDateInput = page.locator('label:has-text("To Date")').locator('..').locator('..').locator('input');
    this.commentsBox = page.locator('textarea');
    this.applyButton = page.getByRole('button', { name: 'Apply' });
    this.toastMessage = page.locator('.oxd-toast');
    this.leaveTableBody = page.locator('.oxd-table-body');
    this.leaveTableRows = page.locator('.oxd-table-body .oxd-table-row');
  }

  async waitForLoader() {
    const loaders = await this.formLoader.all();
    for (const loader of loaders) {
      await loader.waitFor({ state: 'hidden', timeout: 25000 }).catch(() => {});
    }
  }

  async formatDateForInput(isoDate) {
    const placeholder = ((await this.fromDateInput.getAttribute('placeholder')) || '').toLowerCase();
    const [yyyy, mm, dd] = isoDate.split('-');
    return placeholder.includes('dd-mm') ? `${yyyy}-${dd}-${mm}` : isoDate;
  }

  async ensureLeaveEntitlement(leaveTypeText = 'CAN - Personal') {
    await this.leaveTypeDropdown.or(this.noBalanceText).waitFor({ timeout: 25000 });
    if (!(await this.noBalanceText.isVisible().catch(() => false))) {
      return;
    }

    const employeeName = (await this.page.locator('.oxd-userdropdown-name').innerText()).trim();
    const hint = employeeName.split(/\s+/)[0];

    await this.page.getByText('Entitlements', { exact: true }).click();
    await this.page.getByRole('menuitem', { name: 'Add Entitlements' }).click();
    await this.waitForLoader();

    await this.page.getByPlaceholder('Type for hints...').fill(hint);
    const suggestion = this.page.locator('.oxd-autocomplete-option').filter({ hasNotText: 'Searching' }).first();
    await suggestion.waitFor({ state: 'visible', timeout: 15000 });
    await suggestion.click();

    await this.page.locator('.oxd-select-text').first().click();
    const targetOpt = this.page.getByRole('option', { name: leaveTypeText });
    if (await targetOpt.isVisible().catch(() => false)) {
      await targetOpt.click();
    } else {
      await this.page.locator('.oxd-select-option').nth(1).click();
    }

    await this.page.locator('input.oxd-input').last().fill('15');
    await this.page.getByRole('button', { name: 'Save' }).click();

    const confirmBtn = this.page.getByRole('button', { name: 'Confirm' });
    const confirmVisible = await confirmBtn.waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
    if (confirmVisible) {
      await confirmBtn.click();
    }

    await expect(this.toastMessage.first()).toBeVisible({ timeout: 20000 });
    await this.waitForLoader();
    await this.applyTab.click();
    await this.waitForLoader();
  }

  async openApplyLeave(defaultLeaveType = 'CAN - Personal') {
    await this.leaveMenu.click();
    await this.applyTab.click();
    await expect(this.page.getByRole('heading', { name: 'Apply Leave' })).toBeVisible({ timeout: 25000 });
    await this.waitForLoader();
    await this.ensureLeaveEntitlement(defaultLeaveType);
    await expect(this.leaveTypeDropdown).toBeVisible({ timeout: 20000 });
  }

  async selectLeaveType(leaveTypeText) {
    await this.waitForLoader();
    await this.leaveTypeDropdown.click();
    const option = this.page.getByRole('option', { name: leaveTypeText });
    const optVisible = await option.waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false);
    if (optVisible) {
      await option.click();
    } else {
      await this.page.locator('.oxd-select-option').nth(1).click();
    }
    await this.waitForLoader();
  }

  async fillDate(inputLocator, isoDate) {
    const formatted = await this.formatDateForInput(isoDate);
    await inputLocator.click();
    await inputLocator.press('Control+a');
    await inputLocator.fill(formatted);
    await inputLocator.press('Tab');
    await this.waitForLoader();
  }

  async applyLeave({ leaveType, fromDate, toDate, comment }) {
    await this.selectLeaveType(leaveType);
    await this.fillDate(this.fromDateInput, fromDate);
    await this.fillDate(this.toDateInput, toDate);
    if (comment) {
      await this.commentsBox.fill(comment);
    }
    await this.waitForLoader();
    await this.applyButton.click();
  }

  async expectSuccessToast() {
    await expect(this.toastMessage).toBeVisible({ timeout: 20000 });
    await expect(this.toastMessage).toContainText(/Success/i);
  }

  async verifyLeaveInMyLeaveList(expectedCommentOrStatus) {
    await this.myLeaveTab.click();
    await this.waitForLoader();
    await expect(this.leaveTableRows.first()).toBeVisible({ timeout: 20000 });
    await expect(this.leaveTableBody).toContainText(expectedCommentOrStatus);
  }
}

module.exports = { LeavePage };
