// Q-SHIELD Lab: hover interactivity shared by every page.
// Cards get a soft light that follows the pointer, and the animated icons start when they scroll into view.
(function () {
  var CARDS = '.grant-card,.resource-card,.research-project-card,.research-past-card,.pillar-card,.step-card,' +
    '.course-card,.collab-card,.roster-card,.update-item,.event-card,.pub,.contact-card,.research-applicant-card,.roster-row';
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

  document.querySelectorAll(CARDS).forEach(function (el) {
    el.classList.add('spot');
    if (!fine) return;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  // Icons animate only while they are on screen (saves battery, and they "wake up" as you scroll).
  var icons = document.querySelectorAll('.qi');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('qi-on', en.isIntersecting); });
    }, { rootMargin: '40px' });
    icons.forEach(function (i) { io.observe(i); });
  } else {
    icons.forEach(function (i) { i.classList.add('qi-on'); });
  }
})();
