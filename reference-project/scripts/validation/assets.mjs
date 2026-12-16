// Validation source-level des originaux JPEG et de leur inventaire.
// Les marqueurs JPEG ne constituent pas une preuve de décodage complet.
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
export function validateAssets(site,catalog,nodes,binaries){
  const issues=[],scope='/content/dam/'+site.identity.templateId,seen=new Set();let total=0;
  const add=(message,source='manifests/asset-catalog.json')=>issues.push({ruleId:'SF-L1-ASSET-001',source,message});
  for(const item of catalog.items){
    if(!/^images\/(?:shared|en|fr)\/[a-z][a-z0-9-]*\.jpg$/.test(item.path)||item.mime!=='image/jpeg'||item.category!=='image'||!item.dimensions||!item.profiles.includes(site.contentProfile)){add('Unsupported or invalid asset declaration: '+item.id);continue;}
    const p=scope+'/'+item.path,original=p+'/jcr:content/renditions/original',bin=binaries.get(original),meta=nodes.get(p+'/jcr:content/metadata');
    if(seen.has(p)){add('Duplicate asset path: '+p);continue;}seen.add(p);
    if(nodes.get(p)?.primaryType!=='dam:Asset'||nodes.get(p+'/jcr:content')?.primaryType!=='dam:AssetContent'||nodes.get(p+'/jcr:content/renditions')?.primaryType!=='nt:folder'||nodes.get(original)?.primaryType!=='nt:file'||nodes.get(original+'/jcr:content')?.primaryType!=='nt:resource'||!bin){add('Incomplete asset/original rendition: '+p);continue;}
    total+=bin.size;
    if(bin.checksum!==item.checksum)add('Asset checksum mismatch: '+p,bin.source);
    try{const d=jpegDimensions(bin.bytes);if(d.width!==item.dimensions.width||d.height!==item.dimensions.height||get(meta,'tiff:ImageWidth')!==d.width||get(meta,'tiff:ImageLength')!==d.height)throw new Error('Dimensions mismatch');}
    catch(e){add(e.message+': '+p,bin.source);}
    if(get(meta,'dc:format')!==item.mime||get(meta,'dam:MIMEtype')!==item.mime||get(nodes.get(original+'/jcr:content'),'jcr:mimeType')!==item.mime||get(meta,'dam:size')!==bin.size)add('DAM MIME or size mismatch: '+p);
    if(['dc:title','dc:description','dc:creator','dc:rights'].some(k=>typeof get(meta,k)!=='string'||!get(meta,k).trim()))add('Incomplete DAM provenance metadata: '+p);
    if(!item.provenance.origin.trim()||!item.provenance.distributionStatus.trim()||item.localization!==item.path.split('/')[1])add('Invalid asset provenance/localization: '+p);
  }
  for(const [p,node] of nodes)if(node.primaryType==='dam:Asset'&&!seen.has(p))add('Uncatalogued DAM asset: '+p,node.source);
  for(const [p,bin] of binaries)if(!seen.has(p.slice(0,-'/jcr:content/renditions/original'.length)))add('Uncatalogued binary: '+p,bin.source);
  if(total>2000000)add('Editorial media exceeds 2 MB (decimal bytes)');
  return issues;
}
