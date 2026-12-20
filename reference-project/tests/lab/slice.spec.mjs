import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const locale of ['en','fr']) {
  for (const colorScheme of ['light','dark']) {
    test(locale+' '+colorScheme+' — responsive, assets et accessibilité',async ({page})=>{
      const errors=[], failures=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400) failures.push(r.url());});
      await page.emulateMedia({colorScheme});
      await page.setViewportSize({width:360,height:780});
      await page.goto('/fixture/'+locale);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.cmp-image__image')).toHaveJSProperty('complete',true);
      expect(await page.locator('.cmp-image__image').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      expect(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme)).toBe(colorScheme);
      await page.keyboard.press('Tab');
      await expect(page.locator('.cmp-page__skiptomaincontent-link')).toBeFocused();
      expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      await page.setViewportSize({width:1200,height:900});
      const teaser=page.locator('.cmp-teaser');
      expect(await teaser.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(2);
      const text=await teaser.innerHTML();
      const font=await page.locator('h1').evaluate(el=>getComputedStyle(el).fontSize);
      await page.goto('/fixture/'+locale+'?context=editorial');
      expect(await page.locator('.cmp-teaser').innerHTML()).toBe(text);
      expect(await page.locator('h1').evaluate(el=>getComputedStyle(el).fontSize)).not.toBe(font);
      expect(await page.locator('.cmp-teaser').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
      await page.goto('/fixture/'+locale+'?context=default');
      expect(await page.locator('.cmp-teaser').innerHTML()).toBe(text);
      await page.goto('/fixture/'+locale);
      await page.locator('.teaser--featured').evaluate(el=>el.style.width='320px');
      expect(await page.locator('.cmp-teaser').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
      expect(errors).toEqual([]);
      expect(failures).toEqual([]);
    });
  }
}
test('contrôles du Lab sélectionnent la même fixture dans un espace étroit',async({page})=>{
  await page.goto('/');
  await page.locator('#locale').selectOption('fr');
  await page.locator('#context').selectOption('editorial');
  await page.locator('#width').selectOption('360px');
  await expect(page.frameLocator('iframe').locator('h1')).toHaveText('Bienvenue');
  await expect(page.frameLocator('iframe').locator('body')).toHaveClass('page-context--editorial');
  expect(await page.locator('iframe').evaluate(el=>el.clientWidth)).toBeLessThanOrEqual(360);
});

test('navigation de langue conserve le contexte; largeur sans rechargement',async({page})=>{
  await page.goto('/');
  await page.locator('#context').selectOption('editorial');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('body')).toHaveClass('page-context--editorial');
  await frame.locator('a[hreflang="fr"]').click();
  await expect(frame.locator('h1')).toHaveText('Bienvenue');
  await expect(frame.locator('body')).toHaveClass('page-context--editorial');
  await expect(page.locator('#locale')).toHaveValue('fr');
  await expect(page.locator('#context')).toHaveValue('editorial');
  await frame.locator('body').evaluate(el=>{el.dataset.session='preserved';});
  await page.locator('#width').selectOption('360px');
  await expect(frame.locator('body')).toHaveAttribute('data-session','preserved');
  await expect(frame.locator('h1')).toHaveText('Bienvenue');
  await expect(frame.locator('body')).toHaveClass('page-context--editorial');
});
