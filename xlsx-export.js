/* V6 native browser .xlsx writer (no library, no CDN, works on iPhone Safari).
 * Supports cell styles, merged cells, frozen panes, column widths and autofilter.
 * A cell is either a plain value or {v:value, s:styleName}.
 */
const xml=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export function col(i){let x='';for(i++;i>0;i=Math.floor((i-1)/26))x=String.fromCharCode(65+(i-1)%26)+x;return x;}

// ---- Styles -------------------------------------------------------------
const FONTS=[
 '<font><sz val="10"/><color rgb="FF13263B"/><name val="Aptos"/></font>',                 //0 normal
 '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Aptos"/></font>',            //1 bold white
 '<font><b/><sz val="16"/><color rgb="FF0F2742"/><name val="Aptos"/></font>',            //2 title
 '<font><sz val="10"/><color rgb="FF5B6F85"/><name val="Aptos"/></font>',                //3 meta grey
 '<font><b/><sz val="10"/><color rgb="FF0B6B63"/><name val="Aptos"/></font>',            //4 teal bold
 '<font><b/><sz val="10"/><color rgb="FFA85D12"/><name val="Aptos"/></font>',            //5 amber bold
 '<font><b/><sz val="10"/><color rgb="FFB23A48"/><name val="Aptos"/></font>',            //6 red bold
 '<font><sz val="10"/><color rgb="FF94A3B8"/><name val="Aptos"/></font>',                //7 light grey
 '<font><b/><sz val="10"/><color rgb="FF0F2742"/><name val="Aptos"/></font>',            //8 navy bold
 '<font><i/><sz val="9"/><color rgb="FF6B7F95"/><name val="Aptos"/></font>',             //9 note
 '<font><b/><sz val="10"/><color rgb="FF000000"/><name val="Arial"/></font>',            //10 card bold
 '<font><sz val="9"/><color rgb="FF595959"/><name val="Consolas"/></font>',              //11 card cell
 '<font><b/><sz val="10"/><color rgb="FFFF0000"/><name val="Consolas"/></font>',         //12 card late red
];
const fill=(rgb)=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
const FILLS=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',
 fill('0F2742'),fill('E6F6F4'),fill('FDF1E3'),fill('FBECEE'),fill('EEF2F6'),fill('3B5573'),fill('DCEFEC'),fill('F7F9FC'),fill('CCFFFF')];
const BORDERS=['<border><left/><right/><top/><bottom/><diagonal/></border>',
 '<border><left style="thin"><color rgb="FFD5DEE8"/></left><right style="thin"><color rgb="FFD5DEE8"/></right><top style="thin"><color rgb="FFD5DEE8"/></top><bottom style="thin"><color rgb="FFD5DEE8"/></bottom><diagonal/></border>',
 '<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="medium"><color rgb="FF009A00"/></top><bottom style="medium"><color rgb="FF009A00"/></bottom><diagonal/></border>',
 '<border><left/><right/><top/><bottom style="medium"><color rgb="FF009A00"/></bottom><diagonal/></border>'];
