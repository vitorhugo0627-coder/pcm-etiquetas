/* PCM Moreno - aplicação local, sem servidor ou dependências externas. */
const $ = selector => document.querySelector(selector);
const canvas = $('#labelCanvas');
const ctx = canvas.getContext('2d');
const COLORS = { navy:'#123a67', blue:'#006aa8', green:'#3c8c4b', ink:'#182b38', muted:'#617588', line:'#dbe5eb', pale:'#f4f7f8' };

const base = ['unit','manufacturer','model','serial','tag'];
const equipmentTypes = {
  motor: { label:'Motor El\u00e9trico', image:'assets/motor-eletrico.png', fields:[...base,'power','speedRpm','voltage','current','frequency','frame','ip','insulation','serviceFactor'] },
  redutor: { label:'Redutor', image:'assets/redutor.png', fields:[...base,'ratio','torqueNominal','inputSpeed','outputSpeed','pinionTeeth','crownTeeth','oil','oilCapacity','inputBearing','outputBearing','inputRetainer','outputRetainer'] },
  turbina: { label:'Turbina', image:'assets/turbina.png', fields:[...base,'speedRpm','power','admissionPressure','exhaustPressure','temperature','coupling','oil','oilCapacity'] },
  bombaCentrifuga: { label:'Bomba Centr\u00edfuga', image:'assets/bomba-centrifuga.png', fields:[...base,'rotor','mca','flow','speed','power','seal','frontBearing','rearBearing','frontRetainer','rearRetainer'] },
  bombaHelicoidal: { label:'Bomba Helicoidal', image:'assets/bomba-helicoidal.png', fields:[...base,'flow','pressure','speed','power','coupling','seal'] },
  bombaVacuo: { label:'Bomba de V\u00e1cuo', image:'assets/bomba-vacuo.png', fields:[...base,'mca','flow','speed','power','sealing','frontBearing','rearBearing'] }
};

const labels = {
  tag:'TAG', unit:'Unidade', manufacturer:'Fabricante', model:'Modelo', serial:'N\u00famero de S\u00e9rie',
  power:'Pot\u00eancia (CV)', speedRpm:'Rota\u00e7\u00e3o (RPM)', speed:'Rota\u00e7\u00e3o (n)', voltage:'Tens\u00e3o (V)', current:'Corrente (A)', frequency:'Frequ\u00eancia (Hz)', frame:'Carca\u00e7a', ip:'Grau de Prote\u00e7\u00e3o (IP)', insulation:'Classe de Isolamento', serviceFactor:'Fator de Servi\u00e7o',
  ratio:'Rela\u00e7\u00e3o de Redu\u00e7\u00e3o', torqueNominal:'Torque Nominal', inputSpeed:'Rota\u00e7\u00e3o de Entrada', outputSpeed:'Rota\u00e7\u00e3o de Sa\u00edda', pinionTeeth:'N\u00ba de Dentes do Pinh\u00e3o', crownTeeth:'N\u00ba de Dentes da Coroa', oil:'Tipo de \u00d3leo', oilCapacity:'Capacidade de \u00d3leo', inputBearing:'Rolamento de Entrada', outputBearing:'Rolamento de Sa\u00edda', inputRetainer:'Retentor de Entrada', outputRetainer:'Retentor de Sa\u00edda',
  rotor:'Rotor (\u00d8)', mca:'MCA', flow:'Vaz\u00e3o (Q)', seal:'Selo Mec\u00e2nico', frontBearing:'Rolamento Dianteiro', rearBearing:'Rolamento Traseiro', frontRetainer:'Retentor Dianteiro', rearRetainer:'Retentor Traseiro', pressure:'Press\u00e3o', coupling:'Acoplamento', admissionPressure:'Press\u00e3o de Admiss\u00e3o', exhaustPressure:'Press\u00e3o de Escape', temperature:'Temperatura', sealing:'Veda\u00e7\u00e3o'
};

let state = { type:'motor', values:defaults('motor'), photo:null };
let batch = [], rowIndex = 0, pendingHeaders = [], pendingRows = [];
const imageCache = {};
function defaults(type){ const values={}; equipmentTypes[type].fields.forEach(key=>values[key]=key==='unit'?'CEM':''); return values; }
function escapeHtml(value){ return String(value ?? '').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function norm(value){ return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''); }
function slug(value){ return String(value||'etiqueta').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'etiqueta'; }

