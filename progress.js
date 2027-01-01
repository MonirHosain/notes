// Saves which sections are done, in this browser only
(function () {
  function load(page) {
    try { return JSON.parse(localStorage.getItem('done:' + page)) || []; } catch (e) { return []; }
  }
  function save(page, list) {
    try { localStorage.setItem('done:' + page, JSON.stringify(list)); } catch (e) {}
  }

  // Home page: fill each button (counts sections added on the statute page, plus any saved progress)
  function updateLink(link, done) {
    var total = Number(link.dataset.total);
    var count = Math.min(done, total);
    var label = link.querySelector('small');
    var progress = link.querySelector('.note-progress');
    label.textContent = 'Sections completed: ' + count + ' of ' + total;
    progress.setAttribute('aria-valuemax', total);
    progress.setAttribute('aria-valuenow', count);
    progress.firstElementChild.style.width = (total ? count / total * 100 : 0) + '%';
  }

  function paintHome() {
    document.querySelectorAll('.note-link[data-page]').forEach(function (link) {
      var target = link.dataset.page;
      var fallback = Math.max(load(target).length, Number(link.dataset.done) || 0);
      updateLink(link, fallback);

      if (window.fetch && window.DOMParser && location.protocol !== 'file:') {
        fetch('./' + target, { cache: 'no-store' })
          .then(function (res) { return res.ok ? res.text() : null; })
          .then(function (html) {
            if (!html) return;
            var doc = new DOMParser().parseFromString(html, 'text/html');
            var sectionCount = doc.querySelectorAll('.note-section').length;
            updateLink(link, Math.max(sectionCount, load(target).length));
          })
          .catch(function () {});
      }
    });
  }
  paintHome();
  window.addEventListener('pageshow', paintHome);

  // Home page: Goals countdown timer anchored to a fixed UTC date (persists identically on GitHub Pages)
  // After reaching 0, continues counting negatively (-0d 0h 0m 1s -> days -> years).
  function formatCountdown(ms) {
    var isNegative = ms < 0;
    var totalSeconds = Math.floor(Math.abs(ms) / 1000);
    var years = Math.floor(totalSeconds / (365 * 86400));
    var remAfterYears = totalSeconds % (365 * 86400);
    var days = Math.floor(remAfterYears / 86400);
    var hours = Math.floor((remAfterYears % 86400) / 3600);
    var minutes = Math.floor((remAfterYears % 3600) / 60);
    var seconds = remAfterYears % 60;
    var text = (years > 0 ? years + 'y ' : '') + days + 'd ' + hours + 'h ' + minutes + 'm ' + seconds + 's';
    return isNegative ? '-' + text : text;
  }
  document.querySelectorAll('.goal-item[data-target-iso]').forEach(function (item) {
    var targetMs = Date.parse(item.dataset.targetIso);
    var timerEl = item.querySelector('.goal-timer');
    if (isNaN(targetMs) || !timerEl) return;

    function paintGoal() {
      var remaining = targetMs - Date.now();
      timerEl.textContent = formatCountdown(remaining);
      item.classList.toggle('is-expired', remaining < 0);
    }

    paintGoal();
    setInterval(paintGoal, 1000);
  });

  // Note pages: "Revised X times" and "Revised by hiding X times" counter buttons on every section
  function loadRevisions(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; }
  }
  function saveRevisions(key, map) {
    try { localStorage.setItem(key, JSON.stringify(map)); } catch (e) {}
  }

  var page = location.pathname.split('/').pop().replace(/(\.html)?$/, '.html');
  var revisions = loadRevisions('revised:' + page);
  var hiddenRevisions = loadRevisions('revised-hidden:' + page);

  function formatTimes(prefix, count) {
    if (count === 1) return prefix + ' 1 time';
    return prefix + ' ' + count + ' times';
  }

  // Optional toggle button before the section tabs to show/hide "R | H" counts in the left bar
  var sectionNav = document.querySelector('.section-nav');
  if (sectionNav) {
    var countsToggle = document.createElement('button');
    countsToggle.type = 'button';
    countsToggle.className = 'nav-counts-toggle';
    countsToggle.setAttribute('aria-pressed', 'false');
    countsToggle.textContent = 'Show revise counts';
    countsToggle.addEventListener('click', function () {
      var shown = sectionNav.classList.toggle('show-counts');
      countsToggle.setAttribute('aria-pressed', shown);
      countsToggle.textContent = shown ? 'Hide revise counts' : 'Show revise counts';
    });
    sectionNav.insertBefore(countsToggle, sectionNav.firstChild);
  }

  document.querySelectorAll('.note-section').forEach(function (section) {
    var navLink = document.querySelector('.section-nav a[href="#' + section.id + '"]');
    var navCount = null;
    if (navLink) {
      navCount = document.createElement('span');
      navCount.className = 'nav-counts';
      navLink.appendChild(navCount);
    }

    var actions = document.createElement('div');
    actions.className = 'section-actions';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'done-btn';

    var hideButton = document.createElement('button');
    hideButton.type = 'button';
    hideButton.className = 'done-btn hide-revise-btn';

    function getCount() {
      return Math.max(Number(section.dataset.revised) || 0, Number(revisions[section.id]) || 0);
    }
    function getHiddenCount() {
      return Math.max(Number(section.dataset.revisedHidden) || 0, Number(hiddenRevisions[section.id]) || 0);
    }

    function paint() {
      var count = getCount();
      var hiddenCount = getHiddenCount();
      button.textContent = formatTimes('Revised', count);
      button.setAttribute('aria-pressed', count > 0);
      hideButton.textContent = formatTimes('Revised by hiding', hiddenCount);
      hideButton.setAttribute('aria-pressed', hiddenCount > 0);
      if (navLink) navLink.classList.toggle('is-done', count > 0 || hiddenCount > 0);
      if (navCount) {
        navCount.textContent = count + ' | ' + hiddenCount;
        navCount.title = 'Revised: ' + count + ' | Revised by hiding: ' + hiddenCount;
      }
    }

    button.addEventListener('click', function () {
      revisions[section.id] = getCount() + 1;
      saveRevisions('revised:' + page, revisions);
      paint();
    });
    hideButton.addEventListener('click', function () {
      hiddenRevisions[section.id] = getHiddenCount() + 1;
      saveRevisions('revised-hidden:' + page, hiddenRevisions);
      paint();
    });

    actions.appendChild(button);
    actions.appendChild(hideButton);
    section.appendChild(actions);
    paint();
  });

  // Print / Save PDF button
  document.querySelectorAll('.print-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      window.print();
    });
  });

  // Full-screen reading mode button (only section tabs + sections)
  var enterIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
  var exitIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  var fsBtn = document.querySelector('.fullscreen-btn');
  if (fsBtn) {
    function syncFsButton(active) {
      document.body.classList.toggle('is-fullscreen', active);
      fsBtn.setAttribute('aria-pressed', active);
      fsBtn.setAttribute('aria-label', active ? 'Exit full screen reading mode' : 'Enter full screen reading mode');
      fsBtn.title = active ? 'Exit full screen' : 'Full screen';
      fsBtn.innerHTML = active ? exitIcon : enterIcon;
    }
    fsBtn.addEventListener('click', function () {
      var entering = !document.body.classList.contains('is-fullscreen');
      syncFsButton(entering);
      if (entering && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      } else if (!entering && document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      }
    });
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && document.body.classList.contains('is-fullscreen')) {
        syncFsButton(false);
      }
    });
  }

  // Water-ripple wave effect on background clicks that also ripples & shakes nearby text/cards
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('click', function (e) {
    if (reduceMotion) return;
    if (e.target.closest('a, button, input, label, select, textarea, .note-section, .note-link, .goal-item, .note-hero, .revise-panel')) {
      return;
    }

    var cx = e.clientX;
    var cy = e.clientY;

    ['water-ripple', 'water-ripple wave-2'].forEach(function (cls, idx) {
      var ring = document.createElement('span');
      ring.className = cls;
      ring.style.left = cx + 'px';
      ring.style.top = cy + 'px';
      ring.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ring);
      setTimeout(function () { ring.remove(); }, idx === 0 ? 1250 : 1600);
    });

    // Send a staggered radial water-wave shake through nearby headings, cards, and text blocks
    var targets = document.querySelectorAll('.site-title, .note-link, .goal-item, .note-hero, .chapter-label, .note-section, .section-nav a');
    targets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > window.innerHeight + 120) return;

      var ex = rect.left + rect.width / 2;
      var ey = rect.top + rect.height / 2;
      var dx = ex - cx;
      var dy = ey - cy;
      var dist = Math.hypot(dx, dy);
      var maxDist = 900;
      if (dist > maxDist) return;

      var strength = Math.max(0.22, 1 - dist / maxDist);
      var nx = dist > 1 ? dx / dist : 0;
      var ny = dist > 1 ? dy / dist : -1;
      var push = 11 * strength;
      var tilt = (dx >= 0 ? 1 : -1) * 1.4 * strength;
      var delay = Math.min(260, Math.round(dist * 0.28));

      el.classList.add('wave-shake');
      if (typeof el.animate === 'function') {
        var anim = el.animate([
          { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
          { transform: 'translate3d(' + (nx * push).toFixed(1) + 'px, ' + (ny * push).toFixed(1) + 'px, 0) rotate(' + tilt.toFixed(2) + 'deg)', offset: 0.24 },
          { transform: 'translate3d(' + (-nx * push * 0.52).toFixed(1) + 'px, ' + (-ny * push * 0.52).toFixed(1) + 'px, 0) rotate(' + (-tilt * 0.6).toFixed(2) + 'deg)', offset: 0.52 },
          { transform: 'translate3d(' + (nx * push * 0.22).toFixed(1) + 'px, ' + (ny * push * 0.22).toFixed(1) + 'px, 0) rotate(' + (tilt * 0.25).toFixed(2) + 'deg)', offset: 0.78 },
          { transform: 'translate3d(0, 0, 0) rotate(0deg)' }
        ], {
          duration: 680,
          delay: delay,
          easing: 'cubic-bezier(.22, .61, .36, 1)'
        });
        anim.onfinish = function () { el.classList.remove('wave-shake'); };
      }
    });
  });

  // Revision mode: ask which content types to hide via checkboxes
  var reviseInput = document.getElementById('revise');
  if (reviseInput) {
    var categories = [
      { key: 'section-number', label: 'Section numbers / titles', selector: '.note-section h2', defaultChecked: false },
      { key: 'point-text', label: 'Point details / explanations', selector: '.note-point p', defaultChecked: true },
      { key: 'point-title', label: 'Point headings', selector: '.note-point h4', defaultChecked: false },
      { key: 'lists', label: 'Bullet / numbered lists', selector: '.fact-list li', defaultChecked: true },
      { key: 'rules', label: 'Single rules & limitation boxes', selector: '.single-rule, .limit-line', defaultChecked: true },
      { key: 'memory', label: 'Memory rhymes', selector: '.memory-line p', defaultChecked: true },
      { key: 'subheadings', label: 'Section sub-headings', selector: '.note-section h3', defaultChecked: false },
      { key: 'intros', label: 'Section intro text', selector: '.section-intro', defaultChecked: false }
    ].filter(function (cat) {
      return document.querySelector(cat.selector);
    });

    var panel = document.createElement('div');
    panel.className = 'revise-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Choose content to hide in revision mode');
    panel.hidden = true;

    var title = document.createElement('p');
    title.className = 'revise-panel-title';
    title.textContent = 'Hide in Revision mode:';
    panel.appendChild(title);

    var optionsWrap = document.createElement('div');
    optionsWrap.className = 'revise-options';

    var checkboxes = [];
    categories.forEach(function (cat) {
      var lbl = document.createElement('label');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = cat.defaultChecked;
      cb.dataset.key = cat.key;
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(cat.label));
      optionsWrap.appendChild(lbl);
      checkboxes.push({ cb: cb, cat: cat });
    });
    panel.appendChild(optionsWrap);

    var actions = document.createElement('div');
    actions.className = 'revise-panel-actions';
    var toggleAll = document.createElement('button');
    toggleAll.type = 'button';
    toggleAll.className = 'revise-secondary';
    toggleAll.textContent = 'Select all';
    var doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'revise-done';
    doneBtn.textContent = 'Hide selected';
    actions.appendChild(toggleAll);
    actions.appendChild(doneBtn);
    panel.appendChild(actions);

    document.body.appendChild(panel);

    function applyVeil() {
      document.querySelectorAll('.revise-veiled').forEach(function (el) {
        el.classList.remove('revise-veiled');
      });
      if (!reviseInput.checked) return;
      checkboxes.forEach(function (item) {
        if (item.cb.checked) {
          document.querySelectorAll(item.cat.selector).forEach(function (el) {
            el.classList.add('revise-veiled');
          });
        }
      });
      var allChecked = checkboxes.every(function (item) { return item.cb.checked; });
      toggleAll.textContent = allChecked ? 'Clear all' : 'Select all';
    }

    checkboxes.forEach(function (item) {
      item.cb.addEventListener('change', applyVeil);
    });

    toggleAll.addEventListener('click', function () {
      var allChecked = checkboxes.every(function (item) { return item.cb.checked; });
      checkboxes.forEach(function (item) { item.cb.checked = !allChecked; });
      applyVeil();
    });

    doneBtn.addEventListener('click', function () {
      applyVeil();
      panel.hidden = true;
    });

    reviseInput.addEventListener('change', function () {
      if (reviseInput.checked) {
        panel.hidden = false;
        applyVeil();
      } else {
        panel.hidden = true;
        applyVeil();
      }
    });
  }
})();