// name: [font, fill, border, horizontal, numFmt, wrap]
const STYLE_DEFS={
 base:[0,0,0,null,0],
 head:[1,2,1,'center',0,1],
 headWeekend:[1,7,1,'center',0,1],
 title:[2,0,0,null,0],
 meta:[3,0,0,null,0],
 text:[0,0,1,'left',0],
 textAlt:[0,9,1,'left',0],
 center:[0,0,1,'center',0],
 present:[4,3,1,'center',0],
 late:[5,4,1,'center',0],
 absent:[6,5,1,'center',0],
 off:[7,6,1,'center',0],
 blank:[0,0,1,'center',0],
 total:[8,8,1,'center',0],
 totalLabel:[8,8,1,'right',0],
 hours:[0,0,1,'center',2],
 hoursTotal:[8,8,1,'center',2],
 note:[9,0,0,null,0],
 cardHead:[10,10,2,'left',0],cardHeadC:[10,10,2,'center',0],cardCell:[11,0,2,'center',0],cardLate:[12,0,2,'center',0],cardSig:[10,0,3,'left',0],
 legendPresent:[4,3,1,'center',0],legendLate:[5,4,1,'center',0],legendAbsent:[6,5,1,'center',0],legendOff:[7,6,1,'center',0],
};
const STYLE_NAMES=Object.keys(STYLE_DEFS);const S=Object.fromEntries(STYLE_NAMES.map((n,i)=>[n,i]));
function stylesXml(){
 const xfs=STYLE_NAMES.map(n=>{const [f,fi,b,h,num,wrap]=STYLE_DEFS[n];
  const align=h||wrap?`<alignment ${h?`horizontal="${h}" `:''}vertical="center"${wrap?' wrapText="1"':''}/>`:'<alignment vertical="center"/>';
  return `<xf numFmtId="${num}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${num?' applyNumberFormat="1"':''}>${align}</xf>`;}).join('');
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${FONTS.length}">${FONTS.join('')}</fonts><fills count="${FILLS.length}">${FILLS.join('')}</fills><borders count="${BORDERS.length}">${BORDERS.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${STYLE_NAMES.length}">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

// ---- Sheet --------------------------------------------------------------
function cellXml(ref,cell){
 const c=cell&&typeof cell==='object'&&!(cell instanceof Date)?cell:{v:cell};const s=S[c.s||'base']??0;const v=c.v;
 if(v==null||v==='')return s?`<c r="${ref}" s="${s}"/>`:'';
 if(typeof v==='number'&&Number.isFinite(v))return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
 return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
}
function sheetXml({rows,widths=[],merges=[],freeze=null,filter=null,heights={},landscape=false,breaks=[]}){
 const pane=freeze?`<pane${freeze.col?` xSplit="${freeze.col}"`:''}${freeze.row?` ySplit="${freeze.row}"`:''} topLeftCell="${col(freeze.col||0)}${(freeze.row||0)+1}" activePane="${freeze.row&&freeze.col?'bottomRight':freeze.row?'bottomLeft':'topRight'}" state="frozen"/>`:'';
 const cols=widths.length?`<cols>${widths.map((w,j)=>`<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:'';
 const data=rows.map((r,i)=>`<row r="${i+1}"${heights[i]?` ht="${heights[i]}" customHeight="1"`:''}>${(r||[]).map((cell,j)=>cellXml(col(j)+(i+1),cell)).join('')}</row>`).join('');
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>${cols}<sheetData>${data}</sheetData>${filter?`<autoFilter ref="${filter}"/>`:''}${merges.length?`<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:''}<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="${landscape?'landscape':'portrait'}" fitToWidth="1" fitToHeight="0"/>${breaks.length?`<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map(b=>`<brk id="${b}" max="16383" man="1"/>`).join('')}</rowBreaks>`:''}</worksheet>`;
}
const safeSheetName=(n,i)=>(String(n||`Sheet${i+1}`).replace(/[\[\]:*?\/\\]/g,' ').slice(0,31))||`Sheet${i+1}`;

// ---- ZIP STORE writer ---------------------------------------------------
const encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):(c>>>1);return c>>>0;});
function crc32(bytes){let c=0xffffffff;for(const x of bytes)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function u16(view,p,n){view.setUint16(p,n,true);}function u32(view,p,n){view.setUint32(p,n>>>0,true);}
export function makeZip(files){const chunks=[],directory=[];let offset=0;
 for(const [name,content] of files){const fileName=encoder.encode(name),body=encoder.encode(content),crc=crc32(body);
  const local=new Uint8Array(30+fileName.length),v=new DataView(local.buffer);u32(v,0,0x04034b50);u16(v,4,20);u16(v,6,0x0800);u16(v,8,0);u32(v,14,crc);u32(v,18,body.length);u32(v,22,body.length);u16(v,26,fileName.length);local.set(fileName,30);
  chunks.push(local,body);const central=new Uint8Array(46+fileName.length),cv=new DataView(central.buffer);u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u16(cv,8,0x0800);u32(cv,16,crc);u32(cv,20,body.length);u32(cv,24,body.length);u16(cv,28,fileName.length);u32(cv,42,offset);central.set(fileName,46);directory.push(central);offset+=local.length+body.length;
 }
 const dirSize=directory.reduce((sum,a)=>sum+a.length,0),end=new Uint8Array(22),dv=new DataView(end.buffer);u32(dv,0,0x06054b50);u16(dv,8,files.length);u16(dv,10,files.length);u32(dv,12,dirSize);u32(dv,16,offset);
 return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

/** Build the workbook files. sheets: [{name, rows, widths, merges, freeze, filter, heights, landscape}] */
export function buildWorkbookFiles(sheets){
 const files=[];const add=(p,v)=>files.push([p,v]);
 add('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
 add('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 const defined=sheets.map((s,i)=>s.printTitles?`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${safeSheetName(s.name,i).replace(/'/g,"''")}'!${s.printTitles}</definedName>`:'').join('')+
  sheets.map((s,i)=>s.filter?`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${safeSheetName(s.name,i).replace(/'/g,"''")}'!${s.filter.replace(/([A-Z]+)(\d+)/g,'$$$1$$$2')}</definedName>`:'').join('');
 add('xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xml(safeSheetName(s.name,i))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets>${defined?`<definedNames>${defined}</definedNames>`:''}</workbook>`);
 add('xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
 add('xl/styles.xml',stylesXml());
 sheets.forEach((s,i)=>add(`xl/worksheets/sheet${i+1}.xml`,sheetXml(s)));
 return files;
}

export async function downloadWorkbook({fileName,sheets,linkText='↧ Download not started? Tap here'}){
 const blob=makeZip(buildWorkbookFiles(sheets)),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=fileName;a.id='exportExcelLink';a.className='btn small';a.textContent=linkText;
 document.getElementById('exportExcelLink')?.remove();
 (document.getElementById('exportExcel')?.parentElement||document.body).append(a);
 a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},120000);
}
