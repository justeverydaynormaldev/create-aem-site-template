import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mkdir,writeFile,rm} from 'node:fs/promises';

for(const locale of ['en','fr']){
  for(const colorScheme of ['light','dark']){
    test(locale+' '+colorScheme+' — Embed et PDF Viewer hooks CSS hors ligne',async({page,request})=>{
      const external=[];
      await page.route('**/*',route=>{
        if(new URL(route.request().url()).origin!=='http://127.0.0.1:4173'){
          external.push(route.request().url());
          return route.abort();
        }
        return route.continue();
      });
      await page.emulateMedia({colorScheme});
      for(const context of ['promotional','editorial','default']){
        await page.goto('/fixture/'+locale+'?context='+context);
        const section=page.locator('#document-hooks');
        const placeholders=section.locator('#document-placeholders > .cq-placeholder');
        const embed=section.locator('#embed-harness');
        const pdf=section.locator('#pdf-harness');
        const content=pdf.locator(':scope > .cmp-pdfviewer__content');
        await expect(section.locator('#document-baseline').locator('.cmp-embed, .cmp-pdfviewer')).toHaveCount(0);
        await expect(placeholders).toHaveCount(3);
        await expect(placeholders.nth(0)).not.toHaveClass(/cmp-embed/);
        await expect(placeholders.nth(1)).toHaveClass(/cmp-pdfviewer/);
        await expect(placeholders.nth(2)).toHaveClass(/cmp-pdfviewer/);
        for(const placeholder of await placeholders.all()){
          await expect(placeholder).toHaveAttribute('data-emptytext',/.+/);
          await expect(placeholder).toHaveCSS('outline-style','none');
          await expect(placeholder.locator('.cmp-pdfviewer__content')).toHaveCount(0);
        }
        await expect(content).toHaveCount(1);
        await expect(section.locator('iframe, object, embed, script')).toHaveCount(0);
        expect(await section.innerHTML()).not.toMatch(/data-cmp-(?:is|client-id|report-suite-id|document-path|viewer-config-json)\s*=/i);
        const border=await page.locator('#separator-default .cmp-separator__horizontal-rule').evaluate(el=>getComputedStyle(el).borderTopColor);
        for(const hook of [embed,pdf]){
          await expect(hook).toHaveCSS('outline-style','solid');
          await expect(hook).toHaveCSS('outline-width','1px');
          await expect(hook).toHaveCSS('outline-color',border);
          await expect(hook).not.toHaveAttribute('data-cmp-is',/.+/);
        }
        for(const width of [320,360,1200]){
          await page.setViewportSize({width,height:900});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          for(const hook of [embed,pdf,content]){
            expect(await hook.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
            expect((await hook.boundingBox()).width).toBeLessThanOrEqual(width);
          }
        }
        await content.evaluate(el=>{el.style.inlineSize='137px';el.style.blockSize='71px';});
        await expect(content).toHaveCSS('width','137px');
        await expect(content).toHaveCSS('height','71px');
        expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      }
      const action=page.locator('#pdf-alternative .cmp-download__action');
      const alternative=page.locator('#pdf-alternative');
      await expect(alternative.locator(':scope > h3.cmp-download__title')).toHaveCount(1);
      await expect(alternative.locator(':scope > h3.cmp-download__title > a.cmp-download__title-link')).toHaveAttribute('href','/assets/download-'+locale+'.pdf');
      await expect(alternative.locator(':scope > div.cmp-download__description > p')).toHaveCount(1);
      await expect(action).toHaveAttribute('href','/assets/download-'+locale+'.pdf');
      const response=await request.get('/assets/download-'+locale+'.pdf');
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/pdf');
      await tabTo(page,action);
      await expect(action).toBeFocused();
      await expect(action).toHaveCSS('outline-width','3px');
      expect(external).toEqual([]);
    });
  }
}

for(const locale of ['en','fr']){
  for(const colorScheme of ['light','dark']){
    test(locale+' '+colorScheme+' — contenu réutilisable offline',async({page})=>{
      await page.emulateMedia({colorScheme});
      for(const context of ['promotional','editorial','default']){
        await page.goto('/fixture/'+locale+'?context='+context);
        const simple=page.locator('#list-default');
        const minimal=page.locator('#list-default-minimal');
        const featured=page.locator('#list-featured');
        const delegated=page.locator('#list-teaser');
        await expect(simple.locator(':scope > li')).toHaveCount(2);
        for(const item of await simple.locator(':scope > li').all()){
          await expect(item.locator(':scope > a')).toHaveCount(1);
          await expect(item.locator(':scope > a > .cmp-list__item-title')).toHaveCount(1);
          await expect(item.locator(':scope > a > .cmp-list__item-date')).toHaveCount(1);
          await expect(item.locator(':scope > .cmp-list__item-description')).toHaveCount(1);
        }
        await expect(minimal.locator(':scope > li')).toHaveCount(2);
        await expect(minimal.locator('.cmp-list__item-date')).toHaveCount(0);
        await expect(minimal.locator('.cmp-list__item-description')).toHaveCount(0);
        await expect(minimal.locator(':scope > li').first().locator('a')).toHaveCount(1);
        await expect(minimal.locator(':scope > li').last().locator('a')).toHaveCount(0);
        await expect(minimal.locator(':scope > li').last().locator('.cmp-list__item-title')).toHaveCount(1);
        await expect(page.locator('#list-empty > li')).toHaveCount(0);
        await expect(page.locator('#reusable-placeholders > .cq-placeholder')).toHaveCount(4);
        await expect(page.locator('#reusable-placeholders > [hidden]')).toHaveCount(1);
        await expect(featured.locator(':scope > li > a > .cmp-list__item-title')).toHaveCSS('font-weight','700');
        await expect(featured.locator(':scope > li')).toHaveCSS('border-inline-start-width','3px');
        await expect(delegated.locator(':scope > li')).toHaveCSS('border-inline-start-width','0px');
        await expect(delegated.locator(':scope > li .cmp-teaser__action-link')).toHaveCount(1);
        await expect(delegated.locator('.cmp-list__item-title')).toHaveCount(0);
        await expect(page.locator('#xf-sample .cmp-title__text')).toBeVisible();
        await expect(page.locator('#xf-sample .cmp-text p')).toBeVisible();
        await expect(page.locator('#cf-multi > dl > div > dt')).toHaveCount(2);
        await expect(page.locator('#cf-multi > dl > div > dd')).toHaveCount(2);
        await expect(page.locator('#cf-single > div.cmp-contentfragment__elements p')).toHaveCount(1);
        await expect(page.locator('#cf-single dl')).toHaveCount(0);
        await expect(page.locator('#cf-list > article')).toHaveCount(2);
        await expect(page.locator('#cf-list > article > dl > div > dt')).toHaveCount(2);
        await expect(page.locator('#cf-list > article > dl > div > dd')).toHaveCount(2);
        for(const width of [320,360,1200]){
          await page.setViewportSize({width,height:900});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          for(const node of await page.locator('#list-default, #list-default-minimal, #list-featured, #list-teaser, #cf-multi, #cf-single, #cf-list').all()){
            expect(await node.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
          }
        }
        expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      }
      for(const link of [page.locator('#list-featured a'),page.locator('#list-teaser .cmp-teaser__action-link')]){
        await tabTo(page,link);
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS('outline-width','3px');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#reusable-heading$/);
      }
    });
  }
}

async function tabTo(page,target){
  let reached=false;
  for(let index=0;index<80;index++){
    await page.keyboard.press('Tab');
    if(await target.evaluate(el=>el===document.activeElement)){reached=true;break;}
  }
  expect(reached).toBeTruthy();
}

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
      await expect(page.locator('.cmp-languagenavigation__item--active > a')).toHaveAttribute('hreflang',locale);
      await expect(page.locator('.cmp-languagenavigation__item--active > a')).toHaveCSS('font-weight','700');
      await expect(page.locator('.cmp-image__image')).toHaveJSProperty('complete',true);
      expect(await page.locator('.cmp-image__image').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      expect(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme)).toBe(colorScheme);
      await page.keyboard.press('Tab');
      await expect(page.locator('.cmp-page__skiptomaincontent-link')).toBeFocused();
      expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      await page.setViewportSize({width:1200,height:900});
      const teaser=page.locator('.teaser--featured .cmp-teaser');
      expect(await teaser.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(2);
      const text=await teaser.innerHTML();
      const font=await page.locator('h1').evaluate(el=>getComputedStyle(el).fontSize);
      await page.goto('/fixture/'+locale+'?context=editorial');
      expect(await page.locator('.teaser--featured .cmp-teaser').innerHTML()).toBe(text);
      expect(await page.locator('h1').evaluate(el=>getComputedStyle(el).fontSize)).not.toBe(font);
      expect(await page.locator('.teaser--featured .cmp-teaser').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
      await page.goto('/fixture/'+locale+'?context=default');
      expect(await page.locator('.teaser--featured .cmp-teaser').innerHTML()).toBe(text);
      await page.goto('/fixture/'+locale);
      await page.locator('.teaser--featured').evaluate(el=>el.style.width='320px');
      expect(await page.locator('.teaser--featured .cmp-teaser').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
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

test('ressource compilée du Theme accessible, autres fichiers exclus',async({page,request})=>{
  const dir=new URL('../../theme/dist/resources/',import.meta.url);
  const probe=new URL('lab-test-resource-'+process.pid+'.svg',dir);
  const formats=[['avif','image/avif'],['ttf','font/ttf']].map(([ext,type])=>({path:new URL('lab-test-resource-'+process.pid+'.'+ext,dir),type}));
  await mkdir(dir,{recursive:true});
  try{
    await writeFile(probe,'<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>',{flag:'wx'});
    await page.goto('/fixture/en');
    const response=await request.get('/dist/resources/'+probe.pathname.split('/').at(-1));
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toBe('image/svg+xml');
    await page.locator('body').evaluate((body,src)=>{const img=new Image();img.id='resource-probe';img.src=src;body.append(img);},'/dist/resources/'+probe.pathname.split('/').at(-1));
    await expect(page.locator('#resource-probe')).toHaveJSProperty('naturalWidth',8);
    for(const {path,type} of formats){
      // Contrat HTTP/MIME uniquement; ces octets synthétiques ne sont pas des assets décodables.
      await writeFile(path,'mime probe',{flag:'wx'});
      const res=await request.get('/dist/resources/'+path.pathname.split('/').at(-1));
      expect(res.ok()).toBeTruthy();
      expect(res.headers()['content-type']).toBe(type);
    }
    expect((await request.get('/dist/resources/package.json')).status()).toBe(404);
  }finally{await rm(probe,{force:true});for(const {path} of formats) await rm(path,{force:true});}
});

for (const locale of ['en','fr']) {
  for (const colorScheme of ['light','dark']) {
    test(locale+' '+colorScheme+' — Core Separator sémantique et styles',async ({page})=>{
      await page.emulateMedia({colorScheme});
      await page.setViewportSize({width:320,height:780});
      await page.goto('/fixture/'+locale+'?context=editorial');

      const defaultRule=page.locator('#separator-default .cmp-separator__horizontal-rule');
      const subtleRule=page.locator('#separator-subtle .cmp-separator__horizontal-rule');
      const decorativeSubtleRule=page.locator('#separator-subtle-decorative .cmp-separator__horizontal-rule');
      const strongRule=page.locator('#separator-strong .cmp-separator__horizontal-rule');

      await expect(defaultRule).toHaveJSProperty('tagName','HR');
      await expect(defaultRule).toHaveAttribute('class','cmp-separator__horizontal-rule');
      await expect(defaultRule).not.toHaveAttribute('role',/.+/);
      await expect(defaultRule).not.toHaveAttribute('aria-hidden',/.+/);
      await expect(subtleRule).not.toHaveAttribute('aria-hidden',/.+/);
      await expect(decorativeSubtleRule).toHaveAttribute('role','none');
      await expect(decorativeSubtleRule).toHaveAttribute('aria-hidden','true');
      await expect(strongRule).not.toHaveAttribute('aria-hidden',/.+/);
      await expect(page.getByRole('separator')).toHaveCount(3);

      const ruleStyle=rule=>rule.evaluate(el=>{
        const style=getComputedStyle(el);
        return {
          width:style.borderBlockStartWidth,
          line:style.borderBlockStartStyle,
          color:style.borderBlockStartColor
        };
      });
      const defaultStyle=await ruleStyle(defaultRule);
      const subtleStyle=await ruleStyle(subtleRule);
      const strongStyle=await ruleStyle(strongRule);
      expect(defaultStyle).toMatchObject({width:'1px',line:'solid'});
      expect(subtleStyle).toMatchObject({width:'1px',line:'dashed'});
      expect(strongStyle).toMatchObject({width:'3px',line:'solid'});
      const tokenColors=await page.locator('html').evaluate(el=>{
        const style=getComputedStyle(el);
        const resolve=color=>{
          const probe=document.createElement('span');
          probe.style.color=color;
          document.body.append(probe);
          const value=getComputedStyle(probe).color;
          probe.remove();
          return value;
        };
        return {
          border:resolve(style.getPropertyValue('--border')),
          muted:resolve(style.getPropertyValue('--muted')),
          ink:resolve(style.getPropertyValue('--ink'))
        };
      });
      expect(defaultStyle.color).toBe(tokenColors.border);
      expect(subtleStyle.color).toBe(tokenColors.muted);
      expect(strongStyle.color).toBe(tokenColors.ink);
      expect(new Set([defaultStyle.color,subtleStyle.color,strongStyle.color]).size).toBe(3);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);

      for(const width of [360,1200]){
        await page.setViewportSize({width,height:900});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect(defaultRule).toBeVisible();
        await expect(subtleRule).toBeVisible();
        await expect(strongRule).toBeVisible();
      }

      await page.goto('/fixture/'+locale+'?context=promotional');
      await expect(page.locator('#separator-subtle .cmp-separator__horizontal-rule')).toHaveCSS('border-block-start-style','dashed');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1200);
    });
  }
}

for (const locale of ['en','fr']) {
  for (const colorScheme of ['light','dark']) {
    test(locale+' '+colorScheme+' — Core Accordion, Tabs et Carousel hors ligne',async ({page})=>{
      await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
      await page.setViewportSize({width:320,height:900});
      await page.goto('/fixture/'+locale+'?context=editorial');

      const ids=await page.locator('[id]').evaluateAll(nodes=>nodes.map(node=>node.id));
      expect(new Set(ids).size).toBe(ids.length);

      const single=page.locator('#accordion-single-'+locale);
      const multiple=page.locator('#accordion-multiple-'+locale);
      await expect(single.locator('.cmp-accordion__item')).toHaveCount(2);
      await expect(single.locator('.cmp-accordion__panel--expanded')).toHaveCount(1);
      await expect(single.locator('.cmp-accordion__panel--hidden')).toHaveCount(1);
      await expect(single.locator('.cmp-accordion__panel--expanded')).toBeVisible();
      await expect(single.locator('.cmp-accordion__panel--hidden')).not.toBeVisible();
      await expect(single).toHaveAttribute('data-cmp-single-expansion','true');
      await expect(multiple.locator('.cmp-accordion__panel--expanded')).toHaveCount(2);
      await expect(multiple).not.toHaveAttribute('data-cmp-single-expansion',/.+/);
      for(const item of await page.locator('.cmp-accordion__item').all()){
        const button=item.locator('.cmp-accordion__button');
        const panelId=await button.getAttribute('aria-controls');
        const panel=page.locator('#'+panelId);
        const expanded=await button.evaluate(el=>el.classList.contains('cmp-accordion__button--expanded'));
        expect(await item.evaluate(el=>el.hasAttribute('data-cmp-expanded'))).toBe(expanded);
        if(expanded) await expect(item).toHaveAttribute('data-cmp-expanded','true');
        await expect(button).toHaveAttribute('aria-expanded',String(expanded));
        await expect(panel).toHaveCount(1);
        await expect(panel).toHaveAttribute('aria-labelledby',await button.getAttribute('id'));
        await expect(panel).toHaveAttribute('aria-hidden',String(!expanded));
        if(expanded){
          await expect(panel).toHaveClass(/cmp-accordion__panel--expanded/);
          await expect(panel).toBeVisible();
        }else{
          await expect(panel).toHaveClass(/cmp-accordion__panel--hidden/);
          await expect(panel).not.toBeVisible();
        }
      }

      const tabs=page.locator('#tabs-'+locale);
      await expect(tabs.locator('[role="tablist"]')).toHaveAttribute('aria-label',/.+/);
      await expect(tabs.locator('[role="tab"]')).toHaveCount(2);
      await expect(tabs.locator('.cmp-tabs__tab--active')).toHaveAttribute('aria-selected','true');
      await expect(tabs.locator('.cmp-tabs__tab--active')).toHaveAttribute('tabindex','0');
      await expect(tabs.locator('.cmp-tabs__tabpanel--active')).toBeVisible();
      await expect(tabs.locator('.cmp-tabs__tabpanel:not(.cmp-tabs__tabpanel--active)')).not.toBeVisible();
      for(const tab of await tabs.locator('[role="tab"]').all()){
        const panelId=await tab.getAttribute('aria-controls');
        const panel=page.locator('#'+panelId);
        await expect(panel).toHaveCount(1);
        await expect(panel).toHaveAttribute('aria-labelledby',await tab.getAttribute('id'));
      }

      const carousels=page.locator('.cmp-carousel');
      await expect(carousels).toHaveCount(2);
      for(let index=0;index<2;index++){
        const carousel=carousels.nth(index);
        await expect(carousel).toHaveAttribute('role','group');
        await expect(carousel).toHaveAttribute('aria-roledescription','carousel');
        await expect(carousel).not.toHaveAttribute('data-cmp-autoplay',/.+/);
        await expect(carousel).not.toHaveAttribute('data-cmp-autopause-disabled',/.+/);
        await expect(carousel.locator('.cmp-carousel__action--previous')).toBeVisible();
        await expect(carousel.locator('.cmp-carousel__action--next')).toBeVisible();
        await expect(carousel.locator('.cmp-carousel__action--pause, .cmp-carousel__action--play')).toHaveCount(0);
        await expect(carousel.locator('.cmp-carousel__item--active')).toHaveCount(1);
        await expect(carousel.locator('.cmp-carousel__item--active')).toBeVisible();
        await expect(carousel.locator('.cmp-carousel__item:not(.cmp-carousel__item--active)')).not.toBeVisible();
        await expect(carousel.locator('.cmp-carousel__indicator--active')).toHaveCount(1);
        for(const indicator of await carousel.locator('[data-cmp-hook-carousel="indicator"]').all()){
          const panelId=await indicator.getAttribute('aria-controls');
          const panel=page.locator('#'+panelId);
          await expect(panel).toHaveCount(1);
          await expect(panel).toHaveAttribute('aria-labelledby',await indicator.getAttribute('id'));
        }
      }
      await expect(carousels.nth(0).locator('.cmp-carousel__item--active')).toHaveAttribute('aria-label',/1 of 2|1 sur 2/);
      await expect(carousels.nth(1).locator('.cmp-carousel__item--active')).toHaveAttribute('aria-label',/2 of 2|2 sur 2/);
      expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);

      await page.addStyleTag({content:`
        .cmp-accordion__button { display:block; text-align:left; }
        .cmp-tabs__tab { border-bottom:1px solid transparent; padding:.5rem 1rem; cursor:pointer; }
        .cmp-carousel__indicators { display:flex; flex-wrap:wrap; justify-content:center; margin:0; padding:0; list-style:none; }
        .cmp-carousel__indicator { width:10px; height:10px; margin:0 7px; font-size:0; text-indent:-3000px; background-color:rgba(0,0,0,.5); }
      `});
      await expect(single.locator('.cmp-accordion__button').first()).toHaveCSS('display','flex');
      await expect(tabs.locator('.cmp-tabs__tab--active')).toHaveCSS('border-bottom-width','3px');
      await expect(carousels.first().locator('.cmp-carousel__indicators')).toHaveCSS('gap','8px');
      await expect(carousels.first().locator('.cmp-carousel__indicator--active')).toHaveCSS('width','16px');

      const accordionButton=single.locator('.cmp-accordion__button').first();
      const activeTab=tabs.locator('.cmp-tabs__tab--active');
      const carouselButton=carousels.first().locator('.cmp-carousel__action--previous');
      for(const control of [accordionButton,activeTab,carouselButton]){
        await tabTo(page,control);
        await expect(control).toBeFocused();
        await expect(control).toHaveCSS('outline-style','solid');
        await expect(control).toHaveCSS('outline-width','3px');
        expect(await control.evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
      }

      for(const context of ['default','editorial','promotional']){
        await page.goto('/fixture/'+locale+'?context='+context);
        for(const width of [320,360,1200]){
          await page.setViewportSize({width,height:900});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          for(const component of await page.locator('.cmp-accordion, .cmp-tabs, .cmp-carousel').all())
            expect(await component.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
        }
      }
    });
  }
}

for (const locale of ['en','fr']) {
  for (const colorScheme of ['light','dark']) {
    test(locale+' '+colorScheme+' — Core Download skin ciblé',async ({page})=>{
      await page.emulateMedia({colorScheme});
      await page.setViewportSize({width:320,height:780});
      await page.goto('/fixture/'+locale+'?context=editorial');

      await expect(page.locator('#download-complete .cmp-download__title')).toBeVisible();
      await expect(page.locator('#download-complete .cmp-download__properties .cmp-download__property')).toHaveCount(3);
      await expect(page.locator('#download-partial .cmp-download__properties .cmp-download__property')).toHaveCount(1);
      await expect(page.locator('#download-minimal .cmp-download__properties')).toHaveCount(0);
      await expect(page.locator('#download-minimal .cmp-download__action')).toHaveCount(0);

      const action=page.locator('#download-complete .cmp-download__action');
      await action.focus();
      await expect(action).toBeFocused();
      expect(await action.evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');
      await action.hover();
      await expect(action).toHaveCSS('text-decoration-line','underline');
      expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

      await page.setViewportSize({width:360,height:780});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      await page.setViewportSize({width:1200,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1200);
      await expect(action).toBeVisible();
    });
  }
}

test('navigation clavier réelle atteint l’action Download avec Tab et Shift+Tab',async ({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.goto('/fixture/en');
  const action=page.locator('#download-complete .cmp-download__action');
  let reached=false;
  for(let index=0; index<30; index++){
    await page.keyboard.press('Tab');
    reached=await action.evaluate(el=>el===document.activeElement);
    if(reached) break;
  }
  expect(reached).toBeTruthy();
  await expect(action).toBeFocused();
  expect(await action.evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');
  expect(await action.evaluate(el=>getComputedStyle(el).outlineWidth)).not.toBe('0px');
  await page.keyboard.press('Shift+Tab');
  await expect(action).not.toBeFocused();
});

test('PDF locaux Download répondent en PDF sans prétendre être le DownloadServlet',async ({request})=>{
  for(const locale of ['en','fr']){
    const response=await request.get('/assets/download-'+locale+'.pdf');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('application/pdf');
    const body=await response.body();
    expect(body.subarray(0,5).toString('ascii')).toBe('%PDF-');
  }
});

for(const locale of ['en','fr']){
  for(const colorScheme of ['light','dark']){
    test(locale+' '+colorScheme+' — Breadcrumb v3 et TOC post-filtre statique',async({page})=>{
      await page.emulateMedia({colorScheme});
      for(const context of ['promotional','editorial','default']){
        await page.goto('/fixture/'+locale+'?context='+context);
        const breadcrumb=page.locator('#breadcrumb-sample');
        await expect(breadcrumb).toHaveAttribute('class','cmp-breadcrumb');
        await expect(breadcrumb).toHaveAttribute('role','navigation');
        await expect(breadcrumb).toHaveAttribute('aria-label',locale==='fr'?'Fil d’Ariane':'Breadcrumb');
        const breadcrumbList=breadcrumb.locator('.cmp-breadcrumb__list');
        await expect(breadcrumbList).toHaveJSProperty('tagName','OL');
        expect(await breadcrumbList.evaluate(el=>el.hasAttribute('itemscope'))).toBeTruthy();
        await expect(breadcrumbList).toHaveAttribute('itemtype','http://schema.org/BreadcrumbList');
        const breadcrumbItems=breadcrumbList.locator(':scope > li');
        await expect(breadcrumbItems).toHaveCount(5);
        for(let index=0;index<5;index++){
          const item=breadcrumbItems.nth(index);
          await expect(item).toHaveAttribute('itemprop','itemListElement');
          await expect(item).toHaveAttribute('itemtype','http://schema.org/ListItem');
          await expect(item.locator('meta[itemprop="position"]')).toHaveAttribute('content',String(index+1));
          await expect(item.locator('[itemprop="name"]')).toHaveCount(1);
        }
        const unavailable=breadcrumbItems.nth(2);
        await expect(unavailable.locator('a')).toHaveCount(0);
        await expect(unavailable).not.toHaveAttribute('aria-current',/.+/);
        const active=breadcrumb.locator('.cmp-breadcrumb__item--active');
        await expect(active).toHaveAttribute('aria-current','page');
        await expect(active.locator('a')).toHaveCount(0);
        const firstBreadcrumbLink=breadcrumb.locator('.cmp-breadcrumb__item-link').first();
        await expect(firstBreadcrumbLink).toHaveAttribute('itemprop','item');
        await expect(firstBreadcrumbLink).toHaveAttribute('lang',locale);
        await expect(firstBreadcrumbLink).toHaveAttribute('hreflang',locale);
        await expect(firstBreadcrumbLink).toHaveAttribute('href','#main-content');

        const sampleHeadings=page.locator('h2.toc-b1-sample, h3.toc-b1-sample');
        await expect(sampleHeadings).toHaveCount(3);
        for(const [id,listTag] of [['toc-bulleted-sample','UL'],['toc-numbered-sample','OL']]){
          const output=page.locator('#'+id);
          await expect(output).toHaveAttribute('class','cmp-toc__content');
          expect(await output.evaluate(el=>[...el.attributes].map(attr=>attr.name).sort())).toEqual(['class','id']);
          await expect(output.locator(':scope > '+listTag.toLowerCase())).toHaveCount(1);
          const nested=output.locator(':scope > '+listTag.toLowerCase()+' > li > '+listTag.toLowerCase());
          await expect(nested).toHaveCount(1);
          await expect(nested.locator(':scope > li')).toHaveCount(2);
          const links=await output.locator('a').all();
          expect(links).toHaveLength(3);
          for(const link of links){
            const href=await link.getAttribute('href');
            expect(href).toMatch(/^#[a-z][a-z0-9-]*$/);
            await expect(page.locator(href)).toHaveCount(1);
            await expect(page.locator(href)).toHaveClass(/toc-b1-sample/);
          }
          for(const node of await output.locator('ul, ol, li, a').all())
            await expect(node).not.toHaveAttribute('class',/.+/);
        }
        const placeholder=page.locator('#toc-filter-disabled');
        await expect(placeholder).toHaveAttribute('class','cmp-toc__placeholder');
        await expect(placeholder).toHaveAttribute('data-cmp-toc-start-level','h2');
        await expect(placeholder).toHaveAttribute('data-cmp-toc-stop-level','h3');
        await expect(placeholder).toHaveAttribute('data-cmp-toc-include-classes','toc-b1-sample');
        await expect(placeholder.locator('ul, ol')).toHaveCount(0);
        expect(await placeholder.evaluate(el=>el.textContent.trim())).toBe('');

        for(const width of [320,360,1200]){
          await page.setViewportSize({width,height:900});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          await expect(breadcrumb).toBeVisible();
          await expect(page.locator('#toc-bulleted-sample')).toBeVisible();
          await expect(page.locator('#toc-numbered-sample')).toBeVisible();
        }
        expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
      }

      const breadcrumbLink=page.locator('#breadcrumb-sample .cmp-breadcrumb__item-link').first();
      await tabTo(page,breadcrumbLink);
      await expect(breadcrumbLink).toBeFocused();
      await expect(breadcrumbLink).toHaveCSS('outline-style','solid');
      await expect(breadcrumbLink).toHaveCSS('outline-width','3px');
      await page.keyboard.press('Shift+Tab');
      await expect(breadcrumbLink).not.toBeFocused();
      await page.keyboard.press('Tab');
      await expect(breadcrumbLink).toBeFocused();
      await breadcrumbLink.click();
      await expect(page).toHaveURL(/#main-content$/);

      const tocLink=page.locator('#toc-bulleted-sample a[href="#breadcrumb-hierarchy"]');
      await tabTo(page,tocLink);
      await expect(tocLink).toBeFocused();
      await expect(tocLink).toHaveCSS('outline-width','3px');
      await page.keyboard.press('Shift+Tab');
      await expect(tocLink).not.toBeFocused();
      await page.keyboard.press('Tab');
      await expect(tocLink).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#breadcrumb-hierarchy$/);
      await expect(page.locator('#breadcrumb-hierarchy')).toBeInViewport();
    });
  }
}
