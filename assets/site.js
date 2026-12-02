'use strict';

const isEnglish = document.documentElement.lang === 'en';
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');

menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
});

nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  menu?.setAttribute('aria-expanded', 'false');
  nav.classList.remove('is-open');
}));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav?.classList.contains('is-open')) {
    menu?.setAttribute('aria-expanded', 'false');
    nav.classList.remove('is-open');
  }
});

// Toast helper
const toast = document.querySelector('#site-toast');
let toastTimer;
function showToast(msg) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2000);
}

// Clipboard helper
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (_) {}
  ta.remove();
}

// BibTeX generator from publication article DOM
function buildBibTeX(article) {
  const year = article.dataset.year || '';
  const doi = article.dataset.doi || '';
  const title = (article.querySelector('h3')?.textContent || '').trim();
  const rawAuthors = (article.querySelector('.authors')?.textContent || '')
    .replace(/[*#]/g, '')
    .replace(/,\s*(et al\.|等)$/i, ' and others')
    .trim();
  const authors = rawAuthors.split(/,\s*/).filter(Boolean).join(' and ');
  const journalEl = article.querySelector('.journal');
  const detailText = (journalEl?.querySelector('span')?.textContent || '').replace(/^\s*·\s*/, '').trim();
  const journal = (journalEl?.firstChild?.textContent || journalEl?.textContent || '').trim();
  const firstAuthor = (rawAuthors.split(',')[0] || 'shen').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'shen';
  const titleWord = (title.toLowerCase().match(/[a-z]{4,}/) || ['paper'])[0];
  const key = `${firstAuthor}${year}${titleWord}`;
  const isConf = /conference|proceedings|besc/i.test(journal);
  const entryType = isConf ? 'inproceedings' : 'article';
  const venueField = isConf ? 'booktitle' : 'journal';
  const lines = [
    `@${entryType}{${key},`,
    `  title = {${title}},`,
    `  author = {${authors}},`,
    `  ${venueField} = {${journal}},`,
    `  year = {${year}}`
  ];
  if (detailText && !/简历|CV/i.test(detailText)) {
    lines[lines.length - 1] += ',';
    lines.push(`  note = {${detailText}}`);
  }
  if (doi) {
    lines[lines.length - 1] += ',';
    lines.push(`  doi = {${doi}}`);
  }
  lines.push('}');
  return lines.join('\n');
}

// Publications: filtering, role toggle, interactive Sparkbar, BibTeX copy
const publications = [...document.querySelectorAll('#publication-list .publication')];
const search = document.querySelector('#paper-search');
const yearSelect = document.querySelector('#paper-year');
const more = document.querySelector('#show-more');
const count = document.querySelector('#result-count');
const roleBtn = document.querySelector('#role-filter');
const sparkbarWrap = document.querySelector('#pub-sparkbar');

if (publications.length && search && yearSelect) {
  let topic = 'all';
  let leadOnly = false;
  let limit = 6;

  // Inject domain/role micro-badges & BibTeX copy buttons progressively
  const groupLabels = isEnglish
    ? { geoai: 'GeoAI', climate: 'Climate & Risk', human: 'Human–Env' }
    : { geoai: 'GeoAI', climate: '气候与灾害', human: '人地系统' };

  publications.forEach(article => {
    const body = article.querySelector('div:not(.pub-actions)');
    if (body) {
      const metaRow = document.createElement('div');
      metaRow.className = 'pub-meta-row';
      const g = article.dataset.group || 'geoai';
      const gBadge = document.createElement('span');
      gBadge.className = `pub-badge ${g}`;
      gBadge.textContent = groupLabels[g] || g;
      metaRow.append(gBadge);
      if (article.dataset.role === 'lead') {
        const rBadge = document.createElement('span');
        rBadge.className = 'pub-badge lead';
        rBadge.textContent = isEnglish ? '1st / Corr*' : '第一／通讯作者';
        metaRow.append(rBadge);
      }
      body.append(metaRow);
    }

    const actions = article.querySelector('.pub-actions');
    if (!actions) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bib-copy';
    btn.textContent = 'BibTeX';
    btn.setAttribute('aria-label', (isEnglish ? 'Copy BibTeX: ' : '复制 BibTeX：') + (article.querySelector('h3')?.textContent || ''));
    btn.addEventListener('click', () => {
      copyText(buildBibTeX(article)).then(() => {
        btn.textContent = isEnglish ? 'Copied ✓' : '已复制 ✓';
        btn.classList.add('is-copied');
        showToast(isEnglish ? 'BibTeX copied to clipboard' : '已复制 BibTeX 引用格式');
        setTimeout(() => {
          btn.textContent = 'BibTeX';
          btn.classList.remove('is-copied');
        }, 1600);
      });
    });
    actions.append(btn);
  });

  // Add live counts to category filter tabs
  const groupCounts = { all: publications.length, geoai: 0, climate: 0, human: 0 };
  publications.forEach(p => {
    const g = p.dataset.group;
    if (g in groupCounts) groupCounts[g] += 1;
  });
  document.querySelectorAll('[data-filter]').forEach(b => {
    const g = b.dataset.filter;
    if (g in groupCounts && !b.querySelector('.filter-count')) {
      const pill = document.createElement('span');
      pill.className = 'filter-count';
      pill.textContent = String(groupCounts[g]);
      b.append(pill);
    }
  });

  const allYearsDesc = [...new Set(publications.map(p => p.dataset.year))].sort((a, b) => Number(b) - Number(a));
  const allYearsAsc = [...allYearsDesc].reverse();
  allYearsDesc.forEach(y => {
    const option = document.createElement('option');
    option.value = y;
    option.textContent = y;
    yearSelect.append(option);
  });

  function renderSparkbar(baseMatches) {
    if (!sparkbarWrap) return;
    const counts = new Map(allYearsAsc.map(y => [y, 0]));
    baseMatches.forEach(p => counts.set(p.dataset.year, (counts.get(p.dataset.year) || 0) + 1));
    const maxN = Math.max(1, ...counts.values());
    const selYear = yearSelect.value;

    const headText = isEnglish
      ? `TIMELINE (${allYearsAsc[0]}–${allYearsAsc[allYearsAsc.length - 1]}) · CLICK A YEAR TO FILTER`
      : `发表时间分布（${allYearsAsc[0]}–${allYearsAsc[allYearsAsc.length - 1]}）· 点击年份柱条快速筛选`;

    sparkbarWrap.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'sparkbar-head';
    const label = document.createElement('span');
    label.textContent = headText;
    head.append(label);

    if (selYear !== 'all') {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'sparkbar-reset';
      reset.textContent = isEnglish ? `Year: ${selYear} ×` : `已选 ${selYear} 年 ×`;
      reset.addEventListener('click', () => {
        yearSelect.value = 'all';
        limit = 6;
        update();
      });
      head.append(reset);
    }

    const bars = document.createElement('div');
    bars.className = 'sparkbar-bars';
    allYearsAsc.forEach(y => {
      const n = counts.get(y) || 0;
      const col = document.createElement('button');
      col.type = 'button';
      col.className = 'sparkbar-col';
      if (selYear !== 'all') {
        col.classList.add(selYear === y ? 'is-selected' : 'is-dimmed');
      }
      col.setAttribute('aria-pressed', String(selYear === y));
      col.setAttribute('aria-label', isEnglish ? `${y}: ${n} publications` : `${y} 年：${n} 篇论文`);
      const pct = n === 0 ? 6 : Math.max(18, Math.round((n / maxN) * 100));
      col.innerHTML = `<span class="sb-num">${n}</span><span class="sb-bar" style="height:${pct}%"></span><span class="sb-yr">${y.slice(2)}</span>`;
      col.addEventListener('click', () => {
        yearSelect.value = yearSelect.value === y ? 'all' : y;
        limit = 12;
        update();
      });
      bars.append(col);
    });

    sparkbarWrap.append(head, bars);
    sparkbarWrap.hidden = false;
  }

  function update() {
    const term = search.value.trim().toLocaleLowerCase();
    const baseMatches = publications.filter(p =>
      (topic === 'all' || p.dataset.group === topic) &&
      (!leadOnly || p.dataset.role === 'lead') &&
      p.textContent.toLocaleLowerCase().includes(term)
    );
    const matches = baseMatches.filter(p => yearSelect.value === 'all' || p.dataset.year === yearSelect.value);
    const shown = new Set(matches.slice(0, limit));
    publications.forEach(p => { p.hidden = !shown.has(p); });

    const isFiltered = topic !== 'all' || leadOnly || yearSelect.value !== 'all' || term !== '';
    if (count) {
      count.textContent = isFiltered
        ? (isEnglish ? `${matches.length} of ${publications.length} matched` : `匹配 ${matches.length} / ${publications.length} 篇`)
        : (isEnglish ? `Showing ${shown.size} of ${publications.length}` : `当前显示 ${shown.size} / ${publications.length} 篇`);
    }

    const empty = document.querySelector('#empty-state');
    if (empty) empty.hidden = matches.length !== 0;

    if (more) {
      more.hidden = matches.length <= limit;
      const rem = Math.max(0, matches.length - limit);
      more.textContent = isEnglish ? `Show more (${rem} remaining) ↓` : `展开更多论文（还有 ${rem} 篇） ↓`;
    }

    document.querySelectorAll('[data-filter]').forEach(b => {
      const active = b.dataset.filter === topic;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });

    if (roleBtn) {
      roleBtn.setAttribute('aria-pressed', String(leadOnly));
    }

    renderSparkbar(baseMatches);
  }

  const pubControls = document.querySelector('.pub-controls');
  if (pubControls) pubControls.hidden = false;

  document.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
    topic = b.dataset.filter;
    limit = 6;
    update();
  }));

  document.querySelectorAll('[data-topic]').forEach(a => a.addEventListener('click', () => {
    topic = a.dataset.topic;
    search.value = '';
    yearSelect.value = 'all';
    limit = 12;
    update();
  }));

  roleBtn?.addEventListener('click', () => {
    leadOnly = !leadOnly;
    limit = 12;
    update();
  });

  search.addEventListener('input', () => { limit = 6; update(); });
  yearSelect.addEventListener('change', () => { limit = 12; update(); });
  more?.addEventListener('click', () => { limit += 12; update(); });

  document.querySelector('#reset-filters')?.addEventListener('click', () => {
    topic = 'all';
    leadOnly = false;
    search.value = '';
    yearSelect.value = 'all';
    limit = 6;
    update();
  });

  // News header "View 2026 papers" link pre-filters publications to 2026
  document.querySelector('.news-header .text-link')?.addEventListener('click', () => {
    topic = 'all';
    leadOnly = false;
    search.value = '';
    if ([...yearSelect.options].some(o => o.value === '2026')) {
      yearSelect.value = '2026';
    }
    limit = 12;
    update();
  });

  // Interactive Research Atlas
  const atlasControls = [...document.querySelectorAll('.atlas-pin, .atlas-scale-chip')];
  const atlasTitle = document.querySelector('#atlas-panel-title');
  const atlasCoords = document.querySelector('#atlas-panel-coords');
  const atlasCount = document.querySelector('#atlas-panel-count');
  const atlasList = document.querySelector('#atlas-panel-list');
  const atlasNote = document.querySelector('#atlas-panel-note');
  const atlasFilterLink = document.querySelector('#atlas-filter-link');

  if (atlasControls.length && atlasList) {
    const pubByDoi = new Map();
    const pubByTitle = new Map();
    publications.forEach(p => {
      if (p.dataset.doi) pubByDoi.set(p.dataset.doi, p);
      const t = (p.querySelector('h3')?.textContent || '').trim();
      if (t) pubByTitle.set(t, p);
    });

    let activeAtlasTheme = 'all';

    function selectAtlasSite(ctrl) {
      atlasControls.forEach(c => {
        const active = c === ctrl;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-pressed', String(active));
      });

      const labelEl = ctrl.querySelector('.pin-label') || ctrl.querySelector('span:not(.domain-dot)');
      const name = (labelEl?.textContent || '').trim();
      const coords = ctrl.dataset.coords || '';
      const keys = (ctrl.dataset.papers || '').split('|').filter(Boolean);
      const matched = keys
        .map(k => pubByDoi.get(k) || pubByTitle.get(k))
        .filter(Boolean)
        .sort((a, b) => Number(b.dataset.year || 0) - Number(a.dataset.year || 0));
      activeAtlasTheme = ctrl.dataset.theme || 'all';

      if (atlasTitle) atlasTitle.textContent = name;
      if (atlasCoords) atlasCoords.textContent = coords;
      if (atlasCount) {
        atlasCount.textContent = isEnglish
          ? `${matched.length} ${matched.length === 1 ? 'study' : 'studies'}`
          : `${matched.length} 篇研究`;
      }
      if (atlasNote) atlasNote.hidden = matched.length > 0;

      atlasList.innerHTML = '';
      matched.forEach(article => {
        const li = document.createElement('li');
        li.className = 'atlas-paper-item';
        const g = article.dataset.group || 'geoai';
        li.dataset.group = g;

        const year = article.dataset.year || '';
        const title = (article.querySelector('h3')?.textContent || '').trim();
        const journalEl = article.querySelector('.journal');
        const journal = (journalEl?.textContent || '').trim();
        const linkEl = article.querySelector('.pub-link');

        const top = document.createElement('div');
        top.className = 'atlas-paper-top';
        const yrSpan = document.createElement('span');
        yrSpan.textContent = year;
        const badge = document.createElement('span');
        badge.className = `pub-badge ${g}`;
        badge.textContent = groupLabels[g] || g;
        top.append(yrSpan, badge);

        const h4 = document.createElement('p');
        h4.className = 'atlas-paper-title';
        h4.textContent = title;

        const jP = document.createElement('p');
        jP.className = 'atlas-paper-journal';
        jP.textContent = journal;

        const act = document.createElement('div');
        act.className = 'atlas-paper-actions';
        if (linkEl) {
          const a = document.createElement('a');
          a.className = 'pub-link';
          a.href = linkEl.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = linkEl.textContent;
          act.append(a);
        }
        const bib = document.createElement('button');
        bib.type = 'button';
        bib.className = 'bib-copy';
        bib.textContent = 'BibTeX';
        bib.addEventListener('click', () => {
          copyText(buildBibTeX(article)).then(() => {
            bib.textContent = isEnglish ? 'Copied ✓' : '已复制 ✓';
            bib.classList.add('is-copied');
            showToast(isEnglish ? 'BibTeX copied to clipboard' : '已复制 BibTeX 引用格式');
            setTimeout(() => {
              bib.textContent = 'BibTeX';
              bib.classList.remove('is-copied');
            }, 1600);
          });
        });
        act.append(bib);

        li.append(top, h4, jP, act);
        atlasList.append(li);
      });
    }

    atlasControls.forEach(c => c.addEventListener('click', () => selectAtlasSite(c)));
    atlasFilterLink?.addEventListener('click', () => {
      topic = activeAtlasTheme;
      leadOnly = false;
      search.value = '';
      yearSelect.value = 'all';
      limit = 12;
      update();
    });

    const initial = atlasControls.find(c => c.classList.contains('is-active')) || atlasControls[0];
    if (initial) selectAtlasSite(initial);
  }

  update();
}

