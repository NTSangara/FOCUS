(() => {
  'use strict';

  const STORAGE_KEY = 'focus.activeTab';

  function initTabs() {
    const nav = document.querySelector('nav.tabs');
    const indicator = nav?.querySelector('.nav-indicator');
    const tabButtons = Array.from(document.querySelectorAll('nav.tabs .tab-btn'));
    const pages = Array.from(document.querySelectorAll('.page-section'));

    if (!nav || !tabButtons.length || !pages.length) return null;

    const scrollPositions = new Map();
    let activeId = null;

    function positionIndicator(targetTab) {
      if (!indicator || !targetTab) return;
      const x = targetTab.offsetLeft;
      const width = targetTab.offsetWidth;
      indicator.style.width = `${width}px`;
      indicator.style.transform = `translate3d(${x}px, 0, 0)`;
    }

    function showPage(targetId, { updateHash = true } = {}) {
      const targetTab = tabButtons.find(btn => btn.dataset.target === targetId);
      const targetPage = pages.find(page => page.id === targetId);
      if (!targetTab || !targetPage) return;

      if (activeId && activeId !== targetId) {
        const currentPage = pages.find(page => page.id === activeId);
        if (currentPage) scrollPositions.set(activeId, currentPage.scrollTop);
      }

      activeId = targetId;

      pages.forEach(page => {
        const isActive = page.id === targetId;
        page.classList.toggle('activePage', isActive);
        page.setAttribute('aria-hidden', String(!isActive));
        page.inert = !isActive;
      });

      tabButtons.forEach(btn => {
        const isActive = btn === targetTab;
        btn.classList.toggle('activeTab', isActive);
        btn.setAttribute('aria-selected', String(isActive));
        btn.tabIndex = isActive ? 0 : -1;
      });

      const savedScroll = scrollPositions.get(targetId) ?? 0;
      targetPage.scrollTop = savedScroll;

      positionIndicator(targetTab);

      try {
        localStorage.setItem(STORAGE_KEY, targetId);
      } catch {
        // Ignore storage errors in private browsing
      }

      if (updateHash && location.hash !== `#${targetId}`) {
        history.replaceState(null, '', `#${targetId}`);
      }
    }

    // Event delegation for tab clicks
    nav.addEventListener('click', event => {
      const btn = event.target.closest('.tab-btn');
      if (!btn || !btn.dataset.target) return;
      showPage(btn.dataset.target);
    });

    // Keyboard navigation across tabs
    nav.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const currentIndex = tabButtons.indexOf(document.activeElement);
      if (currentIndex === -1) return;

      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (currentIndex + delta + tabButtons.length) % tabButtons.length;
      const nextTab = tabButtons[nextIndex];
      nextTab.focus();
      showPage(nextTab.dataset.target);
    });

    // Keep indicator aligned on resize / orientation change on iPhone
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        const activeTab = tabButtons.find(btn => btn.classList.contains('activeTab'));
        positionIndicator(activeTab);
      });
      observer.observe(nav);
    } else {
      window.addEventListener('resize', () => {
        const activeTab = tabButtons.find(btn => btn.classList.contains('activeTab'));
        positionIndicator(activeTab);
      });
    }

    // Determine initial tab: URL hash -> saved localStorage -> HTML default
    const hashId = location.hash.slice(1);
    let savedId = null;
    try {
      savedId = localStorage.getItem(STORAGE_KEY);
    } catch {
      savedId = null;
    }
    const defaultId = nav.querySelector('.tab-btn.activeTab')?.dataset.target || pages[0].id;
    const initialId = [hashId, savedId, defaultId].find(id =>
      id && pages.some(page => page.id === id)
    );

    showPage(initialId, { updateHash: false });

    // Enable nav glide animation only after initial position is painted
    requestAnimationFrame(() => {
      requestAnimationFrame(() => nav.classList.add('is-animated'));
    });

    return { showPage };
  }

  function initButtons(tabController) {
    document.addEventListener('click', event => {
      const btn = event.target.closest('.btn-1');
      if (!btn) return;

      // Retrigger click feedback animation cleanly
      btn.classList.remove('is-clicked');
      void btn.offsetWidth;
      btn.classList.add('is-clicked');

      const action = btn.dataset.action;
      if (action === 'next-section') {
        const currentSection = btn.closest('.bo');
        const nextSection = currentSection?.nextElementSibling;
        if (nextSection) {
          nextSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (action === 'switch-tab' && btn.dataset.goTab) {
        tabController?.showPage(btn.dataset.goTab);
      }
    });

    document.addEventListener('animationend', event => {
      if (event.animationName === 'btnClickFeedback') {
        event.target.classList.remove('is-clicked');
      }
    });
  }

  function initPhotoOverlay() {
    const overlay = document.getElementById('photoOverlay');
    const overlayImage = document.getElementById('overlayImage');
    const closeBtn = overlay?.querySelector('.close-btn');

    if (!overlay || !overlayImage || !closeBtn) return;

    let lastFocusedEl = null;

    function openOverlay(img) {
      lastFocusedEl = document.activeElement;
      overlayImage.src = img.currentSrc || img.src;
      overlayImage.alt = img.alt || 'Expanded gallery photo';
      overlay.classList.remove('hidden');
      closeBtn.focus();
    }

    function closeOverlay() {
      if (overlay.classList.contains('hidden')) return;
      overlay.classList.add('hidden');
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
    }

    overlay.addEventListener('transitionend', event => {
      if (event.target === overlay && overlay.classList.contains('hidden')) {
        overlayImage.src = '';
      }
    });

    // Delegated listener for gallery photos and timeline photos
    document.addEventListener('click', event => {
      const img = event.target.closest('ul.photos img, .timeline-img');
      if (img && !img.hidden && img.getAttribute('src')) {
        openOverlay(img);
      }
    });

    closeBtn.addEventListener('click', closeOverlay);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeOverlay();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeOverlay();
    });
  }

  function initHeaderMenu(tabController) {
    const header = document.querySelector('.site-header');
    const toggleBtn = header?.querySelector('.menu-toggle');
    const menu = document.getElementById('headerMenu');

    if (!header || !toggleBtn || !menu) return;

    function setMenuOpen(isOpen) {
      header.classList.toggle('is-menu-open', isOpen);
      menu.classList.toggle('is-open', isOpen);
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      toggleBtn.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      menu.setAttribute('aria-hidden', String(!isOpen));
      menu.inert = !isOpen;
    }

    toggleBtn.addEventListener('click', event => {
      event.stopPropagation();
      setMenuOpen(!menu.classList.contains('is-open'));
    });

    menu.addEventListener('click', event => {
      const item = event.target.closest('.dropdown-item');
      if (!item) return;

      if (item.dataset.goTab) {
        tabController?.showPage(item.dataset.goTab);
      } else if (item.dataset.menuAction === 'scroll-top') {
        const activePage = document.querySelector('.page-section.activePage');
        activePage?.scrollTo({ top: 0, behavior: 'smooth' });
      }

      setMenuOpen(false);
    });

    document.addEventListener('click', event => {
      if (menu.classList.contains('is-open') && !header.contains(event.target) && !menu.contains(event.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) {
        setMenuOpen(false);
        toggleBtn.focus();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const tabController = initTabs();
    initHeaderMenu(tabController);
    initButtons(tabController);
    initPhotoOverlay();
  });
})();