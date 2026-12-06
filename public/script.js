// Scroll progress, scroll reveal, active section highlighting and page
// transitions. No dependencies.

(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  // ── Scroll progress bar in the top bar ──────────────────────
  // Written directly on scroll so it keeps working in tabs where
  // requestAnimationFrame is throttled.
  var topbar = document.querySelector(".topbar");

  // ── The route: a 3D deck of four builds ─────────────────────
  var route = document.querySelector(".route");
  var routeTrack = route ? route.querySelector(".route__track") : null;
  var routePanels = route ? Array.prototype.slice.call(route.querySelectorAll(".route__panel")) : [];
  var routeNum = route ? route.querySelector(".route__hud-num") : null;
  var routePlace = route ? route.querySelector(".route__hud-place") : null;
  var routeScene = route ? route.querySelector(".route__scene") : null;
  var route3D = window.matchMedia("(min-width: 861px) and (prefers-reduced-motion: no-preference)");

  // The deck is a ring: each panel sits on the turntable at its own angle,
  // so scrolling turns the whole model and neighbours stay on the edge.
  var ROUTE_STEP = 46;    // degrees between neighbouring panels
  var ROUTE_RADIUS = 400; // px from the ring's centre to each panel
  var routeFit = 1;

  // A short window would clip the tall detail panels, so scale the whole deck
  // to the stage rather than cropping the last line of a write-up.
  function measureRoute() {
    if (!routeScene || !routePanels.length) return;

    var sceneHeight = routeScene.clientHeight;
    if (!route3D.matches || sceneHeight < 200) {
      routeFit = 1;
      return;
    }

    var perspective = parseFloat(window.getComputedStyle(routeScene).perspective) || 0;
    var front = perspective > ROUTE_RADIUS ? perspective / (perspective - ROUTE_RADIUS) : 1;
    var tallest = 0;

    routePanels.forEach(function (panel) {
      tallest = Math.max(tallest, panel.offsetHeight * front);
    });

    var room = sceneHeight - 20;
    routeFit = tallest > room ? Math.max(0.6, room / tallest) : 1;
  }

  function updateRoute() {
    if (!routeTrack || !routePanels.length) return;

    // Phones and reduced-motion readers get the stacked list; strip 3D state.
    if (!route3D.matches) {
      routePanels.forEach(function (panel) {
        panel.style.transform = "";
        panel.style.opacity = "";
        panel.style.filter = "";
        panel.style.zIndex = "";
        panel.removeAttribute("inert");
        panel.removeAttribute("aria-hidden");
      });
      return;
    }

    var rect = routeTrack.getBoundingClientRect();
    var scrollable = routeTrack.offsetHeight - window.innerHeight;
    var progress = scrollable > 0 ? -rect.top / scrollable : 0;
    progress = Math.min(1, Math.max(0, progress));

    var position = progress * (routePanels.length - 1);

    if (route) route.style.setProperty("--journey", progress.toFixed(3));

    routePanels.forEach(function (panel, i) {
      var delta = i - position;
      var distance = Math.abs(delta);

      panel.style.transform =
        "translate(-50%, -50%) " +
        "rotateY(" + (delta * ROUTE_STEP).toFixed(2) + "deg) " +
        "translateZ(" + ROUTE_RADIUS + "px) " +
        "rotateX(" + (-3 - Math.min(distance, 2) * 2).toFixed(2) + "deg) " +
        "scale(" + routeFit.toFixed(3) + ")";
      panel.style.opacity = Math.max(0, 1 - distance * 0.33).toFixed(3);
      panel.style.filter = distance > 1
        ? "blur(" + Math.min(2, (distance - 1) * 1.4).toFixed(1) + "px)"
        : "";
      panel.style.zIndex = String(100 - Math.round(distance * 10));

      // Only the panel in front should be reachable by keyboard or AT.
      if (distance >= 0.55) {
        panel.setAttribute("inert", "");
        panel.setAttribute("aria-hidden", "true");
      } else {
        panel.removeAttribute("inert");
        panel.removeAttribute("aria-hidden");
      }
    });

    var nearest = Math.round(position);
    if (routeNum) routeNum.textContent = "0" + (nearest + 1);
    if (routePlace) {
      routePlace.textContent = routePanels[nearest].getAttribute("data-place") || routePlace.textContent;
    }
  }

  if (route3D.addEventListener) route3D.addEventListener("change", updateRoute);

  function updateProgress() {
    var max = root.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    root.style.setProperty("--progress", p.toFixed(4));

    if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 6);
    document.body.classList.toggle("is-deep", window.scrollY > 600);
    if (toTop) toTop.tabIndex = window.scrollY > 600 ? 0 : -1;
    updateRoute();
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", function () {
    measureRoute();
    updateProgress();
  }, { passive: true });

  measureRoute();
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

  // ── Pointer light ───────────────────────────────────────────
  // Lives on the viewport and eases toward the cursor, so it reads as a
  // soft light in the room rather than a box that ends at a panel edge.
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    var targetX = window.innerWidth / 2;
    var targetY = window.innerHeight * 0.32;
    var lightX = targetX;
    var lightY = targetY;
    var following = false;
    var lit = false;

    var follow = function () {
      lightX += (targetX - lightX) * 0.14;
      lightY += (targetY - lightY) * 0.14;
      root.style.setProperty("--px", Math.round(lightX) + "px");
      root.style.setProperty("--py", Math.round(lightY) + "px");

      if (Math.abs(targetX - lightX) > 0.5 || Math.abs(targetY - lightY) > 0.5) {
        window.requestAnimationFrame(follow);
      } else {
        following = false;
      }
    };

    window.addEventListener("pointermove", function (event) {
      targetX = event.clientX;
      targetY = event.clientY;

      if (!lit) {
        // First sighting: place the light under the cursor immediately, so it
        // is correct even in windows where animation frames are throttled.
        lit = true;
        lightX = targetX;
        lightY = targetY;
        root.style.setProperty("--px", Math.round(lightX) + "px");
        root.style.setProperty("--py", Math.round(lightY) + "px");
        document.body.classList.add("has-pointer-light");
        return;
      }

      if (!following) {
        following = true;
        window.requestAnimationFrame(follow);
      }
    }, { passive: true });

    window.addEventListener("pointerleave", function () {
      lit = false;
      document.body.classList.remove("has-pointer-light");
    });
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

  // ── Photograph lightbox ─────────────────────────────────────
  var lightbox = document.getElementById("lightbox");

  if (lightbox && typeof lightbox.showModal === "function") {
    var lightboxImg = lightbox.querySelector(".lightbox__img");
    var lightboxCaption = lightbox.querySelector(".lightbox__caption");
    var lightboxOpener = null;

    var openLightbox = function (button) {
      var image = button.querySelector("img");
      if (!image) return;

      var shot = button.closest(".shot");
      var caption = shot ? shot.querySelector("figcaption") : null;

      lightboxImg.src = image.currentSrc || image.src;
      lightboxImg.alt = image.alt;
      lightboxCaption.textContent = caption ? caption.textContent.trim() : "";

      // The thumbnail is already decoded, so its intrinsic size is known:
      // double it, but never past the viewport, the 1180px frame or 78vh tall.
      var sourceWidth = image.naturalWidth || 1200;
      var sourceHeight = image.naturalHeight || sourceWidth * 0.7;
      var target = Math.min(sourceWidth * 2, window.innerWidth * 0.92, 1180);
      target = Math.min(target, (window.innerHeight * 0.78) * (sourceWidth / sourceHeight));
      lightboxImg.style.width = Math.round(target) + "px";

      lightboxOpener = button;
      document.documentElement.classList.add("is-locked");
      if (!lightbox.open) lightbox.showModal();
    };

    Array.prototype.slice.call(document.querySelectorAll(".shot__open")).forEach(function (button) {
      button.addEventListener("click", function () { openLightbox(button); });
    });

    lightbox.addEventListener("click", function (event) {
      // Clicks on the backdrop land on the dialog element itself.
      if (event.target === lightbox) lightbox.close();
    });

    lightbox.querySelector(".lightbox__close").addEventListener("click", function () {
      lightbox.close();
    });

    lightbox.addEventListener("close", function () {
      document.documentElement.classList.remove("is-locked");
      if (lightboxOpener) {
        lightboxOpener.focus();
        lightboxOpener = null;
      }
    });
  }

  // ── Back to top ─────────────────────────────────────────────
  var toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.setAttribute("aria-label", "Back to top");
  toTop.tabIndex = window.scrollY > 600 ? 0 : -1;
  toTop.appendChild(document.createTextNode("↑"));
  document.body.appendChild(toTop);

  toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });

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
