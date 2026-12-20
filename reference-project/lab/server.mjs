import {createServer} from 'node:http';
import {readFile,lstat,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname,dirname} from 'node:path';

const root = new URL('../', import.meta.url);
const files = {
  '/': ['lab/index.html', 'text/html; charset=utf-8'],
  '/lab.js': ['lab/lab.js', 'text/javascript; charset=utf-8'],
  '/dist/css/theme.css': ['theme/dist/css/theme.css', 'text/css; charset=utf-8'],
  '/dist/js/theme.js': ['theme/dist/js/theme.js', 'text/javascript; charset=utf-8'],
  '/assets/hero.jpg': ['site/src/main/content/jcr_root/content/dam/reference-site/images/shared/hero.jpg/_jcr_content/renditions/original', 'image/jpeg'],
  '/assets/download-en.pdf': ['site/src/main/content/jcr_root/content/dam/reference-site/documents/en/sample.pdf/_jcr_content/renditions/original', 'application/pdf'],
  '/assets/download-fr.pdf': ['site/src/main/content/jcr_root/content/dam/reference-site/documents/fr/sample.pdf/_jcr_content/renditions/original', 'application/pdf']
};
const contexts = new Set(['promotional','editorial','default']);
const server = createServer(async (request, response) => {
  try {
    if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405).end(); return; }
    const url = new URL(request.url, 'http://localhost');
    const fixture = /^\/fixture\/(en|fr)$/.exec(url.pathname);
    if (fixture) {
      const context = url.searchParams.get('context') || 'promotional';
      if (!contexts.has(context)) {response.writeHead(400).end(); return;}
      const html = await readFile(new URL('lab/fixtures/home-'+fixture[1]+'.html', root), 'utf8');
      const cls = context === 'default' ? '' : 'page-context--'+context;
      response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      response.end(request.method === 'HEAD' ? undefined : html.replace('class="page-context--promotional"', 'class="'+cls+'"').replace(/href="\/fixture\/(en|fr)"/g, (_,language)=>'href="/fixture/'+language+'?context='+context+'"'));
      return;
    }
    let file = Object.hasOwn(files,url.pathname) ? files[url.pathname] : null;
    // Sorties Vite aplaties sous resources/ uniquement; aucun accès au reste du disque.
    const resource=/^\/dist\/resources\/([a-zA-Z0-9][a-zA-Z0-9_.-]*)$/.exec(url.pathname);
    if(resource){
      const types={
        '.jpg':'image/jpeg','.jpeg':'image/jpeg','.jfif':'image/jpeg','.pjpeg':'image/jpeg','.pjp':'image/jpeg',
        '.png':'image/png','.apng':'image/apng','.bmp':'image/bmp','.gif':'image/gif','.svg':'image/svg+xml',
        '.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.cur':'image/x-icon','.jxl':'image/jxl',
        '.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.eot':'application/vnd.ms-fontobject'
      };
      const type=types[extname(resource[1]).toLowerCase()];
      const path='theme/dist/resources/'+resource[1];
      const absolute=fileURLToPath(new URL(path,root));
      if(type && (await lstat(absolute)).isFile() && dirname(await realpath(absolute)) === fileURLToPath(new URL('theme/dist/resources',root))) file=[path,type];
    }
    if (!file) { response.writeHead(404).end();return; }
    const data = await readFile(fileURLToPath(new URL(file[0],root)));
    response.writeHead(200,{'Content-Type':file[1],'Cache-Control':'no-store'});
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});
server.listen(Number(process.env.LAB_PORT || 4173),'127.0.0.1',()=>console.log('Offline Lab: '+server.address().port));
