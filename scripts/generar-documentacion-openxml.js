'use strict';

const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(__dirname, 'generar-documentacion-entrega.ps1'), 'utf8');
const outputDir = path.join(root, 'output', 'documentacion');
const output = path.join(outputDir, 'Documentacion-final-Bombones-El-Principe.docx');
fs.mkdirSync(outputDir, { recursive: true });

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unquote = (s) => s.replace(/''/g, "'");
const strings = (s) => [...s.matchAll(/'((?:[^']|'')*)'/g)].map((m) => unquote(m[1]));

const bodySource = source.slice(source.indexOf('# Portada'), source.indexOf('# Actualizacion de campos'));
const lines = bodySource.split(/\r?\n/);
const ops = [];

for (let i = 0; i < lines.length; i += 1) {
  const line = lines[i].trim();
  let m;
  if (line.startsWith('Add-Table ')) {
    let block = line;
    while (!/\|\s*Out-Null\s*$/.test(block) && i + 1 < lines.length) block += `\n${lines[++i].trim()}`;
    const groups = [...block.matchAll(/@\(([^()]*)\)/gs)].map((x) => strings(x[1])).filter((x) => x.length);
    if (groups.length >= 2) ops.push({ type: 'table', headers: groups[0], rows: groups.slice(1) });
    continue;
  }
  if ((m = line.match(/^Add-Heading\s+'((?:[^']|'')*)'\s+(\d+)/))) {
    ops.push({ type: 'heading', text: unquote(m[1]), level: Number(m[2]) }); continue;
  }
  if ((m = line.match(/^Add-Bullet\s+'((?:[^']|'')*)'/))) {
    ops.push({ type: 'bullet', text: unquote(m[1]) }); continue;
  }
  if ((m = line.match(/^Add-Numbered\s+'((?:[^']|'')*)'/))) {
    ops.push({ type: 'number', text: unquote(m[1]) }); continue;
  }
  if (line.startsWith('Add-PageBreak')) { ops.push({ type: 'break' }); continue; }
  if (line.startsWith('Add-Paragraph')) {
    const textMatch = line.match(/-Text\s+'((?:[^']|'')*)'/) || line.match(/^Add-Paragraph\s+'((?:[^']|'')*)'/);
    if (!textMatch) continue;
    const text = unquote(textMatch[1]);
    const styleMatch = line.match(/-Style\s+'([^']+)'/);
    const alignMatch = line.match(/-Align\s+(\d+)/);
    ops.push({
      type: styleMatch?.[1] === 'Title' ? 'title' : styleMatch?.[1] === 'Subtitle' ? 'subtitle' : 'paragraph',
      text,
      bold: /-Bold\s+\$true/.test(line),
      align: alignMatch ? Number(alignMatch[1]) : 0,
    });
  }
}

function run(text, opts = {}) {
  const props = [];
  if (opts.bold) props.push('<w:b/>');
  if (opts.size) props.push(`<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>`);
  if (opts.color) props.push(`<w:color w:val="${opts.color}"/>`);
  return `<w:r><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/>${props.join('')}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

function paragraph(text, opts = {}) {
  const pPr = [];
  if (opts.style) pPr.push(`<w:pStyle w:val="${opts.style}"/>`);
  if (opts.align !== undefined) pPr.push(`<w:jc w:val="${opts.align === 1 ? 'center' : opts.align === 2 ? 'right' : 'left'}"/>`);
  if (opts.numId) pPr.push(`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${opts.numId}"/></w:numPr>`);
  pPr.push(`<w:spacing w:before="${opts.before || 0}" w:after="${opts.after ?? 120}" w:line="276" w:lineRule="auto"/>`);
  if (opts.keep) pPr.push('<w:keepNext/>');
  return `<w:p><w:pPr>${pPr.join('')}</w:pPr>${run(text, opts)}</w:p>`;
}

