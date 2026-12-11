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
    document.body.classList.toggle("is-deep", window.scrollY > 600);
    if (toTop) toTop.tabIndex = window.scrollY > 600 ? 0 : -1;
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

    var veilFade = null;

    // The fade is handed to the browser as its own animation, not left to a
    // style change. A style change waits for the next redraw, so the fade can
    // start late. An animation starts on the spot.
    window.siteVeil = function () {
      if (veil.classList.contains("is-on")) return;
      veil.classList.add("is-on");
      // The starting value is read now, so the fade has a value to grow from
      // even in a browser without the animation below.
      void veil.offsetWidth;
      if (veil.animate) {
        if (veilFade) veilFade.cancel();
        veilFade = veil.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 280, easing: "ease-out", fill: "both" }
        );
      }
      return veilFade;
    };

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
      window.siteVeil();

      window.setTimeout(function () {
        window.location.href = url.href;
      }, 340);
    });

    // Coming back (including bfcache restores) must not keep the veil up.
    // The fade has to be cancelled too: it holds its last frame, so the
    // violet would otherwise stay over the page.
    window.addEventListener("pageshow", function () {
      leaving = false;
      veil.classList.remove("is-on");
      if (veilFade) { veilFade.cancel(); veilFade = null; }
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

  // ── Grid wave ──────────────────────────────────────────────
  // The wave of violet lines follows the cursor with a short ease, so it
  // trails a moment behind the pointer instead of snapping to it. The CSS
  // reads the two values and holds the wave there. A window set to reduced
  // motion, or a touch screen with no pointer, gets no wave: nothing is
  // set for it, so the grid stays plain.
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    var pointerX = window.innerWidth / 2;
    var pointerY = window.innerHeight / 2;
    var waveX = pointerX;
    var waveY = pointerY;
    var following = false;
    var seen = false;

    var step = function () {
      waveX += (pointerX - waveX) * 0.14;
      waveY += (pointerY - waveY) * 0.14;
      root.style.setProperty("--px", Math.round(waveX) + "px");
      root.style.setProperty("--py", Math.round(waveY) + "px");

      if (Math.abs(pointerX - waveX) > 0.5 || Math.abs(pointerY - waveY) > 0.5) {
        window.requestAnimationFrame(step);
      } else {
        following = false;
      }
    };

    window.addEventListener("pointermove", function (event) {
      pointerX = event.clientX;
      pointerY = event.clientY;

      if (!seen) {
        // First sighting: put the wave at the cursor, so it is right even
        // in windows where animation frames are throttled.
        seen = true;
        waveX = pointerX;
        waveY = pointerY;
        root.style.setProperty("--px", Math.round(waveX) + "px");
        root.style.setProperty("--py", Math.round(waveY) + "px");
        return;
      }

      if (!following) {
        following = true;
        window.requestAnimationFrame(step);
      }
    }, { passive: true });
  }

  // ── Grid swell ─────────────────────────────────────────────
  // The lines of the backdrop roll up and down like a slow swell at sea.
  // The grid is cut into a few strips, and each strip sits a pixel or two
  // above or below its neighbour. The offset runs from the top of the
  // screen to the bottom like a wave on the water. Only a transform
  // moves, so the graphics card slides each strip and no line is drawn
  // again. The uprights of the grid do not change shape: a line that
  // slides along itself is the same line, so the wave shows on the cross
  // lines, which is how a swell reads.
  //
  // The lit window of the cursor rides on the same swell, because its
  // lines are the same lines: it takes one more lift from the CSS, so
  // the glow stays on the grid it belongs to.
  if (!reduce) {
    var field = document.querySelector(".grid-field");

    if (field) {
      // The lines are drawn on one canvas, as curves, so a cross line is
      // one unbroken ripple from the left edge to the right edge. A grid
      // cut into strips would step at every seam; a drawn curve cannot.
      var canvas = document.createElement("canvas");
      canvas.className = "grid-canvas";
      canvas.setAttribute("aria-hidden", "true");
      var ctx = canvas.getContext("2d");

      if (ctx) {
        field.appendChild(canvas);

        var CELL = 64;      // one cell of the grid, as wide as the CSS has it
        var RISE = 12;      // pixels a cross line rises and falls
        var WAVE = 460;     // pixels from one crest to the next
        var RATE = 1 / 6;   // crests that pass a point each second
        var TILT = 0.004;   // a little phase per line, so the lines do not
                            // move as one slab
        var STEP = 8;       // pixels between points along a line
        var GLOW = 227;     // radius of the light under the cursor
                            // (square root of 1.4 times 192, so the lit
                            // disc covers 40% more area again: about
                            // five and a half times the first 96)
        var LEVEL = 0.34;   // how strong the light is: kept low so the
                            // words under the pointer stay readable

        var upright = "rgba(86, 232, 255, 0.12)";
        var cross = "rgba(255, 95, 176, 0.1)";

        var ratio = 1;
        var w = 0;
        var h = 0;

        var size = function () {
          ratio = Math.min(window.devicePixelRatio || 1, 2);
          w = window.innerWidth;
          h = window.innerHeight;
          canvas.width = Math.round(w * ratio);
          canvas.height = Math.round(h * ratio);
          canvas.style.width = w + "px";
          canvas.style.height = h + "px";
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        };
        size();

        // A touch screen has no cursor. The light follows the finger while
        // it is down and fades out after it lifts, so a phone shows the
        // same light on the lines under the finger.
        var touchX = -9999;
        var touchY = -9999;
        var touchFade = 0;
        var lastTouch = 0;
        var lastFrame = 0;

        var follow = function (event) {
          if (event.pointerType === "mouse" || event.pointerType === "pen") return;
          touchX = event.clientX;
          touchY = event.clientY;
          touchFade = 1;
          lastTouch = performance.now();
        };
        document.addEventListener("pointerdown", follow, { passive: true });
        document.addEventListener("pointermove", follow, { passive: true });

        // Where a cross line sits at this moment: the wave runs across the
        // screen, and each line is a little later than the one above it.
        var lift = function (x, y, t) {
          return y + RISE * Math.sin((x / WAVE - t * RATE) * Math.PI * 2 + y * TILT);
        };

        // A light that is bright at the cursor and fades out round it. It
        // is used as the colour of the stroke, so the glow lies on the
        // lines themselves and cannot come loose from them.
        var lit = function (px, py, bright) {
          var g = ctx.createRadialGradient(px, py, 0, px, py, GLOW);
          var b = bright * LEVEL;
          // The light is spent well before the edge of the disc it is
          // drawn in, so a line fades away and never ends at a cut.
          g.addColorStop(0, "rgba(252, 255, 255, " + b.toFixed(2) + ")");
          g.addColorStop(0.3, "rgba(210, 253, 255, " + (b * 0.9).toFixed(2) + ")");
          g.addColorStop(0.55, "rgba(164, 248, 255, " + (b * 0.52).toFixed(2) + ")");
          g.addColorStop(0.75, "rgba(136, 244, 255, " + (b * 0.2).toFixed(2) + ")");
          g.addColorStop(0.9, "rgba(124, 240, 255, " + (b * 0.05).toFixed(2) + ")");
          g.addColorStop(1, "rgba(120, 238, 255, 0)");
          return g;
        };

        var draw = function (now) {
          if (canvas.width !== Math.round(window.innerWidth * ratio) ||
              canvas.height !== Math.round(window.innerHeight * ratio)) size();

          var t = now / 1000;
          var dt = lastFrame ? Math.min(now - lastFrame, 60) : 16;
          lastFrame = now;
          ctx.clearRect(0, 0, w, h);

          var uprights = new Path2D();
          var waves = new Path2D();
          var x;
          var y;

          for (x = 0; x <= w; x += CELL) {
            uprights.moveTo(x + 0.5, 0);
            uprights.lineTo(x + 0.5, h);
          }
          for (y = -CELL; y <= h + CELL; y += CELL) {
            waves.moveTo(0, lift(0, y, t));
            for (x = STEP; x <= w; x += STEP) waves.lineTo(x, lift(x, y, t));
          }

          ctx.lineWidth = 1;
          ctx.strokeStyle = upright;
          ctx.stroke(uprights);
          ctx.strokeStyle = cross;
          ctx.stroke(waves);

          var px = parseFloat(root.style.getPropertyValue("--px"));
          var py = parseFloat(root.style.getPropertyValue("--py"));
          var light = 1;

          if (touchFade > 0) {
            px = touchX;
            py = touchY;
            light = touchFade;
            // The glow waits a moment after the finger lifts, then fades.
            if (now - lastTouch > 400) {
              touchFade = Math.max(0, touchFade - dt / 300);
            }
          }

          if (!isNaN(px) && !isNaN(py) && px > -1000) {
            // The light is kept inside a small disc round the point, so it
            // lights the few lines that pass through it and no more.
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, py, GLOW, 0, Math.PI * 2);
            ctx.clip();

            // The same two paths, stroked again with the light: a thick
            // core, a band round it and a soft bloom, all in the same
            // curves as the lines themselves.
            ctx.lineWidth = 3;
            ctx.strokeStyle = lit(px, py, light);
            ctx.stroke(uprights);
            ctx.stroke(waves);
            ctx.lineWidth = 9;
            ctx.strokeStyle = lit(px, py, 0.68 * light);
            ctx.stroke(uprights);
            ctx.stroke(waves);
            ctx.lineWidth = 20;
            ctx.strokeStyle = lit(px, py, 0.32 * light);
            ctx.stroke(uprights);
            ctx.stroke(waves);

            ctx.restore();
          }

          window.requestAnimationFrame(draw);
        };

        // The plain lines of the field step aside: the canvas has them.
        field.classList.add("has-canvas");
        window.requestAnimationFrame(draw);
      }
    }
  }

  // ── Section headings: words rise out of a mask ──────────────
  if (!reduce) {
    Array.prototype.slice.call(document.querySelectorAll(".section-head h2, .chapter__title")).forEach(function (heading) {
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

  // ── Chapters: mark the one in view, which starts its title ───
  if (!reduce && "IntersectionObserver" in window) {
    var chapterObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        chapterObserver.unobserve(entry.target);
      });
    }, { threshold: 0.2 });

    Array.prototype.slice.call(document.querySelectorAll(".chapter"))
      .forEach(function (chapter) { chapterObserver.observe(chapter); });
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


