import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs';

/**
 * Escape HTML special characters
 */
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Build HTML table from headers and rows
 */
function buildTable(headers, rows) {
  let html = '<table>\n<thead>\n<tr>\n';
  for (const h of headers) {
    html += `<th>${escapeHtml(h)}</th>\n`;
  }
  html += '</tr>\n</thead>\n<tbody>\n';
  for (const row of rows) {
    html += '<tr>\n';
    for (const cell of row) {
      // Detect if cell is a number for right-alignment
      const isNumber = /^[\d,.%¥$€£+-]+$/.test(String(cell).trim());
      const alignClass = isNumber ? ' class="num"' : '';
      html += `<td${alignClass}>${escapeHtml(cell)}</td>\n`;
    }
    html += '</tr>\n';
  }
  html += '</tbody>\n</table>\n';
  return html;
}

/**
 * Build the HTML body content from report sections
 */
function buildSectionsHtml(sections) {
  let html = '';
  let prevType = null;

  for (const section of sections) {
    const afterTable = prevType === 'table' ? ' after-table' : '';

    switch (section.type) {
      case 'heading1':
        html += `<h1 class="${afterTable.trim()}">${escapeHtml(section.content)}</h1>\n`;
        break;
      case 'heading2':
        html += `<h2 class="${afterTable.trim()}">${escapeHtml(section.content)}</h2>\n`;
        break;
      case 'heading3':
        html += `<h3 class="${afterTable.trim()}">${escapeHtml(section.content)}</h3>\n`;
        break;
      case 'paragraph':
        html += `<p class="body-text${afterTable}">${escapeHtml(section.content)}</p>\n`;
        break;
      case 'table':
        if (section.headers && section.rows) {
          html += buildTable(section.headers, section.rows);
        }
        break;
      case 'list':
        if (section.items && Array.isArray(section.items)) {
          html += `<ul class="${afterTable.trim()}">\n`;
          for (const item of section.items) {
            html += `<li>${escapeHtml(item)}</li>\n`;
          }
          html += '</ul>\n';
        }
        break;
      default:
        if (section.content) {
          html += `<p class="body-text${afterTable}">${escapeHtml(section.content)}</p>\n`;
        }
    }
    prevType = section.type;
  }

  return html;
}

/**
 * Build complete HTML document
 */
function buildHtmlDocument(reportData) {
  const title = escapeHtml(reportData.title || '海外投资风险评估报告');
  const subtitle = escapeHtml(reportData.subtitle || '');
  const date = escapeHtml(reportData.date || new Date().toISOString().split('T')[0]);
  const sectionsHtml = buildSectionsHtml(reportData.sections || []);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${title}</title>
<style>
/* PAGE SETUP */
@page {
  size: A4;
  margin: 2.54cm;
  @bottom-center {
    content: counter(page);
    font-family: Arial, sans-serif;
    font-size: 10pt;
    color: #333;
  }
}

/* BASE STYLES */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: KaiTi, SimKai, STKaiti, "楷体", serif;
  font-size: 12pt;
  line-height: 1.5;
  color: #000;
  text-align: justify;
}

/* TITLE BLOCK */
.report-title {
  font-size: 16pt;
  font-weight: bold;
  text-align: center;
  margin-bottom: 6pt;
  font-family: KaiTi, SimKai, STKaiti, "楷体", serif;
}

.report-subtitle {
  font-size: 14pt;
  font-weight: normal;
  text-align: center;
  margin-bottom: 6pt;
  font-family: KaiTi, SimKai, STKaiti, "楷体", serif;
}

.report-date {
  font-size: 11pt;
  text-align: center;
  margin-bottom: 36pt;
  color: #333;
  font-family: Arial, KaiTi, SimKai, STKaiti, "楷体", serif;
}

/* HEADINGS */
h1 {
  font-size: 12pt;
  font-weight: bold;
  text-indent: 0;
  margin-top: 12pt;
  margin-bottom: 18pt;
  line-height: 1.5;
}

h2 {
  font-size: 12pt;
  font-weight: bold;
  text-indent: 0;
  margin-top: 6pt;
  margin-bottom: 18pt;
  line-height: 1.5;
}

h3 {
  font-size: 12pt;
  font-weight: bold;
  text-indent: 0;
  margin-top: 3pt;
  margin-bottom: 18pt;
  line-height: 1.5;
}

/* BODY TEXT */
p.body-text {
  font-size: 12pt;
  text-indent: 2em;
  margin-top: 0;
  margin-bottom: 18pt;
  line-height: 1.5;
  text-align: justify;
}

/* After-table spacing */
.after-table {
  margin-top: 18pt;
}

/* LISTS */
ul {
  margin-top: 0;
  margin-bottom: 18pt;
  padding-left: 2em;
  list-style-type: disc;
}

ul li {
  font-size: 12pt;
  line-height: 1.5;
  margin-bottom: 3pt;
  text-align: justify;
}

/* TABLES */
table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 6pt;
  margin-bottom: 0;
  font-size: 10pt;
  border: 2px solid #000;
}

thead tr {
  background-color: #f0f0f0;
}

th {
  font-weight: bold;
  text-align: center;
  vertical-align: middle;
  border: 1px solid #000;
  padding: 4pt 6pt;
  line-height: 1.2;
}

td {
  vertical-align: middle;
  text-align: left;
  border: 1px solid #000;
  padding: 4pt 6pt;
  line-height: 1.2;
}

td.num {
  text-align: right;
}

/* PAGE NUMBER (footer handled by @page) */
.page-footer {
  display: none;
}

/* NUMBER FONT */
.num-font {
  font-family: Arial, sans-serif;
}
</style>
</head>
<body>
<div class="report-title">${title}</div>
${subtitle ? `<div class="report-subtitle">${subtitle}</div>` : ''}
<div class="report-date">${date}</div>
${sectionsHtml}
</body>
</html>`;
}

/**
 * Generate PDF from report data
 * @param {Object} reportData - Structured report data with title, subtitle, date, sections
 * @param {string} outputPath - Absolute path to save the PDF
 */
export async function generatePDF(reportData, outputPath) {
  // Ensure output directory exists
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const html = buildHtmlDocument(reportData);

  let browser;
  try {
    browser = await puppeteer.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      headless: 'new',
    });

    const page = await browser.newPage();

    await page.setContent(html, {
      waitUntil: 'networkidle0',
      timeout: 60000,
    });

    await page.pdf({
      path: outputPath,
      format: 'A4',
      margin: {
        top: '2.54cm',
        right: '2.54cm',
        bottom: '2.54cm',
        left: '2.54cm',
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `
        <div style="width:100%; text-align:center; font-size:10pt; font-family:Arial,sans-serif; color:#333; padding-top:5mm;">
          <span class="pageNumber"></span>
        </div>
      `,
    });

    console.log(`[PDF] Generated: ${outputPath}`);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