function setType(type, keep=true){
  const previous=state.values; const values=defaults(type);
  if(keep) equipmentTypes[type].fields.forEach(key=>{ if(previous[key]) values[key]=previous[key]; });
  state={type,values,photo:null}; renderForm(); drawLabel();
}
function renderForm(){
  const select=$('#typeSelect');
  select.innerHTML=Object.entries(equipmentTypes).map(([id,item])=>`<option value="${id}">${item.label}</option>`).join('');
  select.value=state.type;
  const form=$('#dynamicFields'); form.innerHTML='';
  equipmentTypes[state.type].fields.forEach(key=>{
    const label=document.createElement('label'); label.className='field';
    label.innerHTML=`<span>${labels[key]}</span><input maxlength="80" data-key="${key}" value="${escapeHtml(state.values[key])}" placeholder="N\u00e3o informado">`;
    form.append(label);
  });
  form.querySelectorAll('input').forEach(input=>input.addEventListener('input',event=>{ state.values[event.target.dataset.key]=event.target.value; drawLabel(); }));
}
function loadImage(source){
  if(!source) return Promise.resolve(null);
  if(imageCache[source]) return imageCache[source];
  imageCache[source]=new Promise(resolve=>{ const image=new Image(); image.onload=()=>resolve(image); image.onerror=()=>resolve(null); image.src=source; });
  return imageCache[source];
}
function roundRect(x,y,w,h,r,fill,stroke){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();} }
function textFit(text,max,weight=700,base=22,min=10){ let size=base; do{ctx.font=`${weight} ${size}px Arial`;}while(ctx.measureText(String(text)).width>max&&--size>min); return size; }
function drawContain(image,x,y,w,h){ ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,20);ctx.clip();const scale=Math.min(w/image.width,h/image.height)*.90,iw=image.width*scale,ih=image.height*scale;ctx.drawImage(image,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore(); }

