// Scroll progress, scroll reveal, active section highlighting and page
// transitions. No dependencies.

(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  // ── Scroll ─────────────────────────────────────────────────
  // One handler for everything that follows the scroll. It reads the page
  // once and writes once, inside the next frame, so a fast scroll cannot
  // pile up work it has no time to finish.
  var topbar = document.querySelector(".topbar");
  var cue = document.querySelector(".overture__cue");
  var overture = document.querySelector(".overture");
  var toTop = null;
  var overtureHeight = 0;
  var queued = false;
  var lastProgress = "";
  var lastOut = "";

  var measure = function () {
    overtureHeight = overture ? overture.offsetHeight || window.innerHeight : 0;
  };

  var paint = function () {
    var y = window.scrollY || 0;
    var max = root.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    var next = p.toFixed(4);

    // Written only when it moves: a value set to what it already was
    // still makes the browser look at the styles of the page again.
    if (next !== lastProgress) {
      lastProgress = next;
      root.style.setProperty("--progress", next);
    }

    if (topbar) topbar.classList.toggle("is-scrolled", y > 6);
    document.body.classList.toggle("is-deep", y > 600);
    if (toTop) toTop.tabIndex = y > 600 ? 0 : -1;

    // The front door eases away as the first chapter arrives.
    if (cue) {
      cue.classList.toggle("is-hidden", y > 40);

      if (overture && overtureHeight > 0) {
        var q = Math.min(1, Math.max(0, y / overtureHeight)).toFixed(3);
        if (q !== lastOut) {
          lastOut = q;
          overture.style.setProperty("--overture-out", q);
        }
      }
    }
  };

  var onScroll = function () {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      queued = false;
      paint();
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    measure();
    onScroll();
  }, { passive: true });

  measure();
  paint();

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

  // ── The grid: a swell and a light under the pointer ─────────
  // The lines of the backdrop roll up and down like a slow swell at sea,
  // and the light under the pointer sits on the lines themselves. Both
  // are drawn on one canvas, as curves, so a cross line is one unbroken
  // ripple from the left edge to the right edge.
  //
  // The pointer position is kept in plain numbers here and never written
  // on the page. A value written on the page is a change to its styles,
  // and the browser then has to look at every element again, sixty times
  // a second. Drawing costs a frame; a style change costs the page.
  //
  // The glow also sets nothing for a window with reduced motion or a
  // touch screen: the plain grid is the whole picture there.
  if (!reduce) {
    var field = document.querySelector(".grid-field");
    var canvas = field ? document.createElement("canvas") : null;
    var ctx = canvas ? canvas.getContext("2d") : null;

    if (ctx) {
      canvas.className = "grid-canvas";
      canvas.setAttribute("aria-hidden", "true");
      // The plain lines of the field step aside: the canvas has them.
      field.classList.add("has-canvas");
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
      var uprights = null;  // the straight lines: traced once, never again

      var size = function () {
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth;
        h = window.innerHeight;
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

        uprights = new Path2D();
        for (var x = 0; x <= w; x += CELL) {
          uprights.moveTo(x + 0.5, 0);
          uprights.lineTo(x + 0.5, h);
        }
      };
      size();

      // Where the light is going, and where it is now: it follows the
      // pointer with a short ease, so it trails a moment behind it.
      var aimX = w / 2;
      var aimY = h / 2;
      var litX = -9999;
      var litY = -9999;
      var seen = false;

      if (window.matchMedia("(hover: hover)").matches) {
        window.addEventListener("pointermove", function (event) {
          if (event.pointerType === "touch") return;
          aimX = event.clientX;
          aimY = event.clientY;

          // First sighting: put the light at the pointer, so it is right
          // even in a window where frames are throttled.
          if (!seen) {
            seen = true;
            litX = aimX;
            litY = aimY;
          }
        }, { passive: true });
      }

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

      var draw = function (now) {
        if (canvas.width !== Math.round(window.innerWidth * ratio) ||
            canvas.height !== Math.round(window.innerHeight * ratio)) size();

        var t = now / 1000;
        var dt = lastFrame ? Math.min(now - lastFrame, 60) : 16;
        lastFrame = now;

        // The ease is measured in frames of 16.7ms, so the trail feels the
        // same on a slow screen as on a fast one.
        if (seen) {
          var k = 1 - Math.pow(0.86, dt / 16.7);
          litX += (aimX - litX) * k;
          litY += (aimY - litY) * k;
        }

        var px = touchFade > 0 ? touchX : litX;
        var py = touchFade > 0 ? touchY : litY;
        var light = touchFade > 0 ? touchFade : 1;

        if (touchFade > 0) {
          // The glow waits a moment after the finger lifts, then fades.
          if (now - lastTouch > 400) touchFade = Math.max(0, touchFade - dt / 300);
        }

        ctx.clearRect(0, 0, w, h);

        var waves = new Path2D();
        for (var y = -CELL; y <= h + CELL; y += CELL) {
          waves.moveTo(0, lift(0, y, t));
          for (var x = STEP; x <= w; x += STEP) waves.lineTo(x, lift(x, y, t));
        }

        ctx.lineWidth = 1;
        ctx.strokeStyle = upright;
        ctx.stroke(uprights);
        ctx.strokeStyle = cross;
        ctx.stroke(waves);

        if (px > -1000) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(px, py, GLOW, 0, Math.PI * 2);
          ctx.clip();

          // Only the part of the lines the light can reach is traced
          // again. The clip hides the rest, so tracing it would be work
          // with nothing to show, and the light is a small disc on a wide
          // screen.
          var litUprights = new Path2D();
          var first = Math.max(0, Math.floor((px - GLOW) / CELL) * CELL);
          var last = Math.min(w, px + GLOW);
          for (var ux = first; ux <= last; ux += CELL) {
            litUprights.moveTo(ux + 0.5, 0);
            litUprights.lineTo(ux + 0.5, h);
          }

          var litWaves = new Path2D();
          var from = Math.max(0, Math.floor((px - GLOW) / STEP) * STEP);
          var to = Math.min(w, px + GLOW);
          var top = py - GLOW - RISE - CELL;
          var bottom = py + GLOW + RISE + CELL;
          for (var ly = -CELL; ly <= h + CELL; ly += CELL) {
            if (ly < top || ly > bottom) continue;
            litWaves.moveTo(from, lift(from, ly, t));
            for (var lx = from + STEP; lx <= to; lx += STEP) {
              litWaves.lineTo(lx, lift(lx, ly, t));
            }
          }

          // One light, used as the colour of the strokes: bright at the
          // pointer and spent well before the edge of the disc, so a line
          // fades away and never ends at a cut. The three widths share it,
          // and their strength comes from the alpha, so only one gradient
          // is built for a frame.
          var b = LEVEL;
          var glow = ctx.createRadialGradient(px, py, 0, px, py, GLOW);
          glow.addColorStop(0, "rgba(252, 255, 255, " + b.toFixed(2) + ")");
          glow.addColorStop(0.3, "rgba(210, 253, 255, " + (b * 0.9).toFixed(2) + ")");
          glow.addColorStop(0.55, "rgba(164, 248, 255, " + (b * 0.52).toFixed(2) + ")");
          glow.addColorStop(0.75, "rgba(136, 244, 255, " + (b * 0.2).toFixed(2) + ")");
          glow.addColorStop(0.9, "rgba(124, 240, 255, " + (b * 0.05).toFixed(2) + ")");
          glow.addColorStop(1, "rgba(120, 238, 255, 0)");
          ctx.strokeStyle = glow;

          // A thick core, a band round it and a soft bloom, all in the
          // same curves as the lines themselves.
          ctx.globalAlpha = light;
          ctx.lineWidth = 3;
          ctx.stroke(litUprights);
          ctx.stroke(litWaves);
          ctx.globalAlpha = 0.68 * light;
          ctx.lineWidth = 9;
          ctx.stroke(litUprights);
          ctx.stroke(litWaves);
          ctx.globalAlpha = 0.32 * light;
          ctx.lineWidth = 20;
          ctx.stroke(litUprights);
          ctx.stroke(litWaves);
          ctx.globalAlpha = 1;

          ctx.restore();
        }

        window.requestAnimationFrame(draw);
      };

      // A new size means new lines: take the new width and height now, so
      // the first frame after a resize is not a stretched picture.
      window.addEventListener("resize", size, { passive: true });

      window.requestAnimationFrame(draw);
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
  toTop = document.createElement("button");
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


/* Jump rail: mark the section in view */
(function () {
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
