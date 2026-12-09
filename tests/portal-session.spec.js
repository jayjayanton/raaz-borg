const { test, expect } = require('@playwright/test');

test('the fighter portal resets its editor when a different account signs in', async ({page}) => {
  // Exercise two local accounts and control when their profile reads complete.
  await page.route('**/vendor/supabase-2.49.8.js*', route => route.fulfill({
    contentType: 'text/javascript',
    body: `window.supabase = {createClient() {
      let current = 'first';
      return {
        auth: {onAuthStateChange(callback) {
          window.selectAccount = id => {
            current = id;
            callback('SIGNED_IN', {user: {id}});
          };
          callback('INITIAL_SESSION', {user: {id: current}});
        }},
        async rpc(name) {
          if (name === 'rb_my_language') return {data: 'en'};
          if (name === 'rb_my_acknowledgement') return {data: null};
          if (name !== 'rb_my_fighter_portal') throw Error(name);
          if (current === 'second') await new Promise(resolve => { window.finishProfile = resolve; });
          return {data: {username: current, application: {status:'submitted'}, messages: [],
            recent_fights: [], stats: {}, prior_record: {competed: 1, won: 1, lost: 0, drawn: 0}}};
        }
      };
    }};`
  }));
  await page.goto('/fighter-dashboard.html?lang=en');
  await expect(page.locator('#fighterDisplayName')).toHaveText('first');
  await page.locator('#portal-prior-edit-toggle').click();
  await page.locator('#edit-prior-competed').fill('9');
  await page.evaluate(() => window.selectAccount('second'));
  await expect(page.locator('#portal-loading')).toBeVisible();
  await expect(page.locator('#portal-content')).toBeHidden();
  await page.evaluate(() => window.finishProfile());
  await expect(page.locator('#fighterDisplayName')).toHaveText('second');
  await expect(page.locator('#portal-prior-form')).toBeHidden();
  await page.locator('#portal-prior-edit-toggle').click();
  await expect(page.locator('#edit-prior-competed')).toHaveValue('1');
});