async function drawLabel(custom=state){
  const [equipmentImage,logo]=await Promise.all([loadImage(custom.photo||equipmentTypes[custom.type].image),loadImage('assets/logo-grupo-moreno.png')]);
  const type=equipmentTypes[custom.type], values=custom.values;
  ctx.clearRect(0,0,1800,1200); ctx.fillStyle='#fff';ctx.fillRect(0,0,1800,1200);
  roundRect(16,16,1768,1168,32,'#fff',COLORS.line); roundRect(16,16,1768,164,32,COLORS.navy);ctx.fillStyle=COLORS.navy;ctx.fillRect(16,140,1768,40);
  if(logo){ roundRect(42,30,630,112,18,'#fff');ctx.drawImage(logo,55,38,130,105);ctx.fillStyle=COLORS.navy;ctx.font='bold 39px Arial';ctx.fillText('USINA MORENO',210,83);ctx.fillStyle=COLORS.muted;ctx.font='18px Arial';ctx.fillText('PCM - GESTAO DE ATIVOS INDUSTRIAIS',212,113); }
  else {ctx.fillStyle=COLORS.green;ctx.beginPath();ctx.arc(88,84,29,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 46px Arial';ctx.fillText('USINA MORENO',138,92);}
  ctx.fillStyle='#fff';ctx.font='bold 24px Arial';ctx.fillText('ETIQUETA T\u00c9CNICA',1300,89);ctx.font='18px Arial';ctx.fillStyle='#dbe8f0';ctx.fillText('IDENTIFICA\u00c7\u00c3O DE EQUIPAMENTO',1300,120);
  roundRect(57,218,592,878,25,'#eaf3f8');
  if(equipmentImage) drawContain(equipmentImage,64,225,578,864); else {ctx.fillStyle='#dce8ee';ctx.fillRect(64,225,578,864);ctx.fillStyle=COLORS.muted;ctx.font='22px Arial';ctx.fillText('Foto do equipamento',230,650);}
  roundRect(64,225,578,864,21,null,'#b7cbd9');roundRect(78,1035,220,42,12,COLORS.navy);ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.fillText('FOTO DO EQUIPAMENTO',94,1062);
  ctx.fillStyle=COLORS.muted;ctx.font='15px Arial';ctx.fillText('Cadastro t\u00e9cnico PCM Moreno',64,1136);
  ctx.fillStyle=COLORS.muted;ctx.font='bold 17px Arial';ctx.fillText('EQUIPAMENTO',700,242);ctx.fillStyle=COLORS.ink;ctx.font=`bold ${textFit(type.label.toUpperCase(),980,700,40,16)}px Arial`;ctx.fillText(type.label.toUpperCase(),700,290);
  const subtitle=values.model||'Cadastro t\u00e9cnico do equipamento';ctx.fillStyle=COLORS.muted;ctx.font=`${textFit(subtitle,980,400,20,11)}px Arial`;ctx.fillText(subtitle,700,323);
  roundRect(700,352,1040,122,18,COLORS.blue);ctx.fillStyle='#d8f0e0';ctx.font='bold 18px Arial';ctx.fillText('TAG',728,385);ctx.fillStyle='#fff';ctx.font=`bold ${textFit(values.tag||'SEM TAG',970,700,50,16)}px Arial`;ctx.fillText(values.tag||'SEM TAG',728,440);
  const fields=type.fields.filter(key=>key!=='tag'); const cardH=64, pitch=70, baseY=500;
  fields.forEach((key,index)=>{const column=index%2,row=Math.floor(index/2),x=700+column*510,y=baseY+row*pitch,value=String(values[key]||'-');roundRect(x,y,488,cardH,12,COLORS.pale,COLORS.line);ctx.fillStyle=COLORS.muted;ctx.font='bold 13px Arial';ctx.fillText(labels[key].toUpperCase(),x+18,y+20);ctx.fillStyle=COLORS.ink;ctx.font=`bold ${textFit(value,450,700,20,10)}px Arial`;ctx.fillText(value,x+18,y+47);});
  ctx.fillStyle=COLORS.navy;ctx.font='bold 15px Arial';ctx.fillText('USINA MORENO',1510,1164);
}

function downloadCanvas(type='png',name){ canvas.toBlob(blob=>{const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`${slug(name||state.values.tag)}.${type==='jpeg'?'jpg':'png'}`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);},type==='jpeg'?'image/jpeg':'image/png',.96); }

function parseCSV(text){
  const rows=[];let row=[],value='',quoted=false;
  const separator=(text.split(/\r?\n/)[0].match(/;/g)||[]).length>(text.split(/\r?\n/)[0].match(/,/g)||[]).length?';':',';
  for(let index=0;index<text.length;index++){const char=text[index],next=text[index+1];if(char==='"'&&quoted&&next==='"'){value+='"';index++;}else if(char==='"'){quoted=!quoted;}else if(char===separator&&!quoted){row.push(value.trim());value='';}else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&next==='\n')index++;row.push(value.trim());if(row.some(cell=>cell!==''))rows.push(row);row=[];value='';}else value+=char;}row.push(value.trim());if(row.some(cell=>cell!==''))rows.push(row);return rows;
}
async function unzipXlsx(file){
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);let end=-1;for(let i=bytes.length-22;i>=0&&i>bytes.length-66000;i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}if(end<0)throw Error('Arquivo XLSX inv\u00e1lido.');let position=view.getUint32(end+16,true),count=view.getUint16(end+10,true),files={};
  for(let n=0;n<count;n++){if(view.getUint32(position,true)!==0x02014b50)break;const method=view.getUint16(position+10,true),compressed=view.getUint32(position+20,true),nameLength=view.getUint16(position+28,true),extraLength=view.getUint16(position+30,true),commentLength=view.getUint16(position+32,true),offset=view.getUint32(position+42,true),name=new TextDecoder().decode(bytes.slice(position+46,position+46+nameLength)),localNameLength=view.getUint16(offset+26,true),localExtraLength=view.getUint16(offset+28,true),raw=bytes.slice(offset+30+localNameLength+localExtraLength,offset+30+localNameLength+localExtraLength+compressed);let data;if(method===0)data=raw;else if(method===8){const stream=new DecompressionStream('deflate-raw');data=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(stream)).arrayBuffer());}else throw Error('Compacta\u00e7\u00e3o XLSX n\u00e3o suportada.');files[name]=new TextDecoder().decode(data);position+=46+nameLength+extraLength+commentLength;}return files;
}
const unzipXlsxBase=unzipXlsx;
unzipXlsx=async file=>{const files=await unzipXlsxBase(file);Object.keys(files).forEach(key=>{files[`xl/${key}`]=files[key];});return files;};
function xlsxRows(files){
  const parse=text=>new DOMParser().parseFromString(text,'application/xml'),nodes=(root,name)=>[...root.getElementsByTagNameNS('*',name)];
  const shared=nodes(parse(files['xl/sharedStrings.xml']||'<sst/>'),'si').map(node=>node.textContent||'');const workbook=parse(files['xl/workbook.xml']||'<workbook/>'),rels=parse(files['xl/_rels/workbook.xml.rels']||'<Relationships/>'),sheets=nodes(workbook,'sheet');
  const selected=sheets.find(sheet=>/cadastro|equipamento/i.test(sheet.getAttribute('name')||''))||sheets[0],relId=selected?.getAttribute('r:id')||selected?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),relation=nodes(rels,'Relationship').find(item=>item.getAttribute('Id')===relId),target=relation?.getAttribute('Target'),key=target?`xl/${target.replace(/^\//,'')}`:Object.keys(files).find(name=>/^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  return nodes(parse(files[key]||'<worksheet/>'),'row').map(row=>{const result=[];nodes(row,'c').forEach(cell=>{const column=(cell.getAttribute('r').match(/[A-Z]+/)[0].split('').reduce((total,letter)=>total*26+letter.charCodeAt(0)-64,0)-1),type=cell.getAttribute('t'),value=nodes(cell,'v')[0]?.textContent||nodes(cell,'t')[0]?.textContent||'';result[column]=type==='s'?shared[Number(value)]:value;});return result;});
}
const aliases={
  type:['tipo','tipodeequipamento'],tag:['tag'],unit:['unidade'],manufacturer:['fabricante'],model:['modelo'],serial:['numerodeserie','serie','nserie'],power:['potencia','potenciacv'],speedRpm:['rotacao','rotacaorpm'],speed:['rotacaon','rotacao'],voltage:['tensao','tensaov'],current:['corrente','correntea'],frequency:['frequencia','frequenciahz'],frame:['carcaca'],ip:['ip','graudeprotecaoip','graudeprotecao'],insulation:['classedeisolamento'],serviceFactor:['fatordeservico'],ratio:['relacaodereducao'],torqueNominal:['torquenominal','torque'],inputSpeed:['rotacaodeentrada'],outputSpeed:['rotacaodesaida'],pinionTeeth:['ndentesdopinhao','dentesdopinhao'],crownTeeth:['ndentesdacoroa','dentesdacoroa'],oil:['tipodeoleo'],oilCapacity:['capacidadedeoleo'],inputBearing:['rolamentodeentrada','rolamentoentrada'],outputBearing:['rolamentodesaida','rolamentosaida'],inputRetainer:['retentordeentrada'],outputRetainer:['retentordesaida'],rotor:['rotor','rotord'],mca:['mca'],flow:['vazao','vazaoq'],seal:['selomecanico'],frontBearing:['rolamentodianteiro'],rearBearing:['rolamentotraseiro'],frontRetainer:['retentordianteiro'],rearRetainer:['retentortraseiro'],pressure:['pressao'],coupling:['acoplamento'],admissionPressure:['pressaodeadmissao'],exhaustPressure:['pressaodeescape'],temperature:['temperatura'],sealing:['vedacao']
};
aliases.type.push('tipodoequipamento');
function inferMapping(headers){const map={};Object.entries(aliases).forEach(([key,names])=>{const index=headers.findIndex(header=>names.includes(norm(header)));if(index>=0)map[key]=index;});return map;}
function resolveType(value){const text=norm(value);if(text.includes('turb'))return'turbina';if(text.includes('helic'))return'bombaHelicoidal';if(text.includes('vacuo'))return'bombaVacuo';if(text.includes('centrif'))return'bombaCentrifuga';if(text.includes('redut'))return'redutor';return'motor';}
function populateBatch(mapping){batch=pendingRows.map(row=>{const type=resolveType(row[mapping.type]||''),values=defaults(type);equipmentTypes[type].fields.forEach(key=>{if(mapping[key]!==undefined&&row[mapping[key]]!==undefined&&String(row[mapping[key]]).trim()!=='')values[key]=String(row[mapping[key]]).trim();});return {type,values,photo:null};});rowIndex=0;loadRow();$('#batchStatus').textContent=`${batch.length} equipamentos carregados`;$('#generateAll').disabled=false;$('#previousRow').disabled=false;$('#nextRow').disabled=false;}
function showMapping(){const automatic=inferMapping(pendingHeaders),saved=JSON.parse(localStorage.getItem('pcm-mapping')||'{}'),targets=['type',...Object.keys(labels)];$('#mappingList').innerHTML=targets.map(target=>{const selected=automatic[target]??saved[target]??'';return `<div class="mapping-row"><label>${target==='type'?'Tipo do Equipamento':labels[target]}</label><select data-target="${target}"><option value="">N\u00e3o mapear</option>${pendingHeaders.map((header,index)=>`<option value="${index}" ${String(selected)===String(index)?'selected':''}>${escapeHtml(header)}</option>`).join('')}</select></div>`;}).join('');$('#mappingDialog').showModal();}
async function importFile(file){const rows=file.name.toLowerCase().endsWith('.csv')?parseCSV(await file.text()):file.name.toLowerCase().endsWith('.xlsx')?xlsxRows(await unzipXlsx(file)):null;if(!rows)throw Error('Use uma planilha XLSX ou CSV.');const headerRow=rows.findIndex(row=>row.some(value=>aliases.type.includes(norm(value)))&&row.some(value=>aliases.tag.includes(norm(value))));if(headerRow<0)throw Error('N\u00e3o encontrei os cabe\u00e7alhos Tipo do Equipamento e TAG.');pendingHeaders=rows[headerRow].map((header,index)=>header||`Coluna ${index+1}`);pendingRows=rows.slice(headerRow+1).filter(row=>row.some(value=>String(value||'').trim()));if(!pendingRows.length)throw Error('A planilha n\u00e3o possui linhas de dados.');const mapping=inferMapping(pendingHeaders);if(mapping.type!==undefined&&mapping.tag!==undefined)populateBatch(mapping);else showMapping();}
function applyMapping(){const mapping={};document.querySelectorAll('[data-target]').forEach(select=>{if(select.value!=='')mapping[select.dataset.target]=Number(select.value);});localStorage.setItem('pcm-mapping',JSON.stringify(mapping));$('#mappingDialog').close();populateBatch(mapping);}
function loadRow(){state=JSON.parse(JSON.stringify(batch[rowIndex]));renderForm();drawLabel();$('#recordStatus').textContent=`Lote: ${rowIndex+1} de ${batch.length}`;}

