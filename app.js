(function () {
  'use strict';

  const REPO = 'swansong77/pocketdesk';
  const CACHE_KEY = 'pocketdesk_latest_release_v1';
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const announcer = document.getElementById('live-announcer');

  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = '';
    setTimeout(() => {
      announcer.textContent = msg;
    }, 30);
  }

  // Mobile menu toggle (with Escape & outside-click dismissal)
  const menuBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  function closeMobileNav(returnFocus) {
    if (!mobileNav || !menuBtn || !mobileNav.classList.contains('open')) return;
    mobileNav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (returnFocus && menuBtn.offsetParent !== null) menuBtn.focus();
  }
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = mobileNav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileNav(false));
    });
    document.addEventListener('click', (e) => {
      if (!mobileNav.contains(e.target) && !menuBtn.contains(e.target)) {
        closeMobileNav(false);
      }
    });
  }

  // Accessible tablist controller
  function wireTabs(tablistSelector, panelSelector, dataAttr) {
    const tablist = document.querySelector(tablistSelector);
    if (!tablist) return null;
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = Array.from(document.querySelectorAll(panelSelector));

    function activate(targetId, focusTab) {
      tabs.forEach((t) => {
        const active = t.getAttribute(dataAttr) === targetId;
        t.setAttribute('aria-selected', String(active));
        t.tabIndex = active ? 0 : -1;
        if (active && focusTab) t.focus();
      });
      panels.forEach((p) => {
        p.classList.toggle('active', p.id === targetId);
      });
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab.getAttribute(dataAttr), false));
      tab.addEventListener('keydown', (e) => {
        let next = idx;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        else return;
        e.preventDefault();
        activate(tabs[next].getAttribute(dataAttr), true);
      });
    });

    return { activate };
  }

  const showcaseTabs = wireTabs('#showcase-tabs', '.showcase-panel', 'aria-controls');
  const setupTabs = wireTabs('#setup-tabs', '.setup-panel', 'aria-controls');

  // Deep-link hash activation (e.g. #setup-ios, #shot-grid)
  function applyHashTab() {
    const hash = (window.location.hash || '').slice(1);
    if (!hash) return;
    const panel = document.getElementById(hash);
    if (!panel) return;
    if (panel.classList.contains('setup-panel') && setupTabs) {
      setupTabs.activate(hash, false);
      const sec = document.getElementById('setup');
      if (sec) sec.scrollIntoView({ behavior: 'auto' });
    } else if (panel.classList.contains('showcase-panel') && showcaseTabs) {
      showcaseTabs.activate(hash, false);
      const sec = document.getElementById('showcase');
      if (sec) sec.scrollIntoView({ behavior: 'auto' });
    }
  }

  // Strictly local OS detection (zero tracking) to highlight matching setup tab & download
  function detectClientOs() {
    const ua = (navigator.userAgent || '').toLowerCase();
    const plat = (navigator.platform || '').toLowerCase();
    if (/iphone|ipad|ipod/.test(ua) || (plat.includes('mac') && navigator.maxTouchPoints > 1)) {
      return { tab: 'setup-ios', asset: 'pocketdesk-client-ios-unsigned.ipa' };
    }
    if (/android/.test(ua)) {
      return { tab: null, asset: 'pocketdesk-client-android.apk' };
    }
    if (plat.includes('win') || ua.includes('windows')) {
      return { tab: 'setup-win', asset: 'pocketdesk-client-windows-x86_64.zip' };
    }
    if (plat.includes('mac') || ua.includes('mac os')) {
      return { tab: 'setup-mac', asset: 'pocketdesk-client-macos.zip' };
    }
    if (plat.includes('linux') || ua.includes('linux')) {
      return { tab: 'setup-linux', asset: 'pocketdesk-client-linux-x86_64.tar.gz' };
    }
    return null;
  }

  const detected = detectClientOs();
  if (detected) {
    if (detected.tab && setupTabs) {
      setupTabs.activate(detected.tab, false);
    }
    if (detected.asset) {
      const card = document.querySelector(`[data-asset="${detected.asset}"]`);
      if (card) {
        card.classList.add('recommended');
        if (!card.querySelector('.rec-badge')) {
          const badge = document.createElement('span');
          badge.className = 'rec-badge';
          badge.textContent = 'Your OS';
          card.appendChild(badge);
        }
      }
    }
  }

  // Deep-link hash overrides OS auto-selection when explicitly targeted
  applyHashTab();
  window.addEventListener('hashchange', applyHashTab);

  // Copy buttons with fallback feedback
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target) return;
      const text = target.textContent.trim();
      const prev = btn.dataset.origLabel || btn.textContent;
      btn.dataset.origLabel = prev;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        btn.classList.add('copied');
        announce('Command copied to clipboard');
      } catch {
        const range = document.createRange();
        range.selectNodeContents(target);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        btn.textContent = 'Selected';
        announce('Command selected; press Copy to copy');
      }
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove('copied');
      }, 1700);
    });
  });

  // Screenshot lightbox with prev/next navigation across all 5 showcase screenshots
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCap = document.getElementById('lightbox-caption');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');
  const showcaseBtns = Array.from(document.querySelectorAll('.showcase-btn'));
  let currentIdx = 0;
  let lastTrigger = null;

  function renderLightbox(idx, shouldAnnounce) {
    if (!showcaseBtns.length || !lightboxImg || !lightboxCap) return;
    currentIdx = (idx + showcaseBtns.length) % showcaseBtns.length;
    const img = showcaseBtns[currentIdx].querySelector('img');
    if (!img) return;
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCap.textContent = img.alt;
    if (lightboxCounter) {
      lightboxCounter.textContent = `${currentIdx + 1} / ${showcaseBtns.length}`;
    }
    if (shouldAnnounce) {
      announce(`Screenshot ${currentIdx + 1} of ${showcaseBtns.length}: ${img.alt}`);
    }
  }

  function openLightbox(idx, trigger) {
    if (!lightbox) return;
    lastTrigger = trigger || null;
    renderLightbox(idx, true);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains('open')) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const activeBtn = showcaseBtns[currentIdx];
    const activePanel = activeBtn ? activeBtn.closest('.showcase-panel') : null;
    if (activePanel && showcaseTabs) {
      showcaseTabs.activate(activePanel.id, false);
    }
    const focusTarget = activeBtn || lastTrigger;
    if (focusTarget) focusTarget.focus();
  }

  showcaseBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => openLightbox(idx, btn));
  });
  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => renderLightbox(currentIdx - 1, true));
  if (lightboxNext) lightboxNext.addEventListener('click', () => renderLightbox(currentIdx + 1, true));
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    // Touch swipe navigation on mobile/tablets
    let touchStartX = null;
    lightbox.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    lightbox.addEventListener('touchend', (e) => {
      if (touchStartX === null || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) >= 45) {
        renderLightbox(dx < 0 ? currentIdx + 1 : currentIdx - 1, true);
      }
    }, { passive: true });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lightbox && lightbox.classList.contains('open')) {
        closeLightbox();
      } else {
        closeMobileNav(true);
      }
    } else if (lightbox && lightbox.classList.contains('open')) {
      if (e.key === 'ArrowRight') renderLightbox(currentIdx + 1, true);
      else if (e.key === 'ArrowLeft') renderLightbox(currentIdx - 1, true);
      else if (e.key === 'Tab') {
        const focusables = [lightboxClose, lightboxPrev, lightboxNext].filter(Boolean);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  // Active nav link on scroll + Back-to-top button
  const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  if ('IntersectionObserver' in window && navLinks.length > 0) {
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = '#' + entry.target.id;
          navLinks.forEach((a) => {
            a.classList.toggle('active', a.getAttribute('href') === id);
          });
        });
      },
      { rootMargin: '-30% 0px -60% 0px' }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    window.addEventListener(
      'scroll',
      () => {
        backToTop.classList.toggle('visible', window.scrollY > 700);
        // Ensure final section link highlights when scrolled to page bottom
        if (navLinks.length > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
          navLinks.forEach((a, i) => a.classList.toggle('active', i === navLinks.length - 1));
        }
      },
      { passive: true }
    );
    backToTop.addEventListener('click', () => {
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  // Optional live release tag & asset-size hydration (10-minute sessionStorage cache)
  function fmtBytes(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return Math.round(bytes / 1024) + ' KB';
  }

  function applyReleaseData(data) {
    const badge = document.getElementById('latest-version');
    if (badge && data.tag_name) badge.textContent = data.tag_name;
    if (Array.isArray(data.assets)) {
      const byName = new Map(data.assets.map((a) => [a.name, a]));
      document.querySelectorAll('[data-asset]').forEach((card) => {
        const asset = byName.get(card.getAttribute('data-asset'));
        if (!asset) return;
        const sizeEl = card.querySelector('.dl-size');
        const linkEl = card.querySelector('a.btn');
        if (sizeEl) sizeEl.textContent = fmtBytes(asset.size);
        if (linkEl && asset.browser_download_url) linkEl.href = asset.browser_download_url;
      });
    }
  }

  async function hydrateLatestRelease() {
    if (!document.getElementById('latest-version')) return;
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
          applyReleaseData(parsed.data);
          return;
        }
      }
    } catch {
      // ignore storage restrictions
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return;
      const data = await res.json();
      applyReleaseData(data);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
      } catch {
        // ignore storage restrictions
      }
    } catch {
      // Static v0.1.29 fallback remains intact offline or if rate-limited.
    }
  }

  hydrateLatestRelease();
})();
