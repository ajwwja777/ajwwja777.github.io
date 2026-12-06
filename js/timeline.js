(function () {
  var MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  function monthIndex(ym) {
    var parts = String(ym).split("-");
    return Number(parts[0]) * 12 + Number(parts[1]);
  }

  // Reverse chronological: `end` (latest/present) is 0% at top, `start` (earliest) is 100% at bottom
  function pctInRange(ym, earliest, latest) {
    var a = monthIndex(earliest);
    var b = monthIndex(latest);
    if (b <= a) return 0;
    return ((b - monthIndex(ym)) / (b - a)) * 100;
  }

  function monthLabel(ym) {
    var parts = String(ym).split("-");
    return MONTH_NAMES[Number(parts[1]) - 1] || "";
  }

  function setLayerHeight(root, hValue, bottomValue) {
    [".vtl-spine", ".vtl-years", ".vtl-months", ".vtl-list"].forEach(function (sel) {
      var el = root.querySelector(sel);
      if (!el) return;
      el.style.height = hValue;
      el.style.bottom = bottomValue;
    });
  }

  function layoutChronoTimeline(root) {
    var items = Array.prototype.slice.call(root.querySelectorAll(".vtl-item"));
    if (!items.length) return;

    var from = root.getAttribute("data-from") || "2023-07";
    var to = root.getAttribute("data-to") || "2026-12";
    var list = root.querySelector(".vtl-list");
    var years = Array.prototype.slice.call(root.querySelectorAll(".vtl-year"));

    // Reset before measuring natural CSS height
    root.style.minHeight = "";
    setLayerHeight(root, "", "");

    var cs = window.getComputedStyle(root);
    var padTop = parseFloat(cs.paddingTop) || 32;
    var padBottom = parseFloat(cs.paddingBottom) || 42;
    var padVertical = padTop + padBottom;
    var baseInnerH = list && list.clientHeight > 0
      ? list.clientHeight
      : Math.max(680, root.clientHeight - padVertical);

    function computePositions(innerH) {
      var plans = [];
      items.forEach(function (item) {
        var start = item.getAttribute("data-start");
        var end = item.getAttribute("data-end");
        // In reverse chronological order, `end` is closer to top (smaller %) and `start` is lower (larger %)
        var topPct = pctInRange(end, from, to);
        var bottomPct = pctInRange(start, from, to);
        var card = item.querySelector(".vtl-card");
        var cardH = card ? card.offsetHeight : 140;
        var midPct = (topPct + bottomPct) / 2;
        var desiredPx = (midPct / 100) * innerH;
        plans.push({
          item: item,
          side: item.classList.contains("vtl-left") ? "left" : "right",
          topPct: topPct,
          bottomPct: bottomPct,
          cardH: cardH,
          desiredPx: desiredPx
        });
      });

      plans.sort(function (a, b) {
        if (a.topPct !== b.topPct) return a.topPct - b.topPct;
        return a.bottomPct - b.bottomPct;
      });

      var margin = 20;
      var lastBottom = { left: -12, right: -12 };
      var maxBottom = innerH;

      plans.forEach(function (p) {
        var half = p.cardH / 2;
        var minTop = Math.max(half + 12, lastBottom[p.side] + margin + half);
        var centerPx = Math.max(p.desiredPx, minTop);
        lastBottom[p.side] = centerPx + half;
        if (centerPx + half + 16 > maxBottom) {
          maxBottom = centerPx + half + 16;
        }
        p.centerPx = centerPx;
      });

      return { plans: plans, requiredInnerH: Math.ceil(maxBottom) };
    }

    var firstPass = computePositions(baseInnerH);
    var finalInnerH = baseInnerH;
    if (firstPass.requiredInnerH > finalInnerH) {
      finalInnerH = firstPass.requiredInnerH;
      firstPass = computePositions(finalInnerH);
      if (firstPass.requiredInnerH > finalInnerH) {
        finalInnerH = firstPass.requiredInnerH;
        firstPass = computePositions(finalInnerH);
      }
    }

    // Lock explicit pixel height on layers so animating `root` height never squashes `%` children
    root.style.minHeight = Math.ceil(finalInnerH + padVertical) + "px";
    setLayerHeight(root, finalInnerH + "px", "auto");

    var yearPxs = [];
    years.forEach(function (el) {
      var pct = pctInRange(el.getAttribute("data-ym"), from, to);
      el.style.top = pct + "%";
      yearPxs.push((pct / 100) * finalInnerH);
    });

    // Assign non-overlapping lanes per side (top-to-bottom in reverse chronological order)
    var ranked = items.slice().sort(function (a, b) {
      var diff = monthIndex(b.getAttribute("data-end")) - monthIndex(a.getAttribute("data-end"));
      if (diff !== 0) return diff;
      return monthIndex(b.getAttribute("data-start")) - monthIndex(a.getAttribute("data-start"));
    });
    var laneStarts = { left: [], right: [] };
    ranked.forEach(function (item, i) {
      var side = item.classList.contains("vtl-left") ? "left" : "right";
      var sIdx = monthIndex(item.getAttribute("data-start"));
      var eIdx = monthIndex(item.getAttribute("data-end"));
      var lows = laneStarts[side];
      var lane = 0;
      // Moving top-to-bottom: a lane is still occupied if its previous item extends below `eIdx` (prevStart < eIdx)
      while (lane < lows.length && lows[lane] < eIdx) {
        lane++;
      }
      lows[lane] = sIdx;
      item.setAttribute("data-lane", String(lane));
      var span = item.querySelector(".vtl-span");
      if (span) span.style.zIndex = String(2 + i);
    });

    firstPass.plans.forEach(function (p) {
      var item = p.item;
      var span = item.querySelector(".vtl-span");
      var startNode = item.querySelector(".vtl-node-start");
      var endNode = item.querySelector(".vtl-node-end");
      var connector = item.querySelector(".vtl-connector");

      if (span) {
        span.style.top = p.topPct + "%";
        span.style.height = Math.max(p.bottomPct - p.topPct, 1.1) + "%";
      }
      // `endNode` sits at top of interval (`topPct`), `startNode` sits at bottom of interval (`bottomPct`)
      if (endNode) endNode.style.top = p.topPct + "%";
      if (startNode) startNode.style.top = p.bottomPct + "%";

      var cardTopPct = (p.centerPx / finalInnerH) * 100;
      item.style.setProperty("--card-top", cardTopPct + "%");
      if (connector) connector.style.top = cardTopPct + "%";
    });

    renderUniqueMonths(root, items, from, to, finalInnerH, yearPxs);
    sizeConnectors(items);
  }

  function renderUniqueMonths(root, items, from, to, innerH, yearPxs) {
    var layer = root.querySelector(".vtl-months");
    if (!layer) return;
    layer.innerHTML = "";
    var seen = {};
    var stamps = [];
    items.forEach(function (item) {
      ["data-start", "data-end"].forEach(function (attr) {
        var ym = item.getAttribute(attr);
        if (!ym || seen[ym]) return;
        seen[ym] = true;
        stamps.push(ym);
      });
    });
    // Sort descending by month so top-to-bottom `px` increases monotonically
    stamps.sort(function (a, b) {
      return monthIndex(b) - monthIndex(a);
    });

    var lastPx = -999;
    stamps.forEach(function (ym) {
      var pct = pctInRange(ym, from, to);
      var px = (pct / 100) * innerH;
      if (px - lastPx < 18) return;
      var nearYear = yearPxs.some(function (yPx) {
        return Math.abs(px - yPx) < 18;
      });
      if (nearYear) return;
      lastPx = px;

      var el = document.createElement("span");
      el.className = "vtl-month";
      el.textContent = monthLabel(ym);
      el.style.top = pct + "%";
      layer.appendChild(el);
    });
  }

  function sizeConnectors(items) {
    items.forEach(function (item) {
      var card = item.querySelector(".vtl-card");
      var connector = item.querySelector(".vtl-connector");
      var target = item.querySelector(".vtl-span") || item.querySelector(".vtl-node-start");
      if (!card || !connector || !target) return;
      var cr = card.getBoundingClientRect();
      var tr = target.getBoundingClientRect();
      var gap = item.classList.contains("vtl-left")
        ? (tr.left - cr.right)
        : (cr.left - tr.right);
      connector.style.width = Math.max(12, gap - 2) + "px";
    });
  }

  function layoutCompactTimeline(root) {
    root.style.minHeight = "";
    setLayerHeight(root, "", "");
    var items = Array.prototype.slice.call(root.querySelectorAll(".vtl-item"));
    items.forEach(function (item) {
      item.removeAttribute("data-lane");
      item.style.top = "";
      item.style.removeProperty("--card-top");
      var span = item.querySelector(".vtl-span");
      var startNode = item.querySelector(".vtl-node-start");
      var endNode = item.querySelector(".vtl-node-end");
      var connector = item.querySelector(".vtl-connector");
      var card = item.querySelector(".vtl-card");
      if (span) {
        span.style.top = "";
        span.style.height = "";
        span.style.zIndex = "";
      }
      if (startNode) startNode.style.top = "";
      if (endNode) endNode.style.top = "";
      if (connector) {
        connector.style.width = "";
        connector.style.top = "";
      }
      if (card) {
        var anchorY = card.offsetTop + Math.min(35, Math.round(card.offsetHeight / 2));
        item.style.setProperty("--compact-node-y", anchorY + "px");
      }
    });
  }

  function layoutAllTimelines() {
    var roots = document.querySelectorAll(".vtl[data-layout='chrono']");
    var isMobile = window.matchMedia("(max-width: 820px)").matches;
    roots.forEach(function (root) {
      if (isMobile || root.classList.contains("is-compact")) {
        layoutCompactTimeline(root);
        return;
      }
      layoutChronoTimeline(root);
    });
  }

  function initTimelineToggle() {
    var section = document.getElementById("experience");
    var toggleBtn = document.getElementById("experience-toggle-more");
    if (!section || !toggleBtn) return;
    var root = section.querySelector(".vtl[data-layout='chrono']");
    var headers = section.querySelector(".vtl-headers");
    if (!root) return;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var activeAnims = [];

    function cancelActive() {
      activeAnims.forEach(function (a) {
        try { a.cancel(); } catch (_) {}
      });
      activeAnims = [];
      root.style.overflow = "";
      root.classList.remove("is-animating");
    }

    toggleBtn.addEventListener("click", function () {
      cancelActive();

      var items = Array.prototype.slice.call(root.querySelectorAll(".vtl-item"));
      var cards = items.map(function (it) { return it.querySelector(".vtl-card"); });
      cards.forEach(function (c) {
        if (c && c.classList.contains("reveal") && !c.classList.contains("is-in")) {
          c.classList.add("is-in");
        }
      });

      var expanding = root.classList.contains("is-compact");
      var firstHeight = root.offsetHeight;
      var firstRects = cards.map(function (c) { return c.getBoundingClientRect(); });

      root.classList.add("is-animating");
      root.classList.toggle("is-compact", !expanding);
      if (headers) headers.classList.toggle("is-hidden", !expanding);
      toggleBtn.setAttribute("aria-expanded", expanding ? "true" : "false");
      toggleBtn.textContent = expanding ? "Collapse timeline" : "Expand full timeline";

      layoutAllTimelines();

      if (reduceMotion || !("animate" in root)) {
        root.classList.remove("is-animating");
        return;
      }

      // Measure final target positions BEFORE starting height animation on `root`
      var lastHeight = root.offsetHeight;
      var lastRects = cards.map(function (c) { return c.getBoundingClientRect(); });

      var easing = "cubic-bezier(0.22, 1, 0.36, 1)";
      var dur = 780;

      root.style.overflow = "visible";
      var hAnim = root.animate(
        [
          { height: firstHeight + "px", minHeight: "0px" },
          { height: lastHeight + "px", minHeight: "0px" }
        ],
        { duration: dur, easing: easing }
      );
      activeAnims.push(hAnim);

      cards.forEach(function (card, idx) {
        var f = firstRects[idx];
        var l = lastRects[idx];
        var item = items[idx];
        // When expanding into `.vtl-left`, `.vtl-card` is `right:`-anchored (`left: auto`),
        // so changing width from `l.width` to `f.width` grows leftward from `l.right`.
        var rightAnchored = expanding && item.classList.contains("vtl-left");
        var dx = rightAnchored ? (f.right - l.right) : (f.left - l.left);
        var dy = (f.top + f.height / 2) - (l.top + l.height / 2);

        var cAnim = card.animate(
          [
            {
              width: f.width.toFixed(1) + "px",
              translate: dx.toFixed(1) + "px " + dy.toFixed(1) + "px"
            },
            {
              width: l.width.toFixed(1) + "px",
              translate: "0px 0px"
            }
          ],
          {
            duration: dur,
            delay: idx * 40,
            easing: easing,
            fill: "both"
          }
        );
        cAnim.onfinish = function () {
          try { cAnim.cancel(); } catch (_) {}
        };
        activeAnims.push(cAnim);
      });

      var decors = Array.prototype.slice.call(
        root.querySelectorAll(".vtl-spine, .vtl-years, .vtl-months, .vtl-span, .vtl-node, .vtl-connector")
      );
      decors.forEach(function (el) {
        if (window.getComputedStyle(el).display === "none") return;
        var dAnim = el.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          {
            duration: 460,
            delay: expanding ? 240 : 120,
            easing: "ease-out",
            fill: "both"
          }
        );
        dAnim.onfinish = function () {
          try { dAnim.cancel(); } catch (_) {}
        };
        activeAnims.push(dAnim);
      });

      hAnim.onfinish = function () {
        root.style.overflow = "";
        root.classList.remove("is-animating");
        if (expanding) {
          sizeConnectors(items);
        }
      };
    });
  }

  var resizeTimer = null;
  function scheduleLayout() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layoutAllTimelines, 80);
  }

  document.addEventListener("DOMContentLoaded", function () {
    layoutAllTimelines();
    initTimelineToggle();
  });
  window.addEventListener("load", layoutAllTimelines);
  window.addEventListener("resize", scheduleLayout);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(layoutAllTimelines);
  }
})();
