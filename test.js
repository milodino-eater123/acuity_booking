import config from './config.js';
import { chromium } from "playwright";

(async () => {
  const browser = await chromium.launch({
    headless: false
  });
  const page = await browser.newPage();
  console.log('Navigating to Acuity...');
  await page.goto(config.acuityUrl);
  await page.waitForTimeout(3000); // Give the page time to fully load

  while (true) {
    console.log('\n=== STARTING NEW SEARCH CYCLE ===');
    
    // Log iframe count to check if calendar is in an iframe
    const iframeCount = await page.locator('iframe').count();
    console.log(`Number of iframes on page: ${iframeCount}`);
    
    const activeDays = page.locator('button.activeday');
    const dayCount = await activeDays.count();
    console.log(`Active days found: ${dayCount}`);
    
    if (dayCount === 0) {
      console.log('⚠️ No active days found! Possible reasons:');
      console.log('  1. Calendar is in an iframe (check iframe count above)');
      console.log('  2. Selector is wrong');
      console.log('  3. Calendar hasn\'t loaded yet');
      await page.waitForTimeout(6000);
      await page.reload();
      continue;
    }

    for (let i = 0; i < dayCount; i++) {
      console.log(`\n--- Processing day ${i + 1} of ${dayCount} ---`);
      
      const date_string = await activeDays
        .nth(i)
        .locator('abbr')
        .getAttribute('aria-label');
      console.log(`Date: ${date_string}`);
      
      if (!isValidDate(date_string)) {
        console.log(`❌ Invalid date, skipping`);
        continue;
      }
      
      console.log(`✅ Valid date, clicking day...`);
      const day = activeDays.nth(i);
      await day.click();
      console.log('Day clicked, waiting for time slots...');

      try {
        await page.locator('button.time-selection').first().waitFor({
          state: 'visible',
          timeout: 5000
        });
        console.log('✅ Time slots appeared!');
      } catch (e) {
        console.log('❌ No time slots appeared for this day');
        continue;
      }

      const timeSlots = page.locator('button.time-selection');
      const slotCount = await timeSlots.count();
      console.log(`Found ${slotCount} time slots`);

      for (let j = 0; j < slotCount; j++) {
        console.log(`\n  --- Time slot ${j + 1} of ${slotCount} ---`);
        
        const timeSlot = timeSlots.nth(j);
        console.log('  Clicking time slot...');
        await timeSlot.click();
        
        console.log('  Waiting for form to appear...');
        try {
          await page.getByRole('textbox', { name: 'First name *' }).waitFor({
            state: 'visible',
            timeout: 5000
          });
          console.log('  ✅ Form appeared');
        } catch (e) {
          console.log('  ❌ Form did not appear, skipping this slot');
          await page.getByRole('button', { name: 'Return to Date & Time' }).click().catch(() => {});
          continue;
        }
        
        console.log('  Filling form...');
        await fillForm(page);
        console.log('  ✅ Form filled');
        
        console.log('  Clicking continue button...');
        await page.locator('.css-eyodod').click();
        
        console.log('  Clicking Confirm Appointment...');
        await page.getByRole('button', { name: 'Confirm Appointment' }).click();
        
        console.log('  Checking if booking was successful...');
        const success = await isBookingSuccessful(page);
        
        if (success) {
          console.log('🎉 BOOKING SUCCEEDED!');
          await page.waitForTimeout(30000); // Keep the confirmation visible
          return;
        } else {
          console.log('  ❌ Booking failed, trying next slot');
        }
        
        console.log('  Returning to Date & Time...');
        await page.getByRole('button', { name: 'Return to Date & Time' }).click().catch(() => {
          console.log('  ⚠️ Could not click Return to Date & Time button');
        });
        await page.waitForTimeout(2000);
        
        // Re-click the day if needed
        const currentSlots = await page.locator('button.time-selection').count();
        if (currentSlots === 0) {
          console.log('  Time slots not visible, re-clicking day...');
          await day.click();
          await page.waitForTimeout(2000);
        }
      }
    }
    
    console.log('\n=== FINISHED ALL DAYS, WAITING 5 SECONDS ===');
    await new Promise(resolve => setTimeout(resolve, 5000));
    console.log('Reloading page...\n');
    await page.reload();
    await page.waitForTimeout(3000); // Wait for page to load after reload
  }
})();

async function isBookingSuccessful(page) {
  const confirmation = page.getByText('your appointment is confirmed!');
  
  try {
    await confirmation.waitFor({ 
      state: 'visible',
      timeout: 3000,
    });
    console.log('  ✅ Confirmation message found');
    return true;
  } catch {
    console.log('  ❌ Confirmation message not found');
    return false;
  }
}

async function fillForm(page) {
  console.log('    Filling First Name...');
  await page.getByRole('textbox', { name: 'First name *' }).fill(config.firstName);
  
  console.log('    Filling Last Name...');
  await page.getByRole('textbox', { name: 'Last name *' }).fill(config.lastName);
  
  console.log('    Filling Phone...');
  await page.getByRole('textbox', { name: 'Phone*' }).fill(config.phone);
  
  console.log('    Filling Email...');
  await page.getByRole('textbox', { name: 'Email *' }).fill(config.email);
  
  console.log('    Filling Learner ID...');
  await page.getByRole('textbox', { name: 'Learner ID *' }).fill(config.learnerId);
}

function isValidDate(date_string) {
  const date = new Date(date_string);
  const dayOfWeek = date.getDay();
  return config.allowedDays.includes(dayOfWeek) || config.allowedDates.includes(date_string);
}