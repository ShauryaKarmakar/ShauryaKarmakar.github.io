// Scroll progress, scroll reveal and active section highlighting. No dependencies.

(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Scroll progress bar in the top bar. Written directly on scroll so it keeps
  // working in tabs where requestAnimationFrame is throttled.
  var root = document.documentElement;

  function updateProgress() {
    var max = root.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    root.style.setProperty("--progress", p.toFixed(4));
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
  updateProgress();

  // Scroll reveal
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));

  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    // Safety net: reveal anything currently on screen if the observer has not
    // reported by 2.5s. Guards against environments that suppress callbacks.
    window.setTimeout(function () {
      revealEls.forEach(function (el) {
        if (el.classList.contains("is-in")) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-in");
      });
    }, 2500);

    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  // Active nav link
  var links = Array.prototype.slice.call(document.querySelectorAll(".topbar__nav a"));
  var targets = links
    .map(function (link) {
      var href = link.getAttribute("href") || "";
      if (href.charAt(0) !== "#") return null;
      var section = document.getElementById(href.slice(1));
      return section ? { link: link, section: section } : null;
    })
    .filter(Boolean);

  if (!targets.length || !("IntersectionObserver" in window)) return;

  var navObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      targets.forEach(function (t) {
        t.link.classList.toggle("is-active", t.section === entry.target);
      });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });

  targets.forEach(function (t) { navObserver.observe(t.section); });
})();
