/* =========================================================
   小林花花 · 摄影作品集 — site.js
   Static, dependency-free front-end.
   Data contract: data.json (same fields as editor.html writes).
   Image files are never modified or moved by this script.
   ========================================================= */
(function () {
  'use strict';

  var docEl = document.documentElement;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var pad2 = function (n) { n = Math.max(0, n | 0); return (n < 10 ? '0' : '') + n; };

  var state = {
    siteName: '小林花花', subtitle: '', style: '', heroTitle2: '', intro: '',
    qq: '', douyin: '', customBgImage: '', musicUrl: '', notice: '', pricingNote: '',
    bgMode: 'black', bgParticles: true, offers: [], groups: [], photos: [],
    activeGroup: 'all', loadError: false
  };

  var photos = [];
  var menuOpen = false;
  var bootHidden = false;
  var pendingNav = null;

  /* ---------- small helpers ---------- */
  function unique(list) {
    var out = [];
    list.forEach(function (v) {
      if (v && out.indexOf(v) < 0) out.push(v);
    });
    return out;
  }

  function deriveThumb(src) {
    var s = String(src || '');
    if (!s) return '';
    var clean = s.split('?')[0].split('#')[0];
    var slash = clean.lastIndexOf('/');
    var dir = slash >= 0 ? clean.slice(0, slash + 1) : '';
    var file = slash >= 0 ? clean.slice(slash + 1) : clean;
    var dot = file.lastIndexOf('.');
    var stem = dot > 0 ? file.slice(0, dot) : file;
    return dir + 'thumb_' + stem + '.webp';
  }

  /* The editor stores src + optional preview; thumb_*.webp files already live
     next to the originals, so derive their names and fall back gracefully. */
  function thumbOf(p) {
    if (!p) return '';
    return p.thumb || deriveThumb(p.src) || p.preview || p.src || '';
  }
  function fullSrc(p) {
    if (!p) return '';
    return p.src || p.preview || p.thumb || '';
  }
  function imageCandidates(p) {
    return unique([thumbOf(p), p && p.preview, p && p.src]);
  }

  function setImageWithFallback(img, candidates, onSuccess, onFail) {
    var list = unique(candidates);
    var i = 0;
    var finished = false;
    if (!list.length) {
      finished = true;
      if (onFail) onFail();
      return;
    }
    img.onload = function () {
      if (finished) return;
      finished = true;
      if (onSuccess) onSuccess(img);
    };
    img.onerror = function () {
      if (finished) return;
      i += 1;
      if (i < list.length) {
        img.src = list[i];
      } else {
        finished = true;
        if (onFail) onFail();
      }
    };
    img.src = list[0];
  }

  function parseStyle(str) {
    return String(str || '').split(/[,，、\/]+/).map(function (s) {
      return s.replace(/^\s+|\s+$/g, '');
    }).filter(Boolean).slice(0, 6);
  }

  /* ---------- boot ---------- */
  function hideBoot() {
    if (bootHidden) return;
    bootHidden = true;
    var boot = $('#boot');
    if (boot) boot.classList.add('is-done');
  }

  /* ---------- data ---------- */
  function loadData() {
    fetch('data.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (d && typeof d === 'object') applyData(d);
        renderAll();
        handleInitialHash();
      })
      .catch(function (err) {
        state.loadError = true;
        if (window.console && console.warn) console.warn('作品数据加载失败：', err);
        renderAll();
        handleInitialHash();
      });
  }

  function applyData(d) {
    if (typeof d.siteName === 'string' && d.siteName.replace(/^\s+|\s+$/g, '')) state.siteName = d.siteName;
    if (typeof d.subtitle === 'string') state.subtitle = d.subtitle;
    if (typeof d.style === 'string') state.style = d.style;
    if (typeof d.heroTitle2 === 'string') state.heroTitle2 = d.heroTitle2;
    if (typeof d.intro === 'string') state.intro = d.intro;
    state.qq = d.qq == null ? '' : String(d.qq).replace(/^\s+|\s+$/g, '');
    state.douyin = d.douyin == null ? '' : String(d.douyin).replace(/^\s+|\s+$/g, '');
    state.customBgImage = typeof d.customBgImage === 'string' ? d.customBgImage : '';
    state.musicUrl = typeof d.musicUrl === 'string' ? d.musicUrl : '';
    state.notice = d.notice == null ? '' : String(d.notice).replace(/^\s+|\s+$/g, '');
    state.pricingNote = d.pricingNote == null ? '' : String(d.pricingNote);
    state.bgParticles = d.bgParticles !== false;

    state.offers = Array.isArray(d.offers) ? d.offers.filter(function (o) {
      return o && (o.title || o.price);
    }) : [];
    state.groups = Array.isArray(d.groups) ? d.groups.filter(function (g) {
      return g && g.name;
    }) : [];
    state.photos = Array.isArray(d.photos) ? d.photos.filter(function (p) {
      return p && p.src;
    }) : [];
    state.activeGroup = 'all';

    var allow = ['black', 'white'];
    if (state.customBgImage) allow.push('custom');
    state.bgMode = allow.indexOf(d.bgMode) >= 0 ? d.bgMode : (state.customBgImage ? 'custom' : 'black');
    try {
      var saved = localStorage.getItem('photo_bgMode');
      if (allow.indexOf(saved) >= 0) state.bgMode = saved;
    } catch (e) {}
    if (state.bgMode === 'custom' && !state.customBgImage) state.bgMode = 'black';
  }

  /* ---------- text / meta ---------- */
  function injectText() {
    var name = state.siteName || '小林花花';
    var styles = parseStyle(state.style);
    var year = new Date().getFullYear();

    document.title = name + ' · ' + (state.subtitle || '二次元人像摄影');
    $$('[data-site-name]').forEach(function (el) { el.textContent = name; });
    $$('[data-foot-name]').forEach(function (el) { el.textContent = name; });

    var heroTitle2 = $('#heroTitle2');
    if (heroTitle2) heroTitle2.textContent = state.heroTitle2 || '视觉作品集';
    var subtitle = $('#subtitle');
    if (subtitle) subtitle.textContent = state.subtitle || '二次元人像摄影师';
    var intro = $('#introText');
    if (intro) {
      intro.textContent = state.intro || ('专注' + (state.style || '二次元') + '人像创作——棚拍 · 合成 · 后期。收录近年 COS 摄影与合成作品，欢迎交流约拍。');
    }

    var description = name + '的个人视觉作品集 · ' + (state.subtitle || '二次元人像摄影') + '，分享 COS 摄影、合成与后期创作。';
    var descMeta = $('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', description);
    var ogTitle = $('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', name + ' · ' + (state.subtitle || '二次元人像摄影'));
    var ogDesc = $('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', state.intro || ('二次元 Cosplay 人像摄影与后期合成——棚拍、外景与 ACG 展会现场。'));

    var yearEl = $('#year'); if (yearEl) yearEl.textContent = year;
    var issueYear = $('#issueYear'); if (issueYear) issueYear.textContent = year;

    $$('[data-bind="qq"]').forEach(function (el) { el.textContent = state.qq || '--'; });
    $$('[data-bind="douyin"]').forEach(function (el) { el.textContent = state.douyin || '--'; });

    var qqValue = $('#qqValue'), dyValue = $('#dyValue');
    if (qqValue) qqValue.textContent = state.qq || '--';
    if (dyValue) dyValue.textContent = state.douyin || '--';
    var qqCard = $('#qqCard'); if (qqCard) qqCard.hidden = !state.qq;
    var dyCard = $('#dyCard'); if (dyCard) dyCard.hidden = !state.douyin;

    var tags = $('#styleTags');
    if (tags) {
      tags.innerHTML = '';
      styles.forEach(function (s) {
        var tag = document.createElement('span');
        tag.className = 'tag tag--style';
        tag.textContent = s;
        tags.appendChild(tag);
      });
      var countTag = document.createElement('span');
      countTag.className = 'tag tag--count';
      countTag.appendChild(document.createTextNode('作品 '));
      var countNum = document.createElement('b');
      countNum.id = 'photoCount';
      countNum.textContent = '0';
      countTag.appendChild(countNum);
      countTag.appendChild(document.createTextNode(' 幅'));
      tags.appendChild(countTag);
    }

    var footStyle = $('#footStyle');
    if (footStyle) footStyle.textContent = styles.length ? styles.join(' / ') : (state.subtitle || '二次元人像摄影');
  }

  /* ---------- render ---------- */
  function visiblePhotos() {
    if (state.activeGroup === 'all') return state.photos.slice();
    return state.photos.filter(function (p) { return String(p.group || '') === state.activeGroup; });
  }

  function renderAll() {
    injectText();
    renderNotice();
    renderPricing();
    applyScene();
    refreshPhotos();
    updateNavPricing();
    updateSectionNumbers();
    updateToolsUI();
    requestScrollUpdate();
  }

  function refreshPhotos() {
    photos = visiblePhotos();
    updateCounts();
    renderTabs();
    renderGallery();
    buildFilmstrip();
    updateEmpty();
  }

  function updateCounts() {
    var n = photos.length;
    $$('#photoCount, #photoCountBig, #totalNum').forEach(function (el) { el.textContent = n; });
  }

  function updateEmpty() {
    var grid = $('#galleryGrid'), empty = $('#emptyMsg'), emptyText = $('#emptyText');
    if (!grid || !empty || !emptyText) return;
    if (photos.length) {
      grid.hidden = false;
      empty.hidden = true;
      return;
    }
    grid.hidden = true;
    empty.hidden = false;
    if (state.loadError) {
      emptyText.textContent = '作品数据加载失败，请检查网络后刷新页面。';
    } else if (!state.photos.length) {
      emptyText.innerHTML = '还没有作品 —— 打开 <a href="editor.html">后台管理</a> 上传图片，新作品会自动出现在这里。';
    } else {
      emptyText.textContent = '这个分集暂时还没有作品，试试其他分集。';
    }
  }

  function renderNotice() {
    var bar = $('#notice'), text = $('#noticeText');
    if (!bar || !text) return;
    if (state.notice) {
      bar.hidden = false;
      text.textContent = state.notice;
      text.title = state.notice;
    } else {
      bar.hidden = true;
      text.textContent = '';
    }
    measureNotice();
  }

  function measureNotice() {
    var bar = $('#notice');
    var h = bar && !bar.hidden ? Math.ceil(bar.getBoundingClientRect().height) : 0;
    docEl.style.setProperty('--notice-h', h + 'px');
  }

  function renderPricing() {
    var sec = $('#pricing');
    if (!sec) return;
    var list = state.offers || [];
    if (!list.length) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;

    var note = $('#pricingNote');
    if (note) {
      if (state.pricingNote) {
        note.hidden = false;
        note.textContent = state.pricingNote;
      } else {
        note.hidden = true;
      }
    }

    var grid = $('#offerGrid');
    if (!grid) return;
    grid.innerHTML = '';
    list.forEach(function (o, i) {
      var row = document.createElement('article');
      row.className = 'rate reveal';
      row.style.setProperty('--reveal-delay', (i * 90) + 'ms');

      var no = document.createElement('span');
      no.className = 'rate__no';
      no.textContent = pad2(i + 1);

      var title = document.createElement('h3');
      title.className = 'rate__title';
      title.textContent = o.title || ('套餐 ' + (i + 1));

      var desc = document.createElement('p');
      desc.className = 'rate__desc';
      desc.textContent = o.note || '';
      if (!o.note) desc.hidden = true;

      var price = document.createElement('div');
      price.className = 'rate__price';
      var pt = (o.price == null ? '' : String(o.price)).replace(/^\s+|\s+$/g, '');
      var m = pt.match(/^(.+?)\s+(原价[^\s]*)$/);
      if (m) {
        price.appendChild(document.createTextNode(m[1]));
        var small = document.createElement('small');
        small.textContent = m[2];
        price.appendChild(small);
      } else {
        price.textContent = pt || '—';
      }

      row.appendChild(no);
      row.appendChild(title);
      row.appendChild(desc);
      row.appendChild(price);
      grid.appendChild(row);
    });
    observeReveals(grid);
  }

  function renderTabs() {
    var wrap = $('#tabsWrap'), tabs = $('#groupTabs');
    if (!wrap || !tabs) return;
    tabs.innerHTML = '';
    if (!state.groups.length) {
      wrap.hidden = true;
      state.activeGroup = 'all';
      return;
    }
    wrap.hidden = false;

    function add(id, name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-tab' + (state.activeGroup === id ? ' is-on' : '');
      b.textContent = name;
      b.setAttribute('aria-pressed', state.activeGroup === id ? 'true' : 'false');
      b.addEventListener('click', function () { setGroup(id); });
      tabs.appendChild(b);
    }
    add('all', '全部');
    state.groups.forEach(function (g) { add(g.id, g.name); });

    var scope = $('#worksScope');
    if (scope) scope.textContent = state.activeGroup === 'all' ? 'ALL WORKS' : (groupName(state.activeGroup) || 'WORKS');
  }

  function setGroup(id) {
    if (state.activeGroup === id) return;
    state.activeGroup = id || 'all';
    if (state.open) closeLightbox();
    refreshPhotos();
  }

  function groupName(id) {
    for (var i = 0; i < state.groups.length; i++) {
      if (state.groups[i].id === id) return state.groups[i].name;
    }
    return '';
  }

  var VIEW_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  // On phones these landscape frames span the full width to break up the 2-col grid.
  var FEATURE_INDICES = [0, 9, 19, 26];

  function renderGallery() {
    var grid = $('#galleryGrid');
    if (!grid) return;
    grid.innerHTML = '';
    if (!photos.length) {
      grid.hidden = true;
      return;
    }
    grid.hidden = false;

    photos.forEach(function (p, i) {
      var plate = document.createElement('article');
      plate.className = 'plate reveal';
      plate.dataset.index = String(i);
      plate.style.setProperty('--reveal-delay', (i % 4) * 70 + 'ms');

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'plate__btn';
      btn.setAttribute('aria-label', '查看作品 ' + pad2(i + 1) + (p.title ? '：' + p.title : ''));

      var frame = document.createElement('span');
      frame.className = 'plate__frame';

      var img = document.createElement('img');
      img.className = 'plate__img';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      img.alt = p.title || ('作品 ' + pad2(i + 1));

      var badge = document.createElement('span');
      badge.className = 'plate__badge';
      badge.innerHTML = 'VIEW ' + VIEW_ICON;
      frame.appendChild(img);
      frame.appendChild(badge);

      var meta = document.createElement('span');
      meta.className = 'plate__meta';
      var no = document.createElement('span');
      no.className = 'plate__no';
      no.textContent = 'No. ' + pad2(i + 1);
      var name = document.createElement('span');
      name.className = 'plate__name';
      name.textContent = p.title || (p.group ? groupName(p.group) : '') || 'COSPLAY';
      var view = document.createElement('span');
      view.className = 'plate__view';
      view.innerHTML = '查看 ' + VIEW_ICON;
      meta.appendChild(no);
      meta.appendChild(name);
      meta.appendChild(view);

      btn.appendChild(frame);
      btn.appendChild(meta);
      plate.appendChild(btn);
      grid.appendChild(plate);

      setImageWithFallback(img, imageCandidates(p), function () {
        plate.classList.add('is-loaded');
        var portrait = img.naturalHeight > img.naturalWidth;
        plate.classList.toggle('is-portrait', portrait);
        plate.classList.toggle('is-landscape', !portrait);
        if (!portrait && FEATURE_INDICES.indexOf(i) >= 0) plate.classList.add('is-feature');
        if (img.naturalWidth && img.naturalHeight) {
          frame.style.aspectRatio = img.naturalWidth + ' / ' + img.naturalHeight;
        }
        scheduleMasonry();
      }, function () {
        plate.classList.add('is-error');
      });
    });

    observeReveals(grid);
    layoutMasonry();
    window.requestAnimationFrame(scheduleMasonry);
  }

  /* ---------- masonry (CSS grid row spans, 1px row unit) ---------- */
  var masonryRaf = 0;
  function scheduleMasonry() {
    if (masonryRaf) return;
    masonryRaf = window.requestAnimationFrame(function () {
      masonryRaf = 0;
      layoutMasonry();
    });
  }

  function layoutMasonry() {
    var grid = $('#galleryGrid');
    if (!grid || grid.hidden) return;
    var items = grid.children;
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var h = el.getBoundingClientRect().height;
      if (!h) continue;
      el.style.gridRowEnd = 'span ' + (Math.ceil(h) + 1);
    }
    settlePendingNav();
  }

  /* ---------- in-page navigation that survives lazy-loaded masonry reflow ---------- */
  function navigateToHash(hash, immediate) {
    var target = hash === '#home' ? null : document.getElementById(hash.slice(1));
    if (hash !== '#home' && !target) return;
    if (hash !== '#home' && (target.hidden || !target.getClientRects().length)) return;

    pendingNav = null;
    try {
      if (location.hash !== hash && window.history && history.pushState) history.pushState(null, '', hash);
    } catch (e) {}

    if (hash === '#home') {
      // The top of the page never moves, so no re-alignment is needed.
      window.scrollTo({ top: 0, behavior: (reduced || immediate) ? 'auto' : 'smooth' });
      pendingNav = null;
    } else {
      target.scrollIntoView({ behavior: (reduced || immediate) ? 'auto' : 'smooth', block: 'start' });
      pendingNav = { id: hash, until: Date.now() + 4000 };
    }
  }

  function settlePendingNav() {
    if (!pendingNav) return;
    if (state.open || menuOpen || Date.now() > pendingNav.until) {
      pendingNav = null;
      return;
    }
    var hash = pendingNav.id;
    var y0 = window.pageYOffset || docEl.scrollTop || 0;
    if (hash === '#home') {
      if (y0 > 2) window.scrollTo(0, 0);
      return;
    }
    var target = document.getElementById(hash.slice(1));
    if (!target || target.hidden || !target.getClientRects().length) {
      pendingNav = null;
      return;
    }
    var margin = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    var y = target.getBoundingClientRect().top + y0 - margin;
    if (Math.abs(y0 - y) > 3) window.scrollTo(0, Math.max(0, y));
  }

  function readyForAnchorClick(e) {
    if (e.defaultPrevented) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (a.classList.contains('skip-link') || a.hasAttribute('download')) return;
    if (a.target && a.target !== '_self') return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) !== '#' || href.length < 2 || href === '#main') return;
    if (href !== '#home' && !document.getElementById(href.slice(1))) return;
    e.preventDefault();
    navigateToHash(href, false);
  }

  function handleInitialHash() {
    if (!location.hash || location.hash.length < 2) return;
    var id = location.hash.slice(1);
    if (location.hash !== '#home' && !document.getElementById(id)) return;
    navigateToHash(location.hash, true);
  }

  function setupAnchorNavigation() {
    document.addEventListener('click', readyForAnchorClick);
    var cancel = function () { pendingNav = null; };
    window.addEventListener('wheel', cancel, { passive: true, capture: true });
    window.addEventListener('touchstart', cancel, { passive: true, capture: true });
    window.addEventListener('keydown', function (e) {
      if (state.open) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].indexOf(e.key) >= 0) pendingNav = null;
    }, true);
  }

  /* ---------- reveal ---------- */
  var revealIO = null;
  function observeReveals(scope) {
    var nodes = $$('.reveal:not(.is-in)', scope || document);
    if (!nodes.length) return;
    if (reduced || !('IntersectionObserver' in window)) {
      nodes.forEach(function (n) { n.classList.add('is-in'); });
      return;
    }
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('is-in');
            revealIO.unobserve(en.target);
          }
        });
      }, { threshold: 0.06, rootMargin: '0px 0px -7% 0px' });
    }
    nodes.forEach(function (n) { revealIO.observe(n); });
  }

  /* ---------- notice / pricing nav sync ---------- */
  function updateNavPricing() {
    var has = state.offers.length > 0;
    ['#navPricing', '#footPricing'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.hidden = !has;
    });
    $$('[data-drawer-pricing]').forEach(function (el) { el.hidden = !has; });
    var cta = $('#navCta');
    if (cta) cta.setAttribute('href', has ? '#pricing' : '#contact');
  }

  function updateSectionNumbers() {
    var n = 1;
    var setNo = function (id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = pad2(val);
    };
    setNo('galleryNo', n++);
    var pricing = $('#pricing');
    if (pricing && !pricing.hidden) setNo('pricingNo', n++);
    setNo('contactNo', n++);
  }

  /* ---------- cover scene ---------- */
  function applyScene() {
    var body = document.body;
    var bg = $('#coverBg');
    if (bg) {
      if (state.customBgImage) {
        if (bg.getAttribute('src') !== state.customBgImage) bg.setAttribute('src', state.customBgImage);
      } else {
        bg.removeAttribute('src');
      }
    }
    body.setAttribute('data-scene', state.bgMode);
    updateBgBtn();
    updateEmbersRun();
  }

  function sceneOrder() {
    var order = ['black', 'white'];
    if (state.customBgImage) order.push('custom');
    return order;
  }
  function sceneLabel(mode) {
    if (mode === 'custom') return '封面图';
    if (mode === 'white') return '纸白';
    return '墨黑';
  }
  function updateBgBtn() {
    var btn = $('#bgBtn');
    if (!btn) return;
    var order = sceneOrder();
    var i = order.indexOf(state.bgMode);
    if (i < 0) i = 0;
    var next = order[(i + 1) % order.length];
    var label = '封面场景：' + sceneLabel(state.bgMode) + '，点击切换到' + sceneLabel(next);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.dataset.tip = '场景：' + sceneLabel(state.bgMode);
    btn.setAttribute('aria-pressed', state.bgMode === 'custom' ? 'true' : 'false');
  }
  function cycleScene() {
    var order = sceneOrder();
    var i = order.indexOf(state.bgMode);
    if (i < 0) i = 0;
    state.bgMode = order[(i + 1) % order.length];
    try { localStorage.setItem('photo_bgMode', state.bgMode); } catch (e) {}
    applyScene();
  }

  /* ---------- cover spotlight ---------- */
  function setupCoverSpotlight() {
    var cover = $('.cover');
    if (!cover) return;
    var raf = 0, mx = 0, my = 0;
    cover.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = cover.getBoundingClientRect();
      mx = Math.round(e.clientX - r.left);
      my = Math.round(e.clientY - r.top);
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        cover.style.setProperty('--mx', mx + 'px');
        cover.style.setProperty('--my', my + 'px');
      });
    }, { passive: true });
  }

  /* ---------- embers (cover only, lightweight sprites) ---------- */
  var embers = {
    cv: null, ctx: null, parts: [], sprites: null, w: 0, h: 0, dpr: 1,
    raf: 0, running: false, visible: true, pageVisible: true, last: 0, ready: false
  };
  function setupEmbers() {
    var cv = $('#embers');
    if (!cv) return;
    if (reduced) { cv.style.display = 'none'; return; }
    var ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) { cv.style.display = 'none'; return; }
    embers.cv = cv;
    embers.ctx = ctx;
    embers.sprites = {
      warm: makeEmberSprite('255,186,112'),
      red: makeEmberSprite('224,96,72')
    };
    embers.pageVisible = !document.hidden;

    var resize = function () {
      var rect = cv.getBoundingClientRect();
      var w = Math.max(1, Math.round(rect.width));
      var h = Math.max(1, Math.round(rect.height));
      if (w === embers.w && h === embers.h) return;
      embers.w = w;
      embers.h = h;
      embers.dpr = Math.min(2, window.devicePixelRatio || 2);
      cv.width = Math.round(w * embers.dpr);
      cv.height = Math.round(h * embers.dpr);
      ctx.setTransform(embers.dpr, 0, 0, embers.dpr, 0, 0);
      seedEmbers();
    };

    window.addEventListener('resize', resize, { passive: true });
    if ('ResizeObserver' in window) {
      try { new ResizeObserver(resize).observe(cv); } catch (e) {}
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        embers.visible = !!(entries[0] && entries[0].isIntersecting);
        updateEmbersRun();
      }, { threshold: 0.01 });
      io.observe(cv);
    }
    document.addEventListener('visibilitychange', function () {
      embers.pageVisible = !document.hidden;
      updateEmbersRun();
    });
    resize();
    embers.ready = true;
    updateEmbersRun();
  }
  function makeEmberSprite(rgb) {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    var x = c.getContext('2d');
    if (!x) return c;
    var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(' + rgb + ',.95)');
    g.addColorStop(0.22, 'rgba(' + rgb + ',.45)');
    g.addColorStop(0.55, 'rgba(' + rgb + ',.13)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return c;
  }
  function seedEmbers() {
    if (!embers.sprites) return;
    var w = embers.w, h = embers.h;
    var count = Math.max(8, Math.min(22, Math.round(w * h / 78000)));
    embers.parts = [];
    for (var i = 0; i < count; i++) {
      embers.parts.push({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.4 + 0.7,
        vy: -(Math.random() * 0.27 + 0.06),
        vx: (Math.random() - 0.5) * 0.12,
        a: Math.random() * 0.5 + 0.22,
        ph: Math.random() * Math.PI * 2,
        sp: Math.random() * 0.02 + 0.008,
        sw: Math.random() * 0.012 + 0.004,
        sprite: Math.random() < 0.74 ? embers.sprites.warm : embers.sprites.red
      });
    }
  }
  function updateEmbersRun() {
    if (embers.cv) embers.cv.style.visibility = (state.bgMode === 'white' || !state.bgParticles) ? 'hidden' : '';
    var should = embers.ready && !reduced && state.bgParticles && state.bgMode !== 'white' &&
      embers.visible && embers.pageVisible && embers.cv && embers.ctx;
    if (should && !embers.running) {
      embers.running = true;
      embers.last = (window.performance && performance.now) ? performance.now() : Date.now();
      embers.raf = window.requestAnimationFrame(drawEmbers);
    } else if (!should && embers.running) {
      embers.running = false;
      if (embers.raf) window.cancelAnimationFrame(embers.raf);
      embers.raf = 0;
      if (embers.ctx) embers.ctx.clearRect(0, 0, embers.w, embers.h);
    }
  }
  function drawEmbers(now) {
    if (!embers.running) return;
    var ctx = embers.ctx, w = embers.w, h = embers.h;
    if (!ctx) return;
    var dt = 16.67;
    if (typeof now === 'number' && embers.last) dt = Math.min(34, Math.max(4, now - embers.last));
    embers.last = typeof now === 'number' ? now : embers.last;
    var k = dt / 16.67;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < embers.parts.length; i++) {
      var p = embers.parts[i];
      p.y += p.vy * k;
      p.x += (p.vx + Math.sin(p.ph) * 0.08) * k;
      p.ph += p.sp * k;
      if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
      if (p.x < -12) p.x = w + 12;
      else if (p.x > w + 12) p.x = -12;
      var alpha = p.a * (0.55 + 0.45 * Math.sin(p.ph));
      var size = p.r * 11;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(p.sprite, p.x - size / 2, p.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    embers.raf = window.requestAnimationFrame(drawEmbers);
  }

  /* ---------- tools: music + scene ---------- */
  var audioEl = null;
  var musicPlaying = false;
  var musicErrorShown = false;

  function setupTools() {
    var mb = $('#musicBtn'), bb = $('#bgBtn');
    if (mb) mb.addEventListener('click', toggleMusic);
    if (bb) bb.addEventListener('click', cycleScene);
  }
  function updateToolsUI() {
    var mb = $('#musicBtn');
    if (mb) {
      mb.hidden = !state.musicUrl;
      if (state.musicUrl) updateMusicUI();
    }
    updateBgBtn();
  }
  function updateMusicUI() {
    var btn = $('#musicBtn');
    if (!btn) return;
    btn.classList.toggle('is-playing', musicPlaying);
    btn.setAttribute('aria-pressed', musicPlaying ? 'true' : 'false');
    var label = musicPlaying ? '暂停背景音乐' : '播放背景音乐';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.dataset.tip = musicPlaying ? '暂停音乐' : '播放音乐';
  }
  function handleAudioError() {
    musicPlaying = false;
    updateMusicUI();
    if (!musicErrorShown) {
      musicErrorShown = true;
      toast('背景音乐加载失败，请稍后重试');
    }
  }
  function toggleMusic() {
    if (!state.musicUrl) return;
    if (!audioEl) {
      audioEl = new Audio();
      audioEl.preload = 'metadata';
      audioEl.loop = true;
      audioEl.addEventListener('play', function () { musicPlaying = true; updateMusicUI(); });
      audioEl.addEventListener('pause', function () { musicPlaying = false; updateMusicUI(); });
      audioEl.addEventListener('error', handleAudioError);
    }
    if (musicPlaying) {
      audioEl.pause();
      return;
    }
    if (audioEl.getAttribute('src') !== state.musicUrl) audioEl.src = state.musicUrl;
    musicErrorShown = false;
    var p = audioEl.play();
    if (p && typeof p.then === 'function') {
      p.catch(function () {
        musicPlaying = false;
        updateMusicUI();
        toast('浏览器暂时阻止了播放，请再点一次音乐按钮');
      });
    }
  }

  /* ---------- toast / copy ---------- */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('is-show'); }, 2400);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallbackCopy(text)); });
      } else {
        resolve(fallbackCopy(text));
      }
    });
  }
  function setupCopyButtons() {
    $$('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.querySelector(btn.getAttribute('data-copy'));
        var text = target ? target.textContent.replace(/^\s+|\s+$/g, '') : '';
        if (!text || text === '--') return;
        copyText(text).then(function (ok) {
          if (!ok) {
            toast('复制失败，请长按号码手动复制');
            return;
          }
          var label = btn.querySelector('span');
          var original = label ? label.textContent : '';
          btn.classList.add('done');
          if (label) label.textContent = '已复制';
          toast('已复制：' + text);
          window.clearTimeout(btn._copyTimer);
          btn._copyTimer = window.setTimeout(function () {
            btn.classList.remove('done');
            if (label) label.textContent = original || '复制';
          }, 1700);
        });
      });
    });
  }

  /* ---------- drawer / menu ---------- */
  var lastMenuFocus = null;
  function setScrollLock() {
    docEl.classList.toggle('is-locked', !!state.open || menuOpen);
  }
  function setDrawer(open, restoreFocus) {
    if (open === menuOpen) return;
    menuOpen = open;
    if (open) pendingNav = null;
    var drawer = $('#drawer'), burger = $('#burger');
    if (!drawer || !burger) return;
    docEl.classList.toggle('drawer-open', open);
    drawer.classList.toggle('is-open', open);
    drawer.inert = !open;
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');

    var main = $('#main'), footer = $('.site-footer');
    if (main) main.inert = open;
    if (footer) footer.inert = open;

    lastMenuFocus = open ? document.activeElement : lastMenuFocus;
    setScrollLock();
    requestScrollUpdate();

    if (open) {
      var first = drawer.querySelector('a[href]');
      if (first) first.focus({ preventScroll: true });
    } else if (restoreFocus && burger) {
      burger.focus({ preventScroll: true });
    }
  }
  function setupDrawer() {
    var burger = $('#burger'), drawer = $('#drawer');
    if (!burger || !drawer) return;
    burger.addEventListener('click', function () {
      setDrawer(!menuOpen, true);
    });
    $$('a', drawer).forEach(function (a) {
      a.addEventListener('click', function () { setDrawer(false, true); });
    });
    var brand = $('.topbar__inner .brand');
    if (brand) brand.addEventListener('click', function () {
      if (menuOpen) setDrawer(false, false);
    });
  }

  /* ---------- header / scroll / spy ---------- */
  var scrollQueued = false;
  function requestScrollUpdate() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(function () {
      scrollQueued = false;
      updateScroll();
    });
  }
  function updateScroll() {
    var y = window.pageYOffset || docEl.scrollTop || 0;
    var topbar = $('#topbar'), notice = $('#notice');
    var stuck = y > 22;
    if (topbar) topbar.classList.toggle('is-stuck', stuck);
    if (notice) notice.classList.toggle('is-passed', stuck);

    var max = Math.max(0, docEl.scrollHeight - (window.innerHeight || 0));
    var pct = max > 0 ? Math.max(0, Math.min(1, y / max)) : 0;
    var progress = $('#progress');
    if (progress) progress.style.transform = 'scaleX(' + pct.toFixed(4) + ')';

    var toTop = $('#toTop');
    if (toTop) toTop.classList.toggle('is-show', y > 700 && !state.open && !menuOpen);

    var current = 'home';
    var vh = window.innerHeight || 0;
    if (y > vh * 0.55) {
      var probe = y + vh * 0.35;
      ['gallery', 'pricing', 'contact'].forEach(function (id) {
        var sec = document.getElementById(id);
        if (!sec || sec.hidden) return;
        var rect = sec.getBoundingClientRect();
        var top = rect.top + y;
        if (probe >= top && probe < top + rect.height) current = id;
      });
    }
    $$('.nav-links a[data-spy], .drawer__nav a[data-spy]').forEach(function (a) {
      var on = a.getAttribute('data-spy') === current;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });

    var cover = $('.cover'), bg = $('.cover__bg');
    if (cover && bg) {
      if (!reduced && y < cover.offsetHeight) {
        bg.style.transform = 'translate3d(0,' + (y * 0.12).toFixed(2) + 'px,0)';
      } else if (!reduced && y >= cover.offsetHeight) {
        bg.style.transform = '';
      }
    }
  }

  /* ---------- lightbox ---------- */
  var lb = {
    root: null, stage: null, canvas: null, img: null, ph: null, loading: null,
    film: null, filmWrap: null, counter: null, meta: null, zoomLabel: null, closeBtn: null,
    zoom: 1, tx: 0, ty: 0, baseW: 0, baseH: 0, token: 0,
    drag: null, swipe: null, lastTap: 0, lastTapX: 0, lastTapY: 0,
    lastFocus: null, loadingTimer: 0
  };

  function initLightbox() {
    lb.root = $('#lightbox');
    if (!lb.root) return;
    lb.stage = $('#lbStage');
    lb.canvas = $('#lbCanvas');
    lb.img = $('#lbImg');
    lb.ph = $('#lbPh');
    lb.loading = $('#lbLoading');
    lb.film = $('#lbFilm');
    lb.filmWrap = $('#lbFilm') ? $('#lbFilm').closest('.lb__filmwrap') : null;
    lb.counter = $('#lbCounter');
    lb.meta = $('#lbMeta');
    lb.zoomLabel = $('#lbZoomLabel');
    lb.closeBtn = $('#lbClose');
    if (lb.img) lb.img.decoding = 'async';
    lb.root.inert = true;

    if (lb.closeBtn) lb.closeBtn.addEventListener('click', closeLightbox);
    var prev = $('#lbPrev'), next = $('#lbNext'), zin = $('#lbZoomIn'), zout = $('#lbZoomOut'), zreset = $('#lbZoomReset');
    if (prev) prev.addEventListener('click', function () { stepLightbox(-1); });
    if (next) next.addEventListener('click', function () { stepLightbox(1); });
    if (zin) zin.addEventListener('click', function () { setZoom(lb.zoom * 1.3); });
    if (zout) zout.addEventListener('click', function () { setZoom(lb.zoom / 1.3); });
    if (zreset) zreset.addEventListener('click', function () { setZoom(1); });

    if (lb.stage) {
      lb.stage.addEventListener('pointerdown', onStageDown);
      lb.stage.addEventListener('pointermove', onStageMove);
      lb.stage.addEventListener('pointerup', onStageUp);
      lb.stage.addEventListener('pointercancel', onStageUp);
      lb.stage.addEventListener('wheel', onStageWheel, { passive: false });
    }
    document.addEventListener('keydown', onLightboxKey);
  }

  function buildFilmstrip() {
    if (!lb.film) return;
    lb.film.innerHTML = '';
    if (lb.filmWrap) lb.filmWrap.hidden = photos.length < 2;
    photos.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb__thumb';
      b.setAttribute('aria-label', '查看第 ' + (i + 1) + ' 张作品');
      var im = document.createElement('img');
      im.loading = 'lazy';
      im.decoding = 'async';
      im.alt = '';
      im.draggable = false;
      setImageWithFallback(im, imageCandidates(p), null, null);
      b.appendChild(im);
      b.addEventListener('click', function () {
        if (i === state.idx) return;
        state.idx = i;
        showSlide();
      });
      lb.film.appendChild(b);
    });
  }

  function openLightbox(i) {
    if (!photos.length) return;
    state.idx = ((i % photos.length) + photos.length) % photos.length;
    state.open = true;
    pendingNav = null;
    lb.lastFocus = document.activeElement;
    lb.root.inert = false;
    lb.root.setAttribute('aria-hidden', 'false');
    lb.root.classList.add('is-open');
    lb.root.classList.toggle('is-single', photos.length < 2);

    var main = $('#main'), footer = $('.site-footer'), topbar = $('#topbar');
    if (main) main.inert = true;
    if (footer) footer.inert = true;
    if (topbar) topbar.inert = true;

    setScrollLock();
    showSlide();
    requestScrollUpdate();
    window.setTimeout(function () {
      if (state.open && lb.closeBtn) lb.closeBtn.focus({ preventScroll: true });
    }, 70);
  }

  function closeLightbox() {
    if (!state.open) return;
    state.open = false;
    lb.token += 1;
    window.clearTimeout(lb.loadingTimer);
    if (lb.loading) lb.loading.classList.remove('is-active');
    lb.root.classList.remove('is-open');
    lb.root.setAttribute('aria-hidden', 'true');
    lb.root.inert = true;

    var main = $('#main'), footer = $('.site-footer'), topbar = $('#topbar');
    if (main) main.inert = false;
    if (footer) footer.inert = false;
    if (topbar) topbar.inert = false;

    setScrollLock();
    lb.zoom = 1; lb.tx = 0; lb.ty = 0; lb.drag = null; lb.swipe = null;
    applyZoom();
    if (lb.lastFocus && document.documentElement.contains(lb.lastFocus)) {
      var target = lb.lastFocus;
      window.setTimeout(function () {
        if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
      }, 30);
    }
    requestScrollUpdate();
  }

  function showSlide() {
    if (!photos.length) return;
    var p = photos[state.idx];
    var token = (lb.token += 1);

    window.clearTimeout(lb.loadingTimer);
    if (lb.loading) lb.loading.classList.remove('is-active');
    if (lb.img) lb.img.classList.remove('is-loaded');
    if (lb.ph) lb.ph.classList.remove('is-hidden');

    lb.zoom = 1; lb.tx = 0; lb.ty = 0; lb.baseW = 0; lb.baseH = 0;
    lb.drag = null; lb.swipe = null; lb.lastTap = 0;
    applyZoom();

    // Low-res / preview layer: thumb → preview → original.
    if (lb.ph) {
      lb.ph.alt = '';
      setImageWithFallback(lb.ph, imageCandidates(p), null, function () {
        if (token === lb.token) lb.ph.classList.add('is-hidden');
      });
    }

    if (lb.img) {
      lb.img.alt = p.title || ('作品 ' + pad2(state.idx + 1));
      lb.img.onload = function () {
        if (token !== lb.token) return;
        window.clearTimeout(lb.loadingTimer);
        if (lb.loading) lb.loading.classList.remove('is-active');
        lb.img.classList.add('is-loaded');
        if (lb.ph) lb.ph.classList.add('is-hidden');
        measureBase();
      };
      lb.img.onerror = function () {
        if (token !== lb.token) return;
        // Fall back to the recorded preview once, then to the placeholder.
        var preview = p.preview || '';
        if (preview && lb.img.getAttribute('src') !== preview) {
          lb.img.setAttribute('src', preview);
          return;
        }
        window.clearTimeout(lb.loadingTimer);
        if (lb.loading) lb.loading.classList.remove('is-active');
        lb.img.classList.remove('is-loaded');
        if (lb.ph) lb.ph.classList.remove('is-hidden');
        lb.baseW = (lb.ph && lb.ph.clientWidth) || (lb.stage ? lb.stage.clientWidth : 0);
        lb.baseH = (lb.ph && lb.ph.clientHeight) || (lb.stage ? lb.stage.clientHeight : 0);
        toast('原图加载失败，已显示预览图');
      };

      var full = fullSrc(p);
      if (full) {
        lb.loadingTimer = window.setTimeout(function () {
          if (token === lb.token && !lb.img.classList.contains('is-loaded') && lb.loading) {
            lb.loading.classList.add('is-active');
          }
        }, 180);
        lb.img.setAttribute('src', full);
      } else {
        window.clearTimeout(lb.loadingTimer);
        if (lb.loading) lb.loading.classList.remove('is-active');
        if (lb.ph) lb.ph.classList.remove('is-hidden');
      }
    }

    if (lb.counter) lb.counter.innerHTML = '<b>' + pad2(state.idx + 1) + '</b><span>/ ' + pad2(photos.length) + '</span>';

    // Metadata
    if (lb.meta) {
      lb.meta.innerHTML = '';
      var no = document.createElement('span');
      no.className = 'lb__no';
      no.textContent = 'No. ' + pad2(state.idx + 1);
      lb.meta.appendChild(no);
      var title = document.createElement('div');
      title.className = 'lb__title';
      title.textContent = p.title || (p.group ? groupName(p.group) : '') || 'COSPLAY · 作品';
      lb.meta.appendChild(title);
      if (p.desc) {
        var desc = document.createElement('p');
        desc.className = 'lb__desc';
        desc.textContent = p.desc;
        lb.meta.appendChild(desc);
      }
      if (p.params) {
        var params = document.createElement('p');
        params.className = 'lb__params';
        params.textContent = p.params;
        lb.meta.appendChild(params);
      }
    }

    // Film strip active state
    if (lb.film) {
      var thumbs = $$('.lb__thumb', lb.film);
      thumbs.forEach(function (t, i) {
        var on = i === state.idx;
        t.classList.toggle('is-active', on);
        if (on) {
          t.setAttribute('aria-current', 'true');
          if (t.scrollIntoView) {
            try { t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
          }
        } else {
          t.removeAttribute('aria-current');
        }
      });
    }
  }

  function measureBase() {
    if (!lb.img) return;
    var prevStamp = lb.baseW;
    lb.baseW = lb.img.clientWidth || (lb.stage ? lb.stage.clientWidth : 0);
    lb.baseH = lb.img.clientHeight || (lb.stage ? lb.stage.clientHeight : 0);
    if (!prevStamp) { lb.tx = 0; lb.ty = 0; lb.zoom = 1; }
    clampPan();
    applyZoom();
  }

  function clampPan() {
    if (!lb.stage) return;
    var vw = lb.stage.clientWidth, vh = lb.stage.clientHeight;
    var w = lb.baseW || vw, h = lb.baseH || vh;
    var maxX = Math.max(0, (w * lb.zoom - vw) / 2);
    var maxY = Math.max(0, (h * lb.zoom - vh) / 2);
    lb.tx = Math.max(-maxX, Math.min(maxX, lb.tx));
    lb.ty = Math.max(-maxY, Math.min(maxY, lb.ty));
  }

  function applyZoom() {
    if (lb.canvas) {
      lb.canvas.style.transform = 'translate3d(' + lb.tx.toFixed(2) + 'px,' + lb.ty.toFixed(2) + 'px,0) scale(' + lb.zoom.toFixed(4) + ')';
    }
    if (lb.stage) lb.stage.classList.toggle('is-zoomed', lb.zoom > 1.001);
    if (lb.zoomLabel) lb.zoomLabel.textContent = Math.round(lb.zoom * 100) + '%';
  }

  function setZoom(next, clientX, clientY) {
    var maxZoom = 4;
    next = Math.max(1, Math.min(maxZoom, next));
    var before = lb.zoom;
    if (Math.abs(next - before) < 0.0005) {
      if (next <= 1) { lb.zoom = 1; lb.tx = 0; lb.ty = 0; applyZoom(); }
      return;
    }
    if (next <= 1) {
      lb.zoom = 1; lb.tx = 0; lb.ty = 0;
      clampPan();
      applyZoom();
      return;
    }
    if (!lb.stage) { lb.zoom = next; applyZoom(); return; }
    var rect = lb.stage.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var px = typeof clientX === 'number' ? clientX : cx;
    var py = typeof clientY === 'number' ? clientY : cy;
    var ox = px - cx, oy = py - cy;
    var ux = (ox - lb.tx) / before;
    var uy = (oy - lb.ty) / before;
    lb.zoom = next;
    lb.tx = ox - ux * next;
    lb.ty = oy - uy * next;
    clampPan();
    applyZoom();
  }

  function stepLightbox(d) {
    if (!state.open || !photos.length) return;
    state.idx = (state.idx + d + photos.length) % photos.length;
    showSlide();
  }

  function onStageDown(e) {
    if (!state.open) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (lb.zoom > 1.001) {
      lb.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: lb.tx, ty: lb.ty, moved: false };
      try { lb.stage.setPointerCapture(e.pointerId); } catch (err) {}
      lb.stage.classList.add('is-dragging');
      e.preventDefault();
    } else {
      lb.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, pointerType: e.pointerType, moved: false };
      try { lb.stage.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }

  function onStageMove(e) {
    if (lb.drag && lb.drag.id === e.pointerId) {
      var dx = e.clientX - lb.drag.x, dy = e.clientY - lb.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) lb.drag.moved = true;
      lb.tx = lb.drag.tx + dx;
      lb.ty = lb.drag.ty + dy;
      clampPan();
      applyZoom();
      e.preventDefault();
      return;
    }
    if (lb.swipe && lb.swipe.id === e.pointerId) {
      if (Math.abs(e.clientX - lb.swipe.x) + Math.abs(e.clientY - lb.swipe.y) > 8) lb.swipe.moved = true;
    }
  }

  function onStageUp(e) {
    if (lb.drag && lb.drag.id === e.pointerId) {
      var moved = lb.drag.moved;
      lb.drag = null;
      lb.stage.classList.remove('is-dragging');
      if (!moved) handleTap(e.clientX, e.clientY);
      return;
    }
    if (lb.swipe && lb.swipe.id === e.pointerId) {
      var s = lb.swipe;
      lb.swipe = null;
      var dx = e.clientX - s.x, dy = e.clientY - s.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (lb.zoom <= 1.001 && s.pointerType !== 'mouse' && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        lb.lastTap = 0;
        stepLightbox(dx < 0 ? 1 : -1);
        return;
      }
      if (dist < 12 && !s.moved) handleTap(e.clientX, e.clientY);
    }
  }

  function handleTap(x, y) {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var dx = x - lb.lastTapX, dy = y - lb.lastTapY;
    if (lb.lastTap && now - lb.lastTap < 320 && Math.sqrt(dx * dx + dy * dy) < 34) {
      lb.lastTap = 0;
      if (lb.zoom > 1.001) setZoom(1);
      else setZoom(2.2, x, y);
    } else {
      lb.lastTap = now;
      lb.lastTapX = x;
      lb.lastTapY = y;
    }
  }

  function onStageWheel(e) {
    if (!state.open) return;
    e.preventDefault();
    var factor = Math.exp(-e.deltaY * 0.0018);
    setZoom(lb.zoom * factor, e.clientX, e.clientY);
  }

  function onLightboxKey(e) {
    if (state.open) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom(lb.zoom * 1.3);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoom(lb.zoom / 1.3);
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      } else if (e.key === 'Tab') {
        trapLightboxFocus(e);
      }
      return;
    }
    if (e.key === 'Escape' && menuOpen) {
      setDrawer(false, true);
    }
  }

  function trapLightboxFocus(e) {
    if (!lb.root) return;
    var nodes = $$('button:not([disabled]):not([hidden]), a[href]', lb.root).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
    if (!nodes.length) return;
    var first = nodes[0], last = nodes[nodes.length - 1];
    var active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !lb.root.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !lb.root.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------- static events ---------- */
  function setupStaticEvents() {
    setupCopyButtons();
    setupDrawer();
    setupTools();
    setupAnchorNavigation();

    var top = $('#toTop');
    if (top) top.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });

    var grid = $('#galleryGrid');
    if (grid) grid.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.plate__btn') : null;
      if (!btn) return;
      var plate = btn.closest('.plate');
      if (!plate) return;
      var i = parseInt(plate.getAttribute('data-index'), 10);
      if (!isNaN(i)) openLightbox(i);
    });

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        measureNotice();
        scheduleMasonry();
        requestScrollUpdate();
      }, 120);
    }, { passive: true });

    window.addEventListener('load', function () {
      measureNotice();
      scheduleMasonry();
      requestScrollUpdate();
    });

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () {
        measureNotice();
        scheduleMasonry();
        requestScrollUpdate();
      }).catch(function () {});
    }
  }

  /* ---------- start ---------- */
  function start() {
    setupStaticEvents();
    initLightbox();
    setupCoverSpotlight();
    setupEmbers();

    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    updateScroll();

    loadData();
    window.setTimeout(hideBoot, reduced ? 0 : 420);
    window.addEventListener('load', function () {
      window.setTimeout(hideBoot, reduced ? 0 : 100);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
