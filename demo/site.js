// Shared by every page: figure lightbox and page-section highlighting. No libraries.
(function () {
  // click a figure to enlarge it
  var dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.innerHTML = '<form method="dialog"><button class="close" aria-label="Close picture">Close ✕</button></form><img alt=""><p class="cap"></p>';
  document.body.appendChild(dlg);
  var big = dlg.querySelector('img'), cap = dlg.querySelector('.cap');
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('figure img');
    if (img && dlg.showModal) {
      big.src = img.currentSrc || img.src; big.alt = img.alt;
      var fc = img.parentElement.querySelector('figcaption'); cap.textContent = fc ? fc.textContent : '';
      dlg.showModal();
    } else if (e.target === dlg) { dlg.close(); }
  });
  document.querySelectorAll('figure img').forEach(function (i) { i.title = 'Click to enlarge'; });

  // highlight the section being read in the sub-navigation
  var links = [].slice.call(document.querySelectorAll('.subnav a'));
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          links.forEach(function (a) { a.classList.remove('on'); });
          map[en.target.id].classList.add('on');
          // keep the active link visible by moving only the bar sideways (scrollIntoView would also move the page)
          var bar = map[en.target.id].parentElement, a = map[en.target.id];
          bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
})();
