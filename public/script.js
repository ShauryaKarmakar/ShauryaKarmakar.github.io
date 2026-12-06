// Scroll progress, scroll reveal, active section highlighting and page
// transitions. No dependencies.

(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  // ── Scroll progress bar in the top bar ──────────────────────
  // Written directly on scroll so it keeps working in tabs where
  // requestAnimationFrame is throttled.
  var topbar = document.querySelector(".topbar");

  function updateProgress() {
    var max = root.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    root.style.setProperty("--progress", p.toFixed(4));

    if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 6);
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
  updateProgress();

  // ── Page transition veil ────────────────────────────────────
  // Internal links fade the page to the navy field before the next
  // document loads, so navigation reads as one continuous site.
  if (!reduce) {
    var veil = document.createElement("div");
    veil.className = "veil";
    veil.setAttribute("aria-hidden", "true");
    veil.innerHTML =
      '<span class="veil__mark"><span class="veil__bar"></span>Shaurya Karmakar</span>';
    document.body.appendChild(veil);

    var leaving = false;

    document.addEventListener("click", function (event) {
      if (leaving || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      var link = event.target.closest ? event.target.closest("a") : null;
      if (!link) return;

      var href = link.getAttribute("href");
      if (!href) return;
      if (href.charAt(0) === "#") return;
      if (href.indexOf("mailto:") === 0 || href.indexOf("tel:") === 0) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;
      if ((link.getAttribute("rel") || "").indexOf("external") !== -1) return;

      var url;
      try {
        url = new URL(link.href, window.location.href);
      } catch (err) {
        return;
      }

      if (url.origin !== window.location.origin) return;

      // Same document, different fragment: let the browser scroll.
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.hash
      ) {
        return;
      }

      event.preventDefault();
      leaving = true;
      veil.classList.add("is-on");

      window.setTimeout(function () {
        window.location.href = url.href;
      }, 300);
    });

    // Coming back (including bfcache restores) must not keep the veil up.
    window.addEventListener("pageshow", function () {
      leaving = false;
      veil.classList.remove("is-on");
    });
  }

  // ── Scroll reveal ───────────────────────────────────────────
  // Section headings are staged with the body copy around them.
  Array.prototype.slice.call(document.querySelectorAll(".section-head")).forEach(function (el) {
    el.classList.add("reveal");
  });

  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));

  // Stagger siblings so a row of cards arrives in sequence.
  revealEls.forEach(function (el) {
    var siblings = Array.prototype.filter.call(
      el.parentNode.children,
      function (node) { return node.classList && node.classList.contains("reveal"); }
    );
    var index = siblings.indexOf(el);
    el.style.setProperty("--i", Math.min(index < 0 ? 0 : index, 5));
  });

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

  // ── Hero: a soft glow that follows the pointer ──────────────
  var hero = document.querySelector(".hero");

  if (hero && !reduce && window.matchMedia("(hover: hover)").matches) {
    hero.addEventListener("pointermove", function (event) {
      var box = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", (event.clientX - box.left) + "px");
      hero.style.setProperty("--my", (event.clientY - box.top) + "px");
    }, { passive: true });
  }

  // ── Section headings: words rise out of a mask ──────────────
  if (!reduce) {
    Array.prototype.slice.call(document.querySelectorAll(".section-head h2")).forEach(function (heading) {
      if (heading.children.length) return;

      var words = heading.textContent.trim().split(/\s+/);
      if (words.length < 2) return;

      heading.textContent = "";
      heading.classList.add("words");

      words.forEach(function (word, i) {
        var mask = document.createElement("span");
        mask.className = "w";

        var inner = document.createElement("span");
        inner.className = "w__i";
        inner.textContent = word;
        inner.style.setProperty("--wi", Math.min(i, 12));

        mask.appendChild(inner);
        heading.appendChild(mask);
        if (i < words.length - 1) heading.appendChild(document.createTextNode(" "));
      });
    });
  }

  // ── System diagrams: connectors draw themselves in ──────────
  if (!reduce && "IntersectionObserver" in window) {
    var drawDiagram = function (diagram) {
      var paths = Array.prototype.slice.call(diagram.querySelectorAll(".d-line path"));
      paths.forEach(function (path, i) {
        if (typeof path.getTotalLength !== "function") return;
        var length = path.getTotalLength();
        if (!length) return;

        path.style.strokeDasharray = length + " " + length;
        path.style.strokeDashoffset = length;
        // Commit the start state before handing over to the transition.
        void path.getBoundingClientRect();
        path.style.transition =
          "stroke-dashoffset 1.1s cubic-bezier(0.22, 0.7, 0.2, 1) " + (i * 0.12) + "s";
        path.style.strokeDashoffset = "0";
      });
      diagram.classList.add("is-drawn");
    };

    var diagramObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        drawDiagram(entry.target);
        diagramObserver.unobserve(entry.target);
      });
    }, { threshold: 0.2 });

    Array.prototype.slice.call(document.querySelectorAll(".diagram"))
      .forEach(function (diagram) { diagramObserver.observe(diagram); });
  }

  // ── Active nav link ─────────────────────────────────────────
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