/* Front door: mark the section in view and dismiss the scroll cue */
(function () {
  var cue = document.querySelector(".overture__cue");
  var overture = document.querySelector(".overture");
  if (cue) {
    var hideCue = function () {
      var y = window.pageYOffset || 0;
      cue.classList.toggle("is-hidden", y > 40);

      // The front door eases away as the first chapter arrives.
      if (overture) {
        var height = overture.offsetHeight || window.innerHeight;
        var p = height > 0 ? Math.min(1, Math.max(0, y / height)) : 0;
        overture.style.setProperty("--overture-out", p.toFixed(3));
      }
    };
    window.addEventListener("scroll", hideCue, { passive: true });
    window.addEventListener("resize", hideCue, { passive: true });
    hideCue();
  }

  var rail = document.querySelector(".journey__rail");
  if (!rail || !("IntersectionObserver" in window)) return;

  var links = {};
  Array.prototype.forEach.call(rail.querySelectorAll("a"), function (link) {
    links[(link.getAttribute("href") || "").slice(1)] = link;
  });

  var sections = Array.prototype.slice.call(document.querySelectorAll(".chapter, .cv"));
  if (!sections.length) return;

  var railObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      Array.prototype.forEach.call(rail.querySelectorAll("a"), function (link) {
        link.classList.toggle("is-active", link === links[entry.target.id]);
      });
    });
  }, { rootMargin: "-45% 0px -45% 0px" });

  sections.forEach(function (section) { railObserver.observe(section); });
})();