// Dialog backdrop close helper
function enableBackdropClose(dlg) {
  dlg?.addEventListener('click', e => {
    if (e.target === dlg) {
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        dlg.close();
      }
    }
  });
}

// Privacy dialog
const privacyDialog = document.querySelector('#privacy-dialog');
document.querySelector('#privacy-button')?.addEventListener('click', () => privacyDialog?.showModal());
document.querySelector('#privacy-close')?.addEventListener('click', () => privacyDialog?.close());
enableBackdropClose(privacyDialog);

// Figure Lightbox dialog
const figDialog = document.querySelector('#figure-dialog');
const figImg = document.querySelector('#figure-dialog-img');
const figCaption = document.querySelector('#figure-dialog-caption');
const figRaw = document.querySelector('#figure-dialog-raw');
const figDoi = document.querySelector('#figure-dialog-doi');
document.querySelector('#figure-close')?.addEventListener('click', () => figDialog?.close());
enableBackdropClose(figDialog);

if (figDialog && figImg) {
  document.querySelectorAll('.figure-trigger').forEach(trigger => {
    trigger.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      const img = trigger.querySelector('img');
      const figure = trigger.closest('figure');
      const captionEl = figure?.querySelector('figcaption');
      const caption = (captionEl?.innerText || captionEl?.textContent || img?.alt || '').replace(/\s+/g, ' ').trim();
      const rawUrl = trigger.getAttribute('href') || img?.getAttribute('src') || '';
      const doiUrl = trigger.dataset.doi || '';
      figImg.src = rawUrl;
      figImg.alt = img?.alt || '';
      if (figCaption) figCaption.textContent = caption;
      if (figRaw) figRaw.href = rawUrl;
      if (figDoi) {
        figDoi.href = doiUrl || rawUrl;
        figDoi.hidden = !doiUrl;
      }
      figDialog.showModal();
    });
  });
}

