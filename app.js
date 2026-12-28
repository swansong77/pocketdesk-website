(function () {
  'use strict';

  const REPO = 'swansong77/pocketdesk';

  // Mobile menu toggle
  const menuBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Generic accessible tablist controller
  function wireTabs(tablistSelector, panelSelector, dataAttr) {
    const tablist = document.querySelector(tablistSelector);
    if (!tablist) return;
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
  }

  wireTabs('#showcase-tabs', '.showcase-panel', 'aria-controls');
  wireTabs('#setup-tabs', '.setup-panel', 'aria-controls');

  // Copy buttons
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target) return;
      const text = target.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        const prev = btn.textContent;
        btn.textContent = 'Copied';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove('copied');
        }, 1600);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(target);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  });

  // Screenshot lightbox
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCap = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');
  let lastTrigger = null;

  function openLightbox(src, alt, trigger) {
    if (!lightbox || !lightboxImg || !lightboxCap) return;
    lastTrigger = trigger || null;
    lightboxImg.src = src;
    lightboxImg.alt = alt;
    lightboxCap.textContent = alt;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains('open')) return;
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll('.showcase-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const img = btn.querySelector('img');
      if (img) openLightbox(img.src, img.alt, btn);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });

  // Active nav link on scroll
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

  // Optional live release tag & asset-size hydration from GitHub Releases API
  function fmtBytes(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return Math.round(bytes / 1024) + ' KB';
  }

  async function hydrateLatestRelease() {
    const badge = document.getElementById('latest-version');
    if (!badge) return;
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.tag_name) {
        badge.textContent = data.tag_name;
      }
      if (Array.isArray(data.assets)) {
        const byName = new Map(data.assets.map((a) => [a.name, a]));
        document.querySelectorAll('[data-asset]').forEach((card) => {
          const name = card.getAttribute('data-asset');
          const asset = byName.get(name);
          if (!asset) return;
          const sizeEl = card.querySelector('.dl-size');
          const linkEl = card.querySelector('a.btn');
          if (sizeEl) sizeEl.textContent = fmtBytes(asset.size);
          if (linkEl && asset.browser_download_url) linkEl.href = asset.browser_download_url;
        });
      }
    } catch {
      // Static v0.1.29 fallback stays intact offline or if rate-limited.
    }
  }

  hydrateLatestRelease();
})();
