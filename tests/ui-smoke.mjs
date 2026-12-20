import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = 'http://127.0.0.1:4173/?demo=1';
const outDir = path.resolve('artifacts/ui-smoke');
await fs.mkdir(outDir, { recursive: true });

const devices = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1440, height: 900 }
];

const roles = [
  { name: 'teacher', accountIndex: 0, routes: ['hubAction','hubMission','hubFinance','hubKnowledge','hubAwards','hubCalendar','hubRegistry','hubAlumni','hubLeisure','gallery','hubGovernance','hubSettings','news','newsadmin','members','chart','practice','events','finance','behave','vote','alumni','library','games','griev','manage','more'] },
  { name: 'student', accountIndex: 1, routes: ['hubAction','hubMission','hubFinance','hubKnowledge','hubAwards','hubCalendar','hubRegistry','hubAlumni','hubLeisure','gallery','hubGovernance','hubSettings','news','members','chart','practice','events','finance','behave','vote','alumni','library','games','griev','more'] }
];

const failures = [];
const browser = await chromium.launch({ headless: true });

try {
  for (const device of devices) {
    for (const role of roles) {
      const context = await browser.newContext({
        viewport: { width: device.width, height: device.height },
        deviceScaleFactor: device.name === 'mobile' ? 2 : 1,
        isMobile: device.name === 'mobile',
        hasTouch: device.name !== 'desktop'
      });
      const page = await context.newPage();
      const pageErrors = [];
      const stem = device.name + '-' + role.name;
      page.on('pageerror', error => pageErrors.push(error.message));

      try {
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: 'เข้าสู่ระบบด้วยอีเมลโรงเรียน' }).waitFor({ timeout: 15000 });
        await page.getByRole('button', { name: 'เข้าสู่ระบบด้วยอีเมลโรงเรียน' }).click();
        await page.locator('.modal-in .acct').nth(role.accountIndex).waitFor({ timeout: 10000 });
        await page.locator('.modal-in .acct').nth(role.accountIndex).click();
        await page.waitForFunction(() =>
          document.querySelector('.page[data-page="home"]') ||
          document.querySelector('.clubpick [data-club="spw"]'),
          null,
          { timeout: 15000 }
        );
        if (!(await page.locator('.page[data-page="home"]').count())) {
          await page.locator('.clubpick [data-club="spw"]').click();
        }
        await page.locator('.page[data-page="home"]').waitFor({ timeout: 20000 });

        const identityText = await page.locator('.home-hero').innerText();
        const hasTeacherPattern = await page.locator('.home-hero').evaluate(el => el.classList.contains('home-hero-teacher'));
        if (role.name === 'teacher' && !hasTeacherPattern) {
          throw new Error('Teacher welcome card is missing its artwork variant');
        }
        if (role.name === 'student' && hasTeacherPattern) {
          throw new Error('Student welcome card must not inherit the teacher-only artwork');
        }
        if (role.name === 'teacher') {
          const assetPath = device.name === 'mobile'
            ? 'assets/home-hero-teacher-mobile.webp'
            : 'assets/home-hero-teacher-desktop.webp';
          const overlayImage = await page.locator('.home-hero').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
          if (!overlayImage.includes(assetPath.split('/').pop())) {
            throw new Error('Teacher card is not using the expected responsive overlay: ' + overlayImage);
          }
          const assetResponse = await page.request.get('http://127.0.0.1:4173/' + assetPath);
          if (!assetResponse.ok()) {
            throw new Error('Teacher card overlay asset is not available: ' + assetPath + ' (' + assetResponse.status() + ')');
          }
          const assetType = assetResponse.headers()['content-type'] || '';
          if (!assetType.includes('image/webp')) {
            throw new Error('Teacher card overlay has an unexpected MIME type: ' + assetType);
          }
        }
        if (role.name === 'teacher' && !identityText.includes('คุณครู')) {
          throw new Error('Teacher demo account did not enter the teacher dashboard');
        }
        if (role.name === 'student' && !identityText.includes('ยินดีต้อนรับ')) {
          throw new Error('Student demo account did not enter the student dashboard');
        }

        const navState = await page.evaluate(() => ({
          width: window.innerWidth,
          docWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          sideDisplay: getComputedStyle(document.querySelector('.side')).display,
          tabDisplay: getComputedStyle(document.querySelector('.tabbar')).display,
          title: document.querySelector('.topbar-title h1')?.textContent?.trim() || '',
          titleColor: getComputedStyle(document.querySelector('.topbar-title h1')).color,
          topbarBackgroundImage: getComputedStyle(document.querySelector('.topbar')).backgroundImage
        }));
        if (navState.docWidth > navState.width + 1) {
          throw new Error('Horizontal page overflow on home: ' + JSON.stringify(navState));
        }
        if (device.name === 'desktop' && navState.sideDisplay === 'none') {
          throw new Error('Desktop side navigation is hidden');
        }
        if (device.name === 'desktop' && navState.titleColor !== 'rgb(255, 255, 255)') {
          throw new Error('Desktop topbar title is not white on the plum header: ' + JSON.stringify(navState));
        }
        if (device.name === 'desktop' && (!navState.topbarBackgroundImage || navState.topbarBackgroundImage === 'none')) {
          throw new Error('Desktop topbar plum gradient is missing: ' + JSON.stringify(navState));
        }
        if (device.name !== 'desktop' && navState.tabDisplay === 'none') {
          throw new Error('Mobile/tablet bottom navigation is hidden');
        }

        await page.screenshot({ path: path.join(outDir, stem + '-home.png'), fullPage: true });

        for (const route of role.routes) {
          await page.evaluate(r => { location.hash = '#/' + r; }, route);
          await page.waitForFunction(r => document.querySelector('.page')?.dataset.page === r, route, { timeout: 12000 });
          const screen = await page.evaluate(() => ({
            width: window.innerWidth,
            docWidth: document.documentElement.scrollWidth,
            title: document.querySelector('.topbar-title h1')?.textContent?.trim() || '',
            bodyText: document.querySelector('.page')?.innerText?.slice(0, 500) || ''
          }));
          if (!screen.title) throw new Error('Missing page title at route ' + route);
          if (screen.docWidth > screen.width + 1) {
            throw new Error('Horizontal overflow at route ' + route + ': ' + JSON.stringify(screen));
          }
          if (route === 'finance' && screen.bodyText.includes('ระบบการเงินยังแสดงข้อมูลไม่สำเร็จ')) {
            throw new Error('Finance module render guard reported an error');
          }
          if (route === 'manage' && role.name !== 'teacher') {
            throw new Error('Non-teacher account reached management route');
          }
          if (['finance','practice','events','library','games'].includes(route)) {
            await page.screenshot({ path: path.join(outDir, stem + '-' + route + '.png'), fullPage: true });
          }
        }

        if (pageErrors.length) {
          throw new Error('Uncaught browser errors: ' + pageErrors.join(' | '));
        }
        console.log('PASS ' + stem + ' (' + device.width + 'x' + device.height + ')');
      } catch (error) {
        const diagnostic = await page.evaluate(() => ({
          hash: location.hash,
          page: document.querySelector('.page')?.dataset.page || null,
          title: document.querySelector('.topbar-title h1')?.textContent || null,
          hasHubAction: typeof window.APP?.V?.hubAction,
          hasNewsAdmin: typeof window.APP?.V?.newsadmin,
          navIds: (window.APP?.NAVS || []).map(n => n.id),
          gate: typeof window.APP?.GATE
        })).catch(e => ({ diagnosticError: e.message }));
        failures.push(stem + ': ' + (error?.stack || error?.message || String(error)) + '\\nDIAGNOSTIC ' + JSON.stringify(diagnostic) + '\\nPAGE ERRORS ' + pageErrors.join(' | '));
        console.error('FAIL ' + stem + ': ' + (error?.message || error) + ' DIAG ' + JSON.stringify(diagnostic) + ' PAGE ERRORS ' + pageErrors.join(' | '));
        await page.screenshot({ path: path.join(outDir, stem + '-failure.png'), fullPage: true }).catch(() => {});
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('\nUI smoke test failures:\n' + failures.join('\n\n'));
  process.exit(1);
}
console.log('\nAll teacher/student responsive smoke tests passed.');
