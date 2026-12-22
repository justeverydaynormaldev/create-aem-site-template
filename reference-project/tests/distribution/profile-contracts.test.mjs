import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {validateDistributionProject} from './profile-contracts.mjs';

const projectRoot=fileURLToPath(new URL('../../',import.meta.url));
test('selected distribution satisfies its profile-aware offline contracts',async()=>{
  const result=await validateDistributionProject(projectRoot);
  console.log(`Validated ${result.site.contentProfile} distribution (${result.site.localization.languages.map(language=>language.id).join(',')}; Showcase=${result.site.includeShowcase})`);
});
