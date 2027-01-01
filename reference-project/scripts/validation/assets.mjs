import { isReferenceStructuredAsset } from './structured-content.mjs';
// Validation source-level des originaux éditoriaux et de leur inventaire.
// Les signatures et marqueurs ne constituent pas un décodeur ou audit PDF/UA.
const get=(n,k)=>n?.properties[k]?.value;
export function jpegDimensions(bytes) {
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217) throw new Error('Invalid JPEG envelope');
  let i=2,dimensions=null;
  while(i<bytes.length-2){
    if(bytes[i++]!==255) throw new Error('Invalid JPEG marker');
    while(bytes[i]===255)i++;
    const marker=bytes[i++];
    if(marker===218){if(!dimensions)throw new Error('Missing JPEG frame');return dimensions;}
    if(i+2>bytes.length)throw new Error('Truncated JPEG marker');
    const len=bytes.readUInt16BE(i);
    if(len<2||i+len>bytes.length)throw new Error('Invalid JPEG segment length');
    if(marker===192||marker===194){
      if(len<8)throw new Error('Invalid JPEG frame');
      dimensions={height:bytes.readUInt16BE(i+3),width:bytes.readUInt16BE(i+5)};
      if(!dimensions.height||!dimensions.width)throw new Error('Invalid JPEG dimensions');
    }
    i+=len;
  }
  throw new Error('Missing JPEG scan');
}
export function pngDimensions(bytes){
  if(bytes.length<45||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR')throw new Error('Invalid PNG envelope');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if(!width||!height||bytes[24]!==8||bytes[25]!==6)throw new Error('Logo PNG dimensions or RGBA format invalid');
  let i=8,idat=false;
  while(i+12<=bytes.length){
    const length=bytes.readUInt32BE(i),name=bytes.toString('ascii',i+4,i+8);
    if(length>bytes.length-i-12)throw new Error('Truncated PNG chunk');
    if(name==='IDAT')idat=true;
    i+=length+12;
    if(name==='IEND'){
      if(length||!idat||i!==bytes.length)throw new Error('Invalid PNG ending');
      return {width,height};
    }
  }
  throw new Error('Missing PNG ending');
}
// Contrat volontairement borné aux fixtures PDF originales non compressées.
// Les contrôles de langue, tags et page sont des indices source-level, pas un
// parseur PDF générique, une garantie de sécurité ou une certification PDF/UA.
export function validateSamplePdf(bytes,locale){
  const content=bytes.toString('latin1');
  if(!/^%PDF-1\.[0-7]\r?\n/.test(content)||!/startxref\s+\d+\s+%%EOF\s*$/.test(content))throw new Error('Invalid PDF envelope');
  const pages=content.match(/\/Type\s*\/Page(?!s)\b/g)??[];
  if(pages.length!==1||!/\/Type\s*\/Pages\b[^>]*\/Count\s+1\b/.test(content))throw new Error('Expected one-page PDF');
  if(!content.includes('/Lang ('+locale+')'))throw new Error('PDF locale mismatch');
  for(const marker of ['/Title <','/Marked true','/StructTreeRoot','/ParentTree','/ToUnicode','/S /Document','/S /H1','/S /P','/MCID 0','/MCID 1'])
    if(!content.includes(marker))throw new Error('Missing PDF tag or text metadata: '+marker);
}
const expectedProfile=(profiles,expected)=>Array.isArray(profiles)&&profiles.length===expected.length&&expected.every(p=>profiles.includes(p));
export function validateAssets(site,catalog,nodes,binaries){
  const issues=[],scope='/content/dam/'+site.tenant.id,seen=new Set();let total=0;
  const add=(message,source='manifests/asset-catalog.json')=>issues.push({ruleId:'SF-L1-ASSET-001',source,message});
  const locales=new Map(site.localization.languages.map(l=>[l.id,l.locale]));
  const expected=new Map([
    ['brand/logo.png',{id:'brand.logo',mime:'image/png',category:'brand',loc:'shared',profiles:['essential','starter'],dimensions:{width:512,height:512}}],
    ['legal/LICENSE.txt',{id:'document.license',mime:'text/plain',category:'document',loc:'shared',profiles:['essential','starter']}]
  ]);
  if(site.contentProfile==='starter'){
    expected.set('images/shared/hero.jpg',{id:'image.hero',mime:'image/jpeg',category:'image',loc:'shared',profiles:['starter'],dimensions:{width:2560,height:1440}});
    expected.set('images/shared/editorial.jpg',{id:'image.editorial',mime:'image/jpeg',category:'image',loc:'shared',profiles:['starter'],dimensions:{width:1600,height:1200}});
    for(const id of locales.keys())expected.set('documents/'+id+'/sample.pdf',{id:'document.sample-'+id,mime:'application/pdf',category:'document',loc:id,profiles:['starter']});
  }
  for(const item of catalog.items){
    const spec=expected.get(item.path);
    if(!spec||item.id!==spec.id||item.mime!==spec.mime||item.category!==spec.category||item.localization!==spec.loc||!expectedProfile(item.profiles,spec.profiles)){add('Unsupported or invalid asset declaration: '+item.id);continue;}
    const p=scope+'/'+item.path,original=p+'/jcr:content/renditions/original',bin=binaries.get(original),meta=nodes.get(p+'/jcr:content/metadata');
    if(seen.has(p)){add('Duplicate asset path: '+p);continue;}seen.add(p);
    if(nodes.get(p)?.primaryType!=='dam:Asset'||nodes.get(p+'/jcr:content')?.primaryType!=='dam:AssetContent'||nodes.get(p+'/jcr:content/renditions')?.primaryType!=='nt:folder'||nodes.get(original)?.primaryType!=='nt:file'||nodes.get(original+'/jcr:content')?.primaryType!=='nt:resource'||!bin){add('Incomplete asset/original rendition: '+p);continue;}
    total+=bin.size;
    if(bin.checksum!==item.checksum)add('Asset checksum mismatch: '+p,bin.source);
    try{
      if(item.mime==='application/pdf'){
        if(item.dimensions!==undefined)throw new Error('PDF must not declare pixel dimensions');
        validateSamplePdf(bin.bytes,locales.get(item.localization));
        const language=meta?.properties['dc:language'];
        if(!language?.multi||language.type!=='String'||language.value.length!==1||language.value[0]!==locales.get(item.localization))throw new Error('PDF DAM language mismatch');
      }else if(item.mime==='text/plain'){
        if(item.dimensions!==undefined||!bin.bytes.toString('utf8').startsWith('MIT License\n\nCopyright (c) 2026 Everyday Normal Dev\n'))throw new Error('Invalid project license text');
      }else{
        const d=item.mime==='image/png'?pngDimensions(bin.bytes):jpegDimensions(bin.bytes);
        if(d.width!==item.dimensions?.width||d.height!==item.dimensions?.height||d.width!==spec.dimensions.width||d.height!==spec.dimensions.height||get(meta,'tiff:ImageWidth')!==d.width||get(meta,'tiff:ImageLength')!==d.height)throw new Error('Dimensions mismatch');
      }
    }catch(e){add(e.message+': '+p,bin.source);}
    if(get(meta,'dc:format')!==item.mime||get(meta,'dam:MIMEtype')!==item.mime||get(nodes.get(original+'/jcr:content'),'jcr:mimeType')!==item.mime||get(meta,'dam:size')!==bin.size)add('DAM MIME or size mismatch: '+p);
    if(['dc:title','dc:description','dc:creator','dc:rights'].some(k=>typeof get(meta,k)!=='string'||!get(meta,k).trim()))add('Incomplete DAM provenance metadata: '+p);
    if(!item.provenance.origin.trim()||!item.provenance.distributionStatus.trim())add('Invalid asset provenance/localization: '+p);
  }
  for(const path of expected.keys())if(!seen.has(scope+'/'+path))add('Required profile asset missing: '+path);
  for(const [p,node] of nodes)if(node.primaryType==='dam:Asset'&&!seen.has(p)&&!isReferenceStructuredAsset(site,nodes,p))add('Uncatalogued DAM asset: '+p,node.source);
  for(const [p,bin] of binaries)if(!seen.has(p.slice(0,-'/jcr:content/renditions/original'.length)))add('Uncatalogued binary: '+p,bin.source);
  if(total>2000000)add('Editorial media exceeds 2 MB (decimal bytes)');
  return issues;
}