function crc32(bytes){let crc=~0;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return(~crc)>>>0;}
function u16(value){return[value&255,(value>>>8)&255];} function u32(value){return[value&255,(value>>>8)&255,(value>>>16)&255,(value>>>24)&255];}
function zipStore(entries){const chunks=[],central=[];let offset=0;for(const entry of entries){const name=new TextEncoder().encode(entry.name),data=entry.data,crc=crc32(data),local=new Uint8Array([80,75,3,4,...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...name]);chunks.push(local,data);central.push(new Uint8Array([80,75,1,2,...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...name]));offset+=local.length+data.length;}const centralSize=central.reduce((sum,item)=>sum+item.length,0),end=new Uint8Array([80,75,5,6,...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(centralSize),...u32(offset),...u16(0)]);return new Blob([...chunks,...central,end],{type:'application/zip'});}
async function generateAll(){if(!batch.length)return;const button=$('#generateAll'),label=button.textContent;button.disabled=true;button.textContent='Gerando...';const entries=[];for(let index=0;index<batch.length;index++){await drawLabel(batch[index]);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));entries.push({name:`${slug(batch[index].values.tag||`etiqueta-${index+1}`)}.png`,data:new Uint8Array(await blob.arrayBuffer())});}await drawLabel();const link=document.createElement('a');link.href=URL.createObjectURL(zipStore(entries));link.download='etiquetas-pcm-moreno.zip';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);button.disabled=false;button.textContent=label;}
function printLabel(){const data=canvas.toDataURL('image/png'),frame=document.createElement('iframe');frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';document.body.appendChild(frame);const doc=frame.contentDocument;doc.open();doc.write(`<!doctype html><style>@page{size:6in 4in;margin:0}body{margin:0}img{width:6in;height:4in;display:block}</style><img id="label" src="${data}"><script>label.onload=()=>setTimeout(()=>print(),80)<\/script>`);doc.close();setTimeout(()=>frame.remove(),60000);}

$('#typeSelect').addEventListener('change',event=>setType(event.target.value));
$('#imageInput').addEventListener('change',event=>{const file=event.target.files[0];if(file){state.photo=URL.createObjectURL(file);drawLabel();}});
$('#spreadsheetInput').addEventListener('change',async event=>{try{await importFile(event.target.files[0]);}catch(error){alert(error.message);}});
$('#applyMapping').addEventListener('click',applyMapping); $('#previousRow').addEventListener('click',()=>{if(batch.length){rowIndex=(rowIndex-1+batch.length)%batch.length;loadRow();}}); $('#nextRow').addEventListener('click',()=>{if(batch.length){rowIndex=(rowIndex+1)%batch.length;loadRow();}}); $('#generateAll').addEventListener('click',generateAll); $('#pngButton').addEventListener('click',()=>downloadCanvas('png')); $('#jpgButton').addEventListener('click',()=>downloadCanvas('jpeg')); $('#pdfButton').addEventListener('click',printLabel); $('#printButton').addEventListener('click',printLabel); $('#helpButton').addEventListener('click',()=>$('#helpDialog').showModal());
renderForm(); drawLabel();
