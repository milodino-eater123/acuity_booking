import config from './config.js';
import { chromium } from "playwright";


(async () => {
  const browser = await chromium.launch({
    headless: false
  });
  const page = await browser.newPage();
  await page.goto(config.acuityUrl);

  while (true) {
  const activeDays = page.locator('button.activeday');
  for (let i = 0; i < await activeDays.count(); i++) {
    const date_string = await activeDays
        .nth(i)
        .locator('abbr')
        .getAttribute('aria-label');
    if (!isValidDate(date_string)) {
      continue;
    }
    const day = activeDays.nth(i);
    await day.click();

    await page.locator('button.time-selection').first().waitFor({
      state: 'visible',
      timeout: 5000
          });
    const timeSlots = page.locator('button.time-selection');
    console.log('Found time slots:', await timeSlots.count());
    for (let j = 0; j < await timeSlots.count(); j++) {
      const timeSlot = timeSlots.nth(j);
      await timeSlot.click();
      await fillForm(page);
      await page.locator('.css-eyodod').click();
      await page.getByRole('button', { name: 'Confirm Appointment' }).click();

      const success = await isBookingSuccessful(page);
      if (success) {
        console.log('Booking succeeded');
        return;} 
      else {
        console.log('Booking failed');}
      await page.getByRole('button', { name: 'Return to Date & Time' }).click();}


    };
    await new Promise(resolve => setTimeout(resolve, 6000));
    await page.reload();
}

})();


async function isBookingSuccessful(page) {
  const confirmation = page.getByText('your appointment is confirmed!');

  try {
    await confirmation.waitFor({ 
        state: 'visible',
        timeout: 3000, });
    return true;
  } catch {
    return false;
  }
}

async function fillForm(page) {
  await page.getByRole('textbox', { name: 'First name *' }).fill(config.firstName);
  await page.getByRole('textbox', { name: 'Last name *' }).fill(config.lastName);
  await page.getByRole('textbox', { name: 'Phone*' }).fill(config.phone);
  await page.getByRole('textbox', { name: 'Email *' }).fill(config.email);
  await page.getByRole('textbox', { name: 'Learner ID *' }).fill(config.learnerId);
}

function isValidDate(date_string){
    const date = new Date(date_string);
    const dayOfWeek = date.getDay();
    return config.allowedDays.includes(dayOfWeek) || config.allowedDates.includes(date_string);
}
