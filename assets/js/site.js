(function () {
  // Filter bars: buttons with data-filter hide rows in data-filter-target.
  // data-filter-group names what to match: "categories" (space-separated
  // list), "lang" or "kind" (single value).
  document.querySelectorAll('.filter-bar').forEach(function (bar) {
    var group = bar.dataset.filterGroup;
    var target = document.querySelector(bar.dataset.filterTarget);
    if (!target) return;
    var buttons = bar.querySelectorAll('.filter-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = btn.dataset.filter;
        buttons.forEach(function (b) { b.classList.toggle('active', b === btn); });
        target.querySelectorAll('.row').forEach(function (row) {
          var values = (row.dataset[group] || '').split(' ');
          row.hidden = !(filter === 'all' || values.indexOf(filter) !== -1);
        });
      });
    });
  });

  // Table of contents from the post's h2s, shown when there are three or more.
  var toc = document.querySelector('[data-toc]');
  if (toc) {
    var headings = document.querySelectorAll('.post-content h2[id]');
    if (headings.length >= 3) {
      var label = document.createElement('div');
      label.className = 'toc-label';
      label.textContent = 'On this page';
      toc.appendChild(label);
      headings.forEach(function (h) {
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        toc.appendChild(a);
      });
      toc.hidden = false;
    }
  }

  function copy(text, button) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      var original = button.textContent;
      button.textContent = 'copied';
      setTimeout(function () { button.textContent = original; }, 1500);
    });
  }

  // Code blocks: a header with the language and a copy button.
  document.querySelectorAll('.post-content div.highlighter-rouge').forEach(function (block) {
    var lang = '';
    block.classList.forEach(function (c) {
      if (c.indexOf('language-') === 0) lang = c.slice(9);
    });
    var head = document.createElement('div');
    head.className = 'code-head';
    var name = document.createElement('span');
    name.textContent = lang === 'plaintext' ? 'text' : lang;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.textContent = 'copy';
    button.addEventListener('click', function () {
      var code = block.querySelector('code');
      if (code) copy(code.innerText, button);
    });
    head.appendChild(name);
    head.appendChild(button);
    block.insertBefore(head, block.firstChild);
  });

  // "copy link" buttons.
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    button.addEventListener('click', function () { copy(button.dataset.copy, button); });
  });
})();
