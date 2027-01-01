// Zero-dependency Kindle / Calibre EPUB-ready HTML exporter
(function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function serializeNode(node) {
    if (node.nodeType === 3) {
      return escapeHtml(node.nodeValue);
    }
    if (node.nodeType !== 1) return '';

    var cls = node.className || '';
    if (typeof cls === 'string' && /\b(section-actions|done-btn|hide-revise-btn)\b/.test(cls)) {
      return '';
    }

    var tag = node.tagName.toLowerCase();
    var allowed = {
      section: true, article: true, div: true, p: true,
      h1: true, h2: true, h3: true, h4: true, h5: true,
      ul: true, ol: true, li: true, blockquote: true,
      strong: true, b: true, em: true, i: true, br: true, span: true, small: true
    };
    if (!allowed[tag]) {
      return Array.prototype.map.call(node.childNodes, serializeNode).join('');
    }
    if (tag === 'br') return '<br />';

    var attrs = '';
    if (node.id) attrs += ' id="' + escapeHtml(node.id) + '"';
    if (typeof cls === 'string' && cls.trim()) {
      var safeCls = cls.replace(/\b(revise-veiled|wave-shake)\b/g, '').trim();
      if (safeCls) attrs += ' class="' + escapeHtml(safeCls) + '"';
    }

    var inner = Array.prototype.map.call(node.childNodes, serializeNode).join('');
    return '<' + tag + attrs + '>' + inner + '</' + tag + '>';
  }

  var KINDLE_CSS = [
    '/* Kindle Paperwhite & Calibre EPUB Conversion Stylesheet */',
    'body { font-family: serif; font-size: 1em; line-height: 1.55; margin: 0; padding: 0; }',
    '.title-page { text-align: center; margin: 3em 0 2em; page-break-after: always; break-after: page; }',
    '.title-page h1 { font-size: 1.8em; margin: 0 0 0.5em; border-bottom: 2px solid #444; padding-bottom: 0.35em; }',
    '.title-page p { margin: 0.4em 0; font-size: 0.95em; color: #444; }',
    '.toc { margin: 1em 0 2em; page-break-after: always; break-after: page; }',
    '.toc h2 { font-size: 1.35em; border-bottom: 1px solid #555; padding-bottom: 0.25em; margin-bottom: 0.7em; }',
    '.toc ol { margin: 0; padding-left: 1.4em; }',
    '.toc li { margin: 0.4em 0; }',
    '.toc a { text-decoration: none; color: inherit; }',
    '.chapter-heading { font-size: 1.25em; font-weight: bold; text-align: center; margin: 1.2em 0 0.6em; border-top: 2px solid #555; border-bottom: 2px solid #555; padding: 0.3em 0; page-break-before: always; break-before: page; page-break-after: avoid; break-after: avoid; }',
    'section.note-section { margin: 0; padding: 0; page-break-before: always; break-before: page; }',
    'section.note-section h2 { font-size: 1.35em; margin: 0 0 0.55em; padding-bottom: 0.25em; border-bottom: 1.5px solid #444; page-break-after: avoid; break-after: avoid; }',
    'section.note-section h3 { font-size: 1.08em; margin: 0.9em 0 0.35em; page-break-after: avoid; break-after: avoid; }',
    'section.note-section h4 { font-size: 1em; font-weight: bold; margin: 0.55em 0 0.2em; page-break-after: avoid; break-after: avoid; }',
    'p { margin: 0.35em 0 0.65em; }',
    '.note-point { margin: 0.65em 0; padding: 0.45em 0.75em; border-left: 3px solid #555; page-break-inside: avoid; break-inside: avoid; }',
    '.single-rule, .limit-line { margin: 0.85em 0; padding: 0.55em 0.8em; border: 1px solid #444; font-weight: bold; page-break-inside: avoid; break-inside: avoid; }',
    '.memory-line { margin: 0.95em 0; padding: 0.65em 0.85em; border: 1px dashed #444; text-align: center; font-weight: bold; page-break-inside: avoid; break-inside: avoid; }',
    'ul, ol { margin: 0.4em 0 0.7em 1.3em; padding: 0; }',
    'li { margin: 0.3em 0; page-break-inside: avoid; break-inside: avoid; }'
  ].join('\n    ');

  function exportKindleHtml() {
    var headingEl = document.querySelector('.note-hero h1');
    var bookTitle = headingEl ? headingEl.textContent.trim() : document.title.trim() || 'Statutory Notes';
    var safeFile = bookTitle.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'statutory-notes';

    var sections = Array.prototype.slice.call(document.querySelectorAll('.note-section'));
    var tocLinks = [];
    var contentParts = [];

    // Walk .note-sections children in order to preserve chapter labels cleanly
    var container = document.querySelector('.note-sections');
    var children = container ? Array.prototype.slice.call(container.children) : sections;
    var secIndex = 0;

    children.forEach(function (el) {
      if (el.classList.contains('chapter-label')) {
        contentParts.push('  <p class="chapter-heading">' + escapeHtml(el.textContent.trim()) + '</p>');
      } else if (el.classList.contains('note-section')) {
        secIndex += 1;
        var h2 = el.querySelector('h2');
        var secTitle = h2 ? h2.textContent.trim() : ('Section ' + secIndex);
        var anchor = el.id || ('section-' + secIndex);
        tocLinks.push('      <li><a href="#' + escapeHtml(anchor) + '">' + escapeHtml(secTitle) + '</a></li>');
        contentParts.push('  ' + serializeNode(el));
      }
    });

    var html = '<!DOCTYPE html>\n' +
      '<html lang="en">\n' +
      '<head>\n' +
      '  <meta charset="UTF-8" />\n' +
      '  <meta name="author" content="Statutory Notes" />\n' +
      '  <meta name="description" content="' + escapeHtml(bookTitle) + ' — prepared for EPUB conversion and Kindle Paperwhite reading." />\n' +
      '  <title>' + escapeHtml(bookTitle) + '</title>\n' +
      '  <style>\n    ' + KINDLE_CSS + '\n  </style>\n' +
      '</head>\n' +
      '<body>\n' +
      '  <div class="title-page">\n' +
      '    <h1>' + escapeHtml(bookTitle) + '</h1>\n' +
      '    <p>Prepared for EPUB Conversion · Kindle Paperwhite Edition</p>\n' +
      '    <p>Total sections: ' + secIndex + '</p>\n' +
      '  </div>\n\n' +
      '  <nav class="toc" id="toc">\n' +
      '    <h2>Contents</h2>\n' +
      '    <ol>\n' + tocLinks.join('\n') + '\n    </ol>\n' +
      '  </nav>\n\n' +
      contentParts.join('\n\n') + '\n' +
      '</body>\n' +
      '</html>\n';

    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = safeFile + '-kindle-epub.html';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  }

  document.querySelectorAll('.epub-btn').forEach(function (btn) {
    btn.addEventListener('click', exportKindleHtml);
  });
})();
