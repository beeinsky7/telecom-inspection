/* Offline ZIP/XLSX writer; no external server or libraries. */
(()=>{
const te=new TextEncoder();
const u16=(n)=>new Uint8Array([n&255,(n>>>8)&255]);
const u32=(n)=>new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]);
function concat(arr){let len=arr.reduce((n,x)=>n+x.length,0),r=new Uint8Array(len),p=0;for(let x of arr){r.set(x,p);p+=x.length;}return r;}
let crcTable=[];for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?0xEDB88320^(c>>>1):c>>>1;crcTable[i]=c>>>0;}
function crc(bytes){let c=0xFFFFFFFF;for(let b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
async function toBytes(data){if(data instanceof Uint8Array)return data;if(data instanceof Blob)return new Uint8Array(await data.arrayBuffer());if(typeof data==='string')return te.encode(data);throw Error('Invalid zip entry');}
async function zip(entries){let locals=[],dirs=[],offset=0;for(let [name,data] of entries){let n=te.encode(name),b=await toBytes(data),c=crc(b),flags=2048;let local=concat([u32(0x04034b50),u16(20),u16(flags),u16(0),u16(0),u16(0),u32(c),u32(b.length),u32(b.length),u16(n.length),u16(0),n,b]);locals.push(local);dirs.push(concat([u32(0x02014b50),u16(20),u16(20),u16(flags),u16(0),u16(0),u16(0),u32(c),u32(b.length),u32(b.length),u16(n.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),n]));offset+=local.length;}let dir=concat(dirs);return new Blob([...locals,dir,concat([u32(0x06054b50),u16(0),u16(0),u16(dirs.length),u16(dirs.length),u32(dir.length),u32(offset),u16(0)])],{type:'application/zip'});}
function esc(s){return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');}
function dataBytes(u){let base=(u||'').split(',')[1];if(!base)return new Uint8Array();let b=atob(base),v=new Uint8Array(b.length);for(let i=0;i<b.length;i++)v[i]=b.charCodeAt(i);return v;}
function xmlCell(col,row,value,style=0){return `<c r="${col}${row}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;}
async function makeXlsx(site,mode,year,photos,layout){const per=2*layout,pages=[];for(let i=0;i<photos.length;i+=per)pages.push(photos.slice(i,i+per));if(!pages.length)pages.push([]);let entries=[],wbSheets=[],rels=[],contentTypes=[];
const root='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
let imageNum=0;
for(let pi=0;pi<pages.length;pi++){
 let page=pages[pi],idx=pi+1,rows=[],pics=[],drawrels=[];
 rows.push(`<row r="1" ht="30" customHeight="1">${xmlCell('A',1,'정보통신설비 점검 사진첩',1)}</row>`);
 rows.push(`<row r="2" ht="32" customHeight="1">${xmlCell('A',2,`${site}  |  ${year}년  |  ${mode}  |  ${idx}/${pages.length}페이지`,2)}</row>`);
 rows.push(`<row r="3" ht="22" customHeight="1">${xmlCell('A',3,'왼쪽 사진',2)}${xmlCell('B',3,'오른쪽 사진',2)}</row>`);
 for(let r=0;r<layout;r++){
  let photoRow=4+r*2,capRow=photoRow+1;
  rows.push(`<row r="${photoRow}" ht="112" customHeight="1">${xmlCell('A',photoRow,'',3)}${xmlCell('B',photoRow,'',3)}</row>`);
  let cs=[];
  for(let col=0;col<2;col++){
   let p=page[r*2+col];if(!p)continue;let C=col===0?'A':'B';cs.push(xmlCell(C,capRow,`${p.equipment} / ${p.item}\n${p.caption||''}`,4));
   imageNum++;entries.push([`xl/media/image${imageNum}.jpg`,dataBytes(p.data)]);
   let rid=drawrels.length+1;drawrels.push(`<Relationship Id="rId${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${imageNum}.jpg"/>`);
   pics.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>120000</xdr:colOff><xdr:row>${photoRow-1}</xdr:row><xdr:rowOff>40000</xdr:rowOff></xdr:from><xdr:ext cx="2620000" cy="1300000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${rid}" name="Photo ${imageNum}" descr="${esc(p.item)}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${rid}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2620000" cy="1300000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
  }
  rows.push(`<row r="${capRow}" ht="38" customHeight="1">${cs.join('')}</row>`);
 }
 let sh=`${root}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:B${3+layout*2}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="2" width="46" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><printOptions horizontalCentered="1"/><pageMargins left="0.18" right="0.18" top="0.24" bottom="0.24" header="0" footer="0"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/><drawing r:id="rId1"/></worksheet>`;
 entries.push([`xl/worksheets/sheet${idx}.xml`,sh]);entries.push([`xl/worksheets/_rels/sheet${idx}.xml.rels`,`${root}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${idx}.xml"/></Relationships>`]);
 entries.push([`xl/drawings/drawing${idx}.xml`,`${root}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${pics.join('')}</xdr:wsDr>`]);
 entries.push([`xl/drawings/_rels/drawing${idx}.xml.rels`,`${root}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawrels.join('')}</Relationships>`]);
 wbSheets.push(`<sheet name="사진첩_${idx}" sheetId="${idx}" r:id="rId${idx}"/>`);
 rels.push(`<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx}.xml"/>`);
 contentTypes.push(`<Override PartName="/xl/worksheets/sheet${idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/drawings/drawing${idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
 }
 rels.push(`<Relationship Id="rId${pages.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);
 entries.push(['[Content_Types].xml',`${root}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${contentTypes.join('')}</Types>`]);
 entries.push(['_rels/.rels',`${root}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`]);
 entries.push(['xl/workbook.xml',`${root}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wbSheets.join('')}</sheets><calcPr calcId="191029"/></workbook>`]);
 entries.push(['xl/_rels/workbook.xml.rels',`${root}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`]);
 entries.push(['xl/styles.xml',`${root}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="10"/><name val="Malgun Gothic"/></font><font><b/><sz val="17"/><color rgb="FFFFFFFF"/><name val="Malgun Gothic"/></font><font><b/><sz val="10"/><color rgb="FF17426F"/><name val="Malgun Gothic"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17426F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD7E1EC"/></left><right style="thin"><color rgb="FFD7E1EC"/></right><top style="thin"><color rgb="FFD7E1EC"/></top><bottom style="thin"><color rgb="FFD7E1EC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs></styleSheet>`]);
 return await zip(entries);
}
window.TelecomFiles={zip,makeXlsx,dataBytes};
})();
