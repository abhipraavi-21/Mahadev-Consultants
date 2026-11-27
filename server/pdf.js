import {readFile} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const logo = new URL('../public/images/brand.jpg',import.meta.url);
const expand=(text,fields)=>text.replace(/\{\{(customer|reference|reviewer)\}\}/g,(_match,key)=>fields[key]);
const escape = value => String(value).replace(/[&<>"']/g,symbol=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[symbol]));
const labels = {
  en:['Prepared for','Reviewed by','This report is provided for personal reflection and consultation.'],
  mr:['यांच्यासाठी तयार केले','यांनी पुनरावलोकन केले','हा अहवाल वैयक्तिक चिंतन आणि सल्लामसलतीसाठी आहे.'],
  hi:['इनके लिए तैयार किया गया','इन्होंने समीक्षा की','यह रिपोर्ट व्यक्तिगत चिंतन और परामर्श के लिए है।']
};
export async function renderReport({id,name,title,language,sections,reviewer}) {
  const executablePath=process.env.CHROME_PATH;
  if(!executablePath)throw Object.assign(new Error('PDF generation is awaiting Chromium configuration.'),{status:503,publicMessage:'PDF generation is awaiting Chromium configuration.'});
  const [forLabel,reviewLabel,disclaimer]=labels[language];
  const image=await readFile(logo);
  const fields={customer:name,reference:'MC-R-'+id,reviewer};
  const html=`<!doctype html><html lang="${language}"><meta charset="utf-8"><style>
    body{margin:0;color:#18352f;font:12pt/1.55 'Noto Sans Devanagari',sans-serif;-webkit-print-color-adjust:exact}
    .cover{background:#f9f6ed;border:1px solid #b89450;padding:30mm 18mm;min-height:188mm;break-after:page}
    h1{font:38pt Georgia,serif;line-height:1.1} h2{break-after:avoid;border-bottom:1px solid #b89450}
    img{width:36mm} p{white-space:pre-wrap;overflow-wrap:anywhere} .watermark{position:fixed;top:52%;width:100%;text-align:center;z-index:-1;color:#18352f12;transform:rotate(-22deg);font-size:30pt}
    .fine{font-size:10pt;margin-top:24mm}
  </style><div class="watermark">Mahadevv Consultant</div><div class="cover">
  <img alt="Mahadevv Consultant" src="data:image/jpeg;base64,${image.toString('base64')}"><p>MC-R-${id}</p><h1>${escape(title)}</h1>
  <p>${forLabel} <strong>${escape(name)}</strong></p><p>${reviewLabel} ${escape(reviewer)}</p>
  </div>${sections.map(part=>`<section><h2>${escape(expand(part.title,fields))}</h2><p>${escape(expand(part.body,fields))}</p></section>`).join('')}
  <p class="fine">${disclaimer}</p></html>`;
  const browser=await puppeteer.launch({executablePath,timeout:20000});
  try {
    const page=await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setContent(html,{timeout:15000});
    return Buffer.from(await page.pdf({format:'A4',printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',
      footerTemplate:'<div style="width:100%;text-align:center;font-size:9px;color:#18352f">Mahadevv Consultant · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      margin:{top:'16mm',bottom:'18mm',left:'16mm',right:'16mm'},timeout:15000}));
  }finally {await browser.close();}
}
