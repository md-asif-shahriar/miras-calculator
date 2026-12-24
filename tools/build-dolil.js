const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'docs', 'miras-bidhan-o-dolil.md'), 'utf8').replace(/\r\n/g, '\n');

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (text) => text.replace(/[^\w\u0980-\u09ff -]/g, '').trim().replace(/ /g, '-');

function inline(text) {
  return escape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(.+?)\]\((.+?)\)/g, (match, label, url) => {
      const external = /^https:/.test(url) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${url}"${external}>${label}</a>`;
    });
}

function table(lines) {
  const cells = (line) => line.slice(1, -1).split('|').map((cell) => inline(cell.trim()));
  const row = (line, tag) => `<tr>${cells(line).map((cell) => `<${tag}>${cell}</${tag}>`).join('')}</tr>`;
  return `<div class="table" role="region" aria-label="টেবিল" tabindex="0"><table><thead>${row(lines[0], 'th')}</thead><tbody>${
    lines.slice(2).map((line) => row(line, 'td')).join('')}</tbody></table></div>`;
}

function block(text) {
  const lines = text.split('\n');
  const heading = lines.length === 1 && lines[0].match(/^(#{2,3}) (.+)$/);
  if (heading) {
    const level = heading[1].length;
    return `<h${level} id="${slug(heading[2])}">${inline(heading[2])}</h${level}>`;
  }
  if (lines.every((line) => line.startsWith('|'))) return table(lines);
  if (lines.every((line) => line.startsWith('>'))) {
    const verses = lines.map((line) => line.slice(1).trim()).filter(Boolean);
    return `<blockquote lang="ar" dir="rtl">${verses.map((verse) => `<p>${inline(verse)}</p>`).join('')}</blockquote>`;
  }
  if (lines.every((line) => /^\s*- /.test(line))) {
    return `<ul>${lines.map((line) => `<li>${inline(line.replace(/^\s*- /, ''))}</li>`).join('')}</ul>`;
  }
  if (lines.every((line) => /^\d+\. /.test(line))) {
    return `<ol>${lines.map((line) => `<li>${inline(line.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
  }
  if (lines.some((line) => /^(#|\||>|- |\d+\. )/.test(line))) throw new Error('Unsupported block: ' + text);
  return `<p>${inline(lines.join(' '))}</p>`;
}

const [title, ...rest] = source.trim().split(/\n{2,}/);
const body = rest.map(block);
const contents = body.findIndex((item) => item.startsWith('<h2 id="সূচি"'));
body.splice(contents, 2, `<nav aria-labelledby="সূচি">${body[contents]}${
  body[contents + 1].replace(/>[০-৯0-9]+\. /g, '>')}</nav>`);

const page = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>মিরাসের বিধান ও দলিল</title>
  <meta name="description" content="মিরাসের নিয়মগুলোর কুরআনের আয়াত ও হাদিসের দলিল, বাংলা ভাবার্থসহ।">
  <meta name="theme-color" content="#143c3a">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&amp;family=Scheherazade+New:wght@400;500&amp;display=swap">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header class="top">
    <div class="wrap">
      <h1>${inline(title.replace(/^# /, ''))}</h1>
      <p>কুরআনের আয়াত ও হাদিস, আরবি, বাংলা ভাবার্থ ও উৎসের লিংকসহ।</p>
      <a class="top-link" href="index.html">ক্যালকুলেটরে যান</a>
    </div>
  </header>
  <main class="wrap">
    <article class="panel dolil">
${body.map((item) => '      ' + item).join('\n')}
    </article>
  </main>
  <footer class="wrap foot"><p><a href="#সূচি">সূচিতে ফিরে যান</a></p></footer>
</body>
</html>
`;

const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
[...page.matchAll(/href="#([^"]+)"/g)].forEach((match) => {
  if (!ids.has(match[1])) throw new Error('Missing section: ' + match[1]);
});

fs.writeFileSync(path.join(root, 'dolil.html'), page);
