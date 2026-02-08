// sidebar.js - stable toggle that avoids layout jump
(function () {
  const sidebar = document.getElementById('appSidebar');
  const toggleBtn = document.getElementById('sidebarToggle');
  const closeBtn = document.getElementById('sidebarCloseBtn');
  const backdrop = document.getElementById('sidebarBackdrop');

  const PREF_KEY = 'sidebarCollapsed';

  function setCollapsedState(collapsed) {
    // prefer body class so CSS for .app-content can react
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    // for mobile overlay, we might want .app-sidebar.collapsed class too
    if (collapsed) {
      sidebar.classList.add('collapsed');
      // remove open state
      document.body.classList.remove('sidebar-open');
      backdrop.classList.add('hidden');
    } else {
      sidebar.classList.remove('collapsed');
    }
    localStorage.setItem(PREF_KEY, collapsed ? '1' : '0');
  }

  // load saved state (desktop only)
  const saved = localStorage.getItem(PREF_KEY);
  if (saved === '1') {
    setCollapsedState(true);
  }

  // desktop toggle button
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function (e) {
      // On small screens we want overlay open, on large screens collapse/reserve width
      if (window.innerWidth <= 991) {
        // mobile: toggle overlay open/close
        const isOpen = document.body.classList.toggle('sidebar-open');
        if (isOpen) {
          sidebar.classList.add('open');
          backdrop.classList.remove('hidden');
        } else {
          sidebar.classList.remove('open');
          backdrop.classList.add('hidden');
        }
      } else {
        // desktop: toggle collapsed state that reserves a small left gutter
        const isCollapsed = !document.body.classList.contains('sidebar-collapsed');
        setCollapsedState(isCollapsed);
      }
    });
  }

  // mobile close button inside sidebar
  if (closeBtn) {
    closeBtn.addEventListener('click', function () {
      sidebar.classList.remove('open');
      document.body.classList.remove('sidebar-open');
      document.getElementById('sidebarBackdrop').classList.add('hidden');
    });
  }

  // clicking backdrop closes mobile sidebar
  if (backdrop) {
    backdrop.addEventListener('click', function () {
      sidebar.classList.remove('open');
      document.body.classList.remove('sidebar-open');
      backdrop.classList.add('hidden');
    });
  }

  // handle resize: if user resizes into mobile, remove collapsed saved state visual to avoid conflicts
  window.addEventListener('resize', function () {
    if (window.innerWidth <= 991) {
      // don't reserve collapsed margin on mobile view (we want overlay)
      document.body.classList.remove('sidebar-collapsed');
    } else {
      // restore saved on desktop if user had it
      if (localStorage.getItem(PREF_KEY) === '1') {
        document.body.classList.add('sidebar-collapsed');
      }
    }
  });
})();
