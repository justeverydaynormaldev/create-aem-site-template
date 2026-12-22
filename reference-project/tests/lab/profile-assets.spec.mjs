import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const fixtures=fileURLToPath(new URL('../../lab/fixtures/assets/',import.meta.url));
const assets=[
  ['hero.jpg','image/jpeg'],
  ['download-en.pdf','application/pdf'],
  ['download-fr.pdf','application/pdf']
];

for(const [name,contentType] of assets){
  test('Lab serves byte-identical local fixture asset '+name,async({request})=>{
    const response=await request.get('/assets/'+name);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain(contentType);
    expect(Buffer.from(await response.body())).toEqual(await readFile(join(fixtures,name)));
  });
}
