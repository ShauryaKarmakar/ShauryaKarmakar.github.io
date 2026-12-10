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

    // The street dives for nearly a second before it leaves, so it plays the
    // veil itself. It also tells the next page to fade up from the violet.
    //
    // The fade is handed to the browser as its own animation, not left to a
    // style change. The street keeps the main thread busy, and a style change
    // waits for the next redraw, so the fade used to start late. An animation
    // starts on the spot and runs beside the street, not after it.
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

    // The street draws its own scene and keeps the grid away.
    if (field && !document.body.classList.contains("street-page")) {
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
/* Street view: step down a street of six intersections.
   The street is held still, and the page scrolls one box per section, so a
   scroll moves the reader to the next crossing and nothing is drawn while
   the page stands still. A click still turns the street and opens a section.
   The buildings are 3D, but the signs are flat boxes placed by depth, so
   they stay crisp and always take a click. */
(function () {
  var street = document.querySelector(".street");
  if (!street) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The street runs on phones as well. Only a reduced-motion setting stops it.
  var still = reduce;
  var stops = Array.prototype.slice.call(street.querySelectorAll(".stop"));
  var signs = Array.prototype.slice.call(street.querySelectorAll(".street__signs .sign"));
  var dashes = street.querySelector(".street__dashes");
  var world = street.querySelector(".street__world");
  var sky = street.querySelector(".street__sky");
  if (!stops.length || !signs.length) return;

  var SPACING = 1100;            // distance between intersections
  var PASSING_Z = 1400;          // where a stop passes the reader and is recycled
  var AHEAD = 2;                 // crossings between the reader and the stop in view
  var PERSPECTIVE = 1600;        // matches the CSS perspective
  var HORIZON = 0.46;            // matches perspective-origin
  var SIDE = 150;                // sideways offset of a sign

  // How far down the street the reader stands. The page scroll sets it, so
  // the street moves forward as the page moves and stands still when it does.
  var travel = 0;
  var entering = false;
  var enterSide = 0;     // +1 when the sign stands on the left, -1 on the right
  var enterT = 0;        // 0 at the click, 1 at the end of the dive

  // Last values written, so a frame only touches the DOM when something
  // actually changed. This keeps the animation cheap.
  var lastZ = [];
  var lastSign = [];
  var lastBoost = [];
  var lastHide = [];
  var lastStopOpacity = [];
  var lastDash = -1;

  // The top bar can take two lines on a phone, so the title starts
  // below its real height, not a guessed one.
  var topbar = document.querySelector(".topbar");
  var setTop = function () {
    if (topbar) street.style.setProperty("--street-top", topbar.offsetHeight + "px");
  };
  setTop();

  // The bar changes height when it shrinks on the first scroll and when a
  // phone turns. What runs on that change is set per mode: here it only
  // writes a number, so the title offset stays right with no motion added.
  var onBarChange = setTop;
  if ("ResizeObserver" in window && topbar) {
    // The height comes from the bar's padding, which a content box does not
    // report, so the whole box is watched.
    new ResizeObserver(function () { onBarChange(); }).observe(topbar, { box: "border-box" });
  }
  window.addEventListener("resize", function () { onBarChange(); }, { passive: true });

  // A sign's text is drawn once into its own bitmap, at the size it has
  // when it is closest. Growing the box then only scales that picture, so
  // the browser never draws the text again while the sign travels. That is
  // what removed the last step from the growth.
  var wrapText = function (ctx, text, width) {
    var words = text.split(" ");
    var lines = [];
    var line = "";
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (line && ctx.measureText(test).width > width) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  // Every picture on a card is filled once, at the size the card was laid
  // out at. Twice the device pixels means the card is only ever drawn
  // smaller than the picture.
  var fillCanvas = function (canvas, width, height, dpr) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = "alphabetic";
    return ctx;
  };

  // A faint colour loses its edge on a very small line, so the label is
  // drawn at full strength.
  var solid = function (colour) {
    return colour.replace(/^rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)$/, "rgb($1,$2,$3)");
  };

  // Draws one line of the card: the number, the name, or the label.
  var drawText = function (ctx, el, left, top, width, full) {
    var text = el.textContent.trim();
    if (!text) return;
    var cs = window.getComputedStyle(el);
    if (cs.textTransform === "uppercase") text = text.toUpperCase();
    var size = parseFloat(cs.fontSize);
    var lh = parseFloat(cs.lineHeight);
    if (!lh || lh < size) lh = size * 1.2;

    ctx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    try {
      ctx.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
    } catch (err) { /* older browsers have no letter spacing */ }
    ctx.fillStyle = full ? solid(cs.color) : cs.color;

    var lines = wrapText(ctx, text, width);
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], left, top + (lh - size) / 2 + size * 0.8 + i * lh);
    }
  };

  var paintSign = function (sign) {
    var num = sign.querySelector(".stop__num");
    var name = sign.querySelector(".stop__name");
    var enter = sign.querySelector(".stop__enter");
    if (!num || !name) return;

    // The sign is already scaled to its place in the street, so the box it
    // shows on screen is not the size it was laid out at. The bitmap is
    // drawn at the laid-out size, and the ratio below puts the text back
    // on the card at that size.
    var box = sign.getBoundingClientRect();
    var width = sign.offsetWidth;
    var height = sign.offsetHeight;
    if (box.width < 2 || box.height < 2 || !width || !height) return;
    var k = box.width / width;

    var canvas = sign.querySelector(".sign__bitmap");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "sign__bitmap";
      canvas.setAttribute("aria-hidden", "true");
      sign.insertBefore(canvas, sign.firstChild);
    }

    var dpr = Math.min(3, (window.devicePixelRatio || 1) * 2);
    var ctx = fillCanvas(canvas, width, height, dpr);

    var drawOnCard = function (el) {
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!el.textContent.trim() || r.width < 1) return;
      drawText(ctx, el, (r.left - box.left) / k, (r.top - box.top) / k,
        r.width / k + 0.5, false);

      // The text stays in the page for a screen reader and for the layout,
      // but it is not painted any more: the picture above is what shows.
      el.style.opacity = "0";
    };
    drawOnCard(num);
    drawOnCard(name);

    // The "Enter ↗" label is the smallest line on the card, so it gets its
    // own picture. The script can then hold that picture at a readable size
    // while the sign is far away, and it draws no text to do it.
    var label = sign.querySelector(".sign__label");
    var er = enter ? enter.getBoundingClientRect() : null;
    if (enter && er && er.width >= 1) {
      if (!label) {
        label = document.createElement("canvas");
        label.className = "sign__label";
        label.setAttribute("aria-hidden", "true");
        sign.appendChild(label);
      }
      var lw = Math.ceil(er.width / k) + 4;
      var lh = Math.ceil(er.height / k) + 4;
      label.style.display = "";
      label.style.left = Math.round((er.left - box.left) / k) - 2 + "px";
      label.style.top = Math.round((er.top - box.top) / k) - 2 + "px";
      var lctx = fillCanvas(label, lw, lh, dpr);
      drawText(lctx, enter, 2, 2, lw - 4, true);
      enter.style.opacity = "0";
      sign.__labelSize = parseFloat(window.getComputedStyle(enter).fontSize) || 10;
    } else if (label) {
      label.style.display = "none";
      sign.__labelSize = 0;
    }
    sign.__label = label || null;

    // Remembered, so a resize only draws a card that really changed size.
    sign.__paint = width + "x" + height + "x" + (window.devicePixelRatio || 1);
  };

  var place = function () {
    // The reader stands at a whole number of crossings, and the scroll sets
    // which one. A stop at the reader has a step of zero, and every step
    // further on is one crossing down the street.
    var step = travel / SPACING;
    var midX = window.innerWidth / 2;
    var horizon = window.innerHeight * HORIZON;

    // On a narrow screen the sign must stay inside the viewport, so its
    // sideways step is smaller.
    var sideSpan = window.innerWidth <= 720
      ? Math.min(SIDE, Math.round(window.innerWidth * 0.16))
      : SIDE;

    for (var i = 0; i < stops.length; i++) {
      // The step wraps, so the street runs on for ever: a crossing that the
      // reader has passed comes back far ahead of them.
      var rel = ((i - step + AHEAD) % stops.length + stops.length) % stops.length;
      var z = PASSING_Z - rel * SPACING;
      var zr = Math.round(z / 2) * 2;          // 2 px steps are invisible

      if (zr !== lastZ[i]) {
        stops[i].style.setProperty("--z", zr);
        lastZ[i] = zr;
      }

      // A stop that has faded out is not painted at all.
      var hide = z < -5150;
      if (hide !== lastHide[i]) {
        stops[i].style.visibility = hide ? "hidden" : "visible";
        lastHide[i] = hide;
      }

      // A block fades in only at the very far end, so the street ahead
      // is not blank. It never fades at the near end: it stays whole until
      // it has passed the reader, then it recycles out of sight.
      var visible = 1;
      if (z < -4700) visible = Math.max(0, 1 - (-z - 4700) / 500);

      var oStop = visible.toFixed(2);
      if (oStop !== lastStopOpacity[i]) {
        stops[i].style.opacity = oStop;
        lastStopOpacity[i] = oStop;
      }

      // A sign starts to show a long way down the street, so the reader
      // can see what comes next. It is faint when far, whole when near,
      // and it fades out as it passes.
      var signVisible = 0;
      if (z > -3600) signVisible = Math.min(1, (z + 3600) / 1900);
      if (z > -300) signVisible = Math.min(signVisible, Math.max(0, (-100 - z) / 200));

      // A sign at zero opacity is not moved at all. It used to be moved each
      // frame with the rest, and every write of a new scale made the browser
      // draw its text again. That was the stutter: five silent boxes were
      // being redrawn beside the one the reader can see.
      if (signVisible <= 0) {
        if (lastSign[i] !== "off") {
          signs[i].style.opacity = "0";
          signs[i].style.pointerEvents = "none";
          signs[i].classList.remove("is-live");
          lastSign[i] = "off";
        }
        continue;
      }

      var scale = PERSPECTIVE / (PERSPECTIVE - z);
      var side = (i % 2 === 0) ? -sideSpan : sideSpan;

      // The growth moves in steps of 0.001, which is less than half a pixel
      // of the box. Steps of 2% were easy to see as a jump, and the three
      // decimals below hold the value there.
      var snapped = Math.round(scale * 1000) / 1000;

      // The sign stands on the road at its own intersection, so its base
      // follows the road surface and it grows upward as it comes closer.
      var x = Math.round((midX + side * scale) * 2) / 2;
      var y = Math.round((horizon + 170 * scale) * 2) / 2;
      var s = snapped.toFixed(3);
      var o = signVisible.toFixed(2);
      var key = x + ":" + y + ":" + s + ":" + o;

      if (key !== lastSign[i]) {
        var sign = signs[i];
        sign.style.transform = "translate3d(" + x + "px," + y + "px,0) translate(-50%, -100%) scale(" + s + ")";
        // The nearer sign is always the one on top, so a sign far down the
        // street can never paint over the box in front of it.
        sign.style.zIndex = String(Math.round(snapped * 1000));
        sign.style.opacity = o;
        if (lastSign[i] === "off") {
          sign.style.pointerEvents = "auto";
          sign.classList.add("is-live");
        }
        lastSign[i] = key;
      }

      // A far sign draws its "Enter" label very small. The label picture
      // grows (up to 1.7×) while the sign is far away, so the words stay
      // readable, and it returns to its own size as the sign arrives. This
      // is a picture, so no text is drawn again.
      var label = signs[i].__label;
      if (label && signs[i].__labelSize) {
        // The label picture grows from its left edge, so the words stay
        // where they are and only get bigger.
        var boost = Math.min(1.7, Math.max(1, 8 / (signs[i].__labelSize * scale)));
        boost = Math.max(1, Math.round(boost * 50) / 50);
        if (boost !== lastBoost[i]) {
          label.style.transform = boost === 1 ? "" : "scale(" + boost.toFixed(2) + ")";
          lastBoost[i] = boost;
        }
      }
    }

    var dash = Math.round(((travel % 172) + 172) % 172);
    if (dashes && dash !== lastDash) {
      dashes.style.setProperty("--dash-y", -dash + "px");
      lastDash = dash;
    }
  };

  if (still) {
    // No travel and no 3D: the six sections are listed instead.
    street.classList.add("is-still");
    document.body.classList.add("street-still");
    var hint = street.querySelector(".street__hint");
    if (hint) {
      hint.textContent = reduce
        ? "Reduced motion is on, so the street stays still. Pick a section from the list."
        : "Six sections, one sign each. Pick one from the list.";
    }
  } else {
    // Draw each sign's text once, then again when the fonts arrive. The
    // real font can make the top bar taller, so the street is placed again
    // at that moment and its boxes are measured again with it.
    signs.forEach(paintSign);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        signs.forEach(paintSign);
        walk();
      });
    }

    // The page scrolls one box per section. A box sets how far down the
    // street the reader stands, so the street moves forward with the page
    // and stops when the page stops. No frame loop runs: the street is
    // placed once per scroll, and never between scrolls.
    //
    // The first box does not start at the very top of the page: the top bar
    // is above it, and on a phone that bar changes height. So the box is
    // measured on every scroll, not once at load, and the steps cannot
    // drift out of line when the bar moves.
    var boxEl = document.querySelector(".street__step");
    var boxNow = function () {
      if (!boxEl) return 0;
      var r = boxEl.getBoundingClientRect();
      var h = r.height || window.innerHeight || 1;
      // The box top is measured against the screen, so how far the reader
      // has walked is simply its distance above the top of the screen.
      return -r.top / h;
    };

    var walked = -1;
    var walk = function () {
      var box = boxNow();
      travel = box * SPACING;
      street.classList.toggle("is-walking", box > 0.15);
      walked = Math.round(box * 1000) / 1000;
      place();
    };

    window.addEventListener("scroll", function () {
      // A thousandth of a box is under a pixel of street, so a scroll that
      // only jitters is ignored and no work is done.
      if (Math.round(boxNow() * 1000) / 1000 === walked) return;
      walk();
    }, { passive: true });

    walk();

    // The top bar is tall on the first view and shrinks on the first scroll,
    // and a taller font can grow it again. Either change moves the boxes, so
    // the bar itself is watched: the street is placed again the moment its
    // height changes, even when the page is not scrolling.
    onBarChange = function () {
      setTop();
      walk();
    };

    // A new window width, a turned phone or a zoom change lays the cards out
    // at a new size. Every picture is then drawn again, or the text is left
    // at the old size and no longer fits its card. The redraw waits for the
    // layout to settle, so a drag of the window edge does not redraw on every
    // step. A card whose size did not change is left as it is.
    var repaintTimer = 0;
    var repaint = function () {
      for (var i = 0; i < signs.length; i++) {
        var size = signs[i].offsetWidth + "x" + signs[i].offsetHeight + "x" +
          (window.devicePixelRatio || 1);
        if (signs[i].__paint !== size) paintSign(signs[i]);
      }
      walk();
    };

    window.addEventListener("resize", function () {
      onBarChange();
      window.clearTimeout(repaintTimer);
      repaintTimer = window.setTimeout(repaint, 140);
    });

    // Coming back with the Back button: the turn must be undone, or the
    // street stays swung to one side with the signs hidden.
    window.addEventListener("pageshow", function (event) {
      if (!event.persisted) return;
      entering = false;
      enterT = 0;
      street.classList.remove("is-entering", "is-enter-left", "is-enter-right");
      street.style.perspectiveOrigin = "";
      if (sky) sky.style.transform = "";
      walk();
    });
  }

  // Click: turn to the side the sign stands on, dive down that alley,
  // then open the section page.
  signs.forEach(function (sign, index) {
    sign.addEventListener("click", function (event) {
      var href = sign.getAttribute("href");
      if (!href) return;
      event.preventDefault();

      if (still || entering) {
        window.location.href = href;
        return;
      }

      entering = true;
      enterSide = index % 2 === 0 ? 1 : -1;
      enterT = 0;
      street.classList.add("is-entering");
      street.classList.add(enterSide === 1 ? "is-enter-left" : "is-enter-right");

      // The turn: the eye moves to the side of the sign, so the whole
      // street swings the other way and the flat sky slides with it. It
      // runs once, on the click, and it is the only frame loop on the page.
      var turned = 0;
      var turn = function (now) {
        if (!turned) turned = now;
        enterT = Math.min(1, (now - turned) / 900);
        var e = 1 - Math.pow(1 - enterT, 3);
        street.style.perspectiveOrigin =
          (50 - enterSide * 17 * e).toFixed(2) + "% 46%";
        if (sky) sky.style.transform =
          "translate3d(" + (enterSide * 70 * e).toFixed(1) + "px, 0, 0)";
        if (enterT < 1) window.requestAnimationFrame(turn);
      };
      window.requestAnimationFrame(turn);

      // The dive is under way before the veil covers it, so the change of
      // page reads as one move: the street goes dark violet, and the next
      // page comes up from that same violet.
      // The page opens only once the veil is fully up. If the dive keeps the
      // main thread busy, the fade runs late, and a fixed timer would then
      // swap the street for an uncovered page. The veil reports when it has
      // finished, and the page waits for that.
      var left = false;
      var leave = function () {
        if (left) return;
        left = true;
        window.location.href = href;
      };

      if (!window.siteVeil) {
        window.setTimeout(leave, 990);
        return;
      }

      window.setTimeout(function () {
        var fade = window.siteVeil();
        if (fade && fade.finished) {
          fade.finished.then(function () { window.setTimeout(leave, 60); });
        } else {
          window.setTimeout(leave, 360);   // browsers without the animation
        }
      }, 380);

      // A backstop: the reader is never left sitting on the street.
      window.setTimeout(leave, 1600);
    });
  });
})();
