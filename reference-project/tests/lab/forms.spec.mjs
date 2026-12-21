import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for(const locale of ['en','fr']){
  for(const colorScheme of ['light','dark']){
    test(locale+' '+colorScheme+' — form hooks are a non-operational CSS harness',async({page})=>{
      const unexpected=[];
      await page.route('**/*',route=>{
        const request=route.request();
        if(new URL(request.url()).origin!=='http://127.0.0.1:4173'||request.method()!=='GET'){
          unexpected.push(request.method()+' '+request.url());
          return route.abort();
        }
        return route.continue();
      });
      await page.emulateMedia({colorScheme});
      for(const context of ['default','editorial','promotional']){
        await page.goto('/fixture/'+locale+'?context='+context);
        const section=page.locator('#form-hooks');
        const controls=section.locator('input, textarea, select, button');
        await expect(section.locator('form, [form], [action], [formaction], button:not([type="button"]), input[type="submit"]')).toHaveCount(0);
        expect(await controls.evaluateAll(items=>items.every(item=>item.form===null))).toBe(true);
        expect(await controls.evaluateAll(items=>items.filter(item=>item.type!=='hidden'&&item.tagName!=='BUTTON').every(item=>item.labels?.length>0))).toBe(true);
        await expect(section.locator('.cmp-form-button')).toHaveAccessibleName(/.+/);
        await expect(section.locator('#form-hidden')).toBeHidden();
        await expect(section.locator('#form-hidden')).not.toHaveClass(/cmp-form-hidden/);
        await expect(section.locator('#form-readonly')).toHaveAttribute('readonly','');
        await expect(section.locator('#form-readonly')).toHaveCSS('background-color',await section.evaluate(el=>getComputedStyle(el).backgroundColor));
        await expect(section.locator('#form-invalid')).toHaveAttribute('aria-describedby','form-invalid-message');
        await expect(section.locator('#form-invalid')).toHaveCSS('border-top-style','dashed');
        await expect(section.locator('#form-invalid-message')).toContainText(/.+/);
        await expect(section.locator('.cmp-form-options--checkbox input:checked')).toHaveCount(1);
        await expect(section.locator('.cmp-form-options--checkbox input:disabled')).toHaveCount(1);
        await expect(section.locator('.cmp-form-options--radio input:checked')).toHaveCount(1);
        await expect(section.locator('#form-select option:disabled')).toHaveCount(1);
        await expect(section.locator('#form-multiple')).toHaveAttribute('multiple','');
        await expect(section.locator('#form-multiple option:checked')).toHaveCount(1);
        await expect(section.locator('.cmp-form-options [required]')).toHaveCount(0);
        await expect(section.locator('.cq-placeholder.cmp-form-options')).toHaveAttribute('data-emptytext',/.+/);
        await expect(section.locator('.cq-placeholder.cmp-form-options')).toHaveCSS('border-top-style','none');
        await expect(section.locator('.cmp-form-button')).toHaveCSS('background-color',await page.locator('.cmp-teaser__action-link').first().evaluate(el=>getComputedStyle(el).backgroundColor));
        for(const width of [320,360,1200]){
          await page.setViewportSize({width,height:900});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          expect(await section.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
        }
        expect((await new AxeBuilder({page}).include('#form-hooks').analyze()).violations).toEqual([]);
        const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
        await section.locator('#form-text').focus();
        await expect(section.locator('#form-text')).toHaveCSS('outline-width','3px');
        await page.keyboard.type('example');
        await page.keyboard.press('Tab');
        await expect(section.locator('#form-area')).toBeFocused();
        await section.locator('.cmp-form-options--radio input').last().focus();
        await page.keyboard.press('Space');
        await expect(section.locator('.cmp-form-options--radio input').last()).toBeChecked();
        await section.locator('.cmp-form-button').focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await expect(section.locator('.cmp-form-button')).toBeFocused();
        expect(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}))).toEqual(before);
      }
      expect(unexpected).toEqual([]);
    });
  }
}