// Copyright year
const yearEl = document.querySelector('#copyright-year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ScrollSpy for sticky navigation
if ('IntersectionObserver' in window && nav) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        nav.querySelectorAll('a').forEach(a => {
          if (a.hash === '#' + entry.target.id) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      }
    });
  }, { rootMargin: '-15% 0px -65% 0px' });
  document.querySelectorAll('main section[id]').forEach(s => observer.observe(s));
}

// One-click email copy buttons
document.querySelectorAll('.copy-email-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const email = btn.dataset.email || 'shens@bnu.edu.cn';
    copyText(email).then(() => {
      btn.classList.add('is-copied');
      const isTextBtn = btn.classList.contains('contact-copy-btn');
      const origText = btn.textContent;
      if (isTextBtn) btn.textContent = isEnglish ? 'Copied ✓' : '已复制 ✓';
      showToast(isEnglish ? `Copied: ${email}` : `已复制邮箱：${email}`);
      setTimeout(() => {
        btn.classList.remove('is-copied');
        if (isTextBtn) btn.textContent = origText;
      }, 1600);
    });
  });
});

// Scroll progress bar & Back to top button
const progressBar = document.querySelector('#scroll-progress');
const backBtn = document.querySelector('#back-to-top');
function onScroll() {
  if (backBtn) {
    backBtn.classList.toggle('is-visible', window.scrollY > 520);
  }
  if (progressBar) {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    progressBar.style.width = `${pct.toFixed(1)}%`;
  }
}
if (backBtn || progressBar) {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
if (backBtn) {
  backBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}