function table(headers, rows) {
  const cols = headers.length;
  const widths = cols === 2 ? [2600, 6500] : cols === 3 ? [1850, 3850, 3400] : Array(cols).fill(Math.floor(9100 / cols));
  const cell = (text, width, header, shade) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="center"/><w:tcMar><w:top w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar>${header ? '<w:shd w:fill="244A69"/>' : shade ? '<w:shd w:fill="F2F6F9"/>' : ''}</w:tcPr>${paragraph(text, { bold: header, color: header ? 'FFFFFF' : '000000', size: 18, after: 20 })}</w:tc>`;
  const rowXml = [`<w:tr><w:trPr><w:tblHeader/></w:trPr>${headers.map((h, i) => cell(h, widths[i], true, false)).join('')}</w:tr>`];
  rows.forEach((row, r) => rowXml.push(`<w:tr>${headers.map((_, i) => cell(row[i] || '', widths[i], false, r % 2 === 1)).join('')}</w:tr>`));
  return `<w:tbl><w:tblPr><w:tblW w:w="9100" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="D9D9D9"/><w:left w:val="single" w:sz="4" w:color="D9D9D9"/><w:bottom w:val="single" w:sz="4" w:color="D9D9D9"/><w:right w:val="single" w:sz="4" w:color="D9D9D9"/><w:insideH w:val="single" w:sz="4" w:color="D9D9D9"/><w:insideV w:val="single" w:sz="4" w:color="D9D9D9"/></w:tblBorders></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rowXml.join('')}</w:tbl>${paragraph('', { after: 100 })}`;
}

const content = [];
for (const op of ops) {
  if (op.type === 'break') content.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  else if (op.type === 'title') content.push(paragraph(op.text, { style: 'Title', align: op.align, after: 300 }));
  else if (op.type === 'subtitle') content.push(paragraph(op.text, { style: 'Subtitle', align: op.align, after: 260 }));
  else if (op.type === 'heading') {
    content.push(paragraph(op.text, { style: `Heading${op.level}`, keep: true, before: 220, after: 100 }));
    if (op.text === 'Contenido') {
      content.push('<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>Actualice este campo al abrir el documento</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>');
    }
  } else if (op.type === 'bullet') content.push(paragraph(op.text, { numId: 1, after: 55 }));
  else if (op.type === 'number') content.push(paragraph(op.text, { numId: 2, after: 65 }));
  else if (op.type === 'table') content.push(table(op.headers, op.rows));
  else content.push(paragraph(op.text, { bold: op.bold, align: op.align, after: 120 }));
}

const zip = new JSZip();
zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`);
zip.folder('_rels').file('.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);
zip.folder('docProps').file('core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Manual de entrega del sistema Bombones El Principe</dc:title><dc:subject>Documentacion funcional tecnica y operativa</dc:subject><dc:creator>Equipo de desarrollo</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">2026-10-26T00:00:00Z</dcterms:created></cp:coreProperties>`);
zip.folder('docProps').file('app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Office Word</Application><Company>Bombones El Principe</Company></Properties>`);

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="21"/><w:color w:val="000000"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:after="300"/><w:jc w:val="center"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos Display" w:hAnsi="Aptos Display"/><w:b/><w:sz w:val="60"/><w:color w:val="000000"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:after="260"/><w:jc w:val="center"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos Display" w:hAnsi="Aptos Display"/><w:sz w:val="30"/><w:color w:val="000000"/></w:rPr></w:style>${[1,2,3].map((l) => `<w:style w:type="paragraph" w:styleId="Heading${l}"><w:name w:val="heading ${l}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:outlineLvl w:val="${l-1}"/><w:spacing w:before="${l===1?280:200}" w:after="100"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos Display" w:hAnsi="Aptos Display"/><w:b/><w:sz w:val="${l===1?36:l===2?27:23}"/><w:color w:val="000000"/></w:rPr></w:style>`).join('')}</w:styles>`;
zip.folder('word').file('styles.xml', styles);
zip.folder('word').file('numbering.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="720"/></w:tabs><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol"/></w:rPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="720"/></w:tabs><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`);
zip.folder('word').file('header1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${paragraph('Bombones El Principe   Manual de entrega del sistema', { align: 2, color: '777777', size: 16, after: 0 })}</w:hdr>`);
zip.folder('word').file('footer1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run('Documento de entrega   ', { color: '777777', size: 16 })}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`);
zip.folder('word').folder('_rels').file('document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`);
zip.folder('word').file('document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${content.join('')}<w:sectPr><w:headerReference w:type="default" r:id="rId3"/><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1247" w:right="1247" w:bottom="1134" w:left="1361" w:header="600" w:footer="600"/><w:cols w:space="720"/><w:docGrid w:linePitch="360"/></w:sectPr></w:body></w:document>`);

zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }).then((buffer) => {
  fs.writeFileSync(output, buffer);
  const qaDir = path.join(outputDir, 'qa-html');
  fs.mkdirSync(qaDir, { recursive: true });
  const chunks = [];
  let current = [];
  for (const op of ops) {
    if (op.type === 'break' && current.length) { chunks.push(current); current = []; continue; }
    current.push(op);
    if (current.length >= 55 && op.type === 'heading' && op.level === 1) { chunks.push(current); current = []; }
  }
  if (current.length) chunks.push(current);
  const htmlEsc = (s) => esc(s).replace(/\n/g, '<br>');
  chunks.forEach((chunk, index) => {
    const parts = chunk.map((op) => {
      if (op.type === 'title') return `<h1 class="title">${htmlEsc(op.text)}</h1>`;
      if (op.type === 'subtitle') return `<p class="subtitle">${htmlEsc(op.text)}</p>`;
      if (op.type === 'heading') return `<h${Math.min(op.level + 1, 4)}>${htmlEsc(op.text)}</h${Math.min(op.level + 1, 4)}>`;
      if (op.type === 'bullet') return `<p class="bullet">• ${htmlEsc(op.text)}</p>`;
      if (op.type === 'number') return `<p class="number">${htmlEsc(op.text)}</p>`;
      if (op.type === 'table') return `<table><thead><tr>${op.headers.map((h) => `<th>${htmlEsc(h)}</th>`).join('')}</tr></thead><tbody>${op.rows.map((r) => `<tr>${op.headers.map((_, i) => `<td>${htmlEsc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      if (op.type === 'paragraph') return `<p class="${op.bold ? 'bold' : ''} ${op.align === 1 ? 'center' : ''}">${htmlEsc(op.text)}</p>`;
      return '';
    }).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#e7ebef;font-family:Arial,sans-serif;color:#111}.page{width:900px;margin:24px auto;padding:62px 72px;background:white;box-sizing:border-box;box-shadow:0 2px 12px #9aa}h1,h2,h3,h4{color:#000;margin:24px 0 10px;break-after:avoid}.title{text-align:center;font-size:38px;margin-top:80px}.subtitle{text-align:center;font-size:21px;margin-bottom:32px}p{font-size:15px;line-height:1.45;margin:7px 0}.bullet{margin-left:22px}.number{margin-left:24px}.bold{font-weight:700}.center{text-align:center}table{width:100%;border-collapse:collapse;margin:14px 0 20px;font-size:13px}th{background:#244a69;color:white;text-align:left;padding:9px;border:1px solid #d9d9d9}td{padding:8px;border:1px solid #d9d9d9;vertical-align:middle}tbody tr:nth-child(even){background:#f2f6f9}</style></head><body><main class="page">${parts}</main></body></html>`;
    fs.writeFileSync(path.join(qaDir, `preview-${String(index + 1).padStart(2, '0')}.html`), html);
  });
  console.log(`DOCX=${output}`);
  console.log(`OPS=${ops.length}`);
  console.log(`QA_HTML=${chunks.length}`);
}).catch((error) => { console.error(error); process.exit(1); });
