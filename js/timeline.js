(function () {
  var MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  function monthIndex(ym) {
    var parts = String(ym).split("-");
    return Number(parts[0]) * 12 + Number(parts[1]);
  }

  function pctInRange(ym, start, end) {
    var a = monthIndex(start);
    var b = monthIndex(end);
    if (b <= a) return 0;
    return ((monthIndex(ym) - a) / (b - a)) * 100;
  }

  function monthLabel(ym) {
    var parts = String(ym).split("-");
    return MONTH_NAMES[Number(parts[1]) - 1] || "";
  }

  function getInnerHeight(root) {
    var cs = window.getComputedStyle(root);
    var pt = parseFloat(cs.paddingTop) || 0;
    var pb = parseFloat(cs.paddingBottom) || 0;
    return Math.max(400, root.clientHeight - pt - pb);
  }

  function layoutChronoTimeline(root) {
    var items = Array.prototype.slice.call(root.querySelectorAll(".vtl-item"));
    if (!items.length) return;

    var from = root.getAttribute("data-from") || "2023-07";
    var to = root.getAttribute("data-to") || "2027-01";
    var list = root.querySelector(".vtl-list");
    var years = Array.prototype.slice.call(root.querySelectorAll(".vtl-year"));

    // Reset minHeight to base value before measuring
    root.style.minHeight = "";
    var cs = window.getComputedStyle(root);
    var padTop = parseFloat(cs.paddingTop) || 32;
    var padBottom = parseFloat(cs.paddingBottom) || 42;

    var listH = list ? list.clientHeight : 0;
    var padVertical = list ? Math.max(0, root.clientHeight - listH) : (padTop + padBottom);
    var baseInnerH = listH > 0 ? listH : Math.max(600, root.clientHeight - padTop - padBottom);

    function computePositions(innerH) {
      var plans = [];
      items.forEach(function (item) {
        var start = item.getAttribute("data-start");
        var end = item.getAttribute("data-end");
        var startPct = pctInRange(start, from, to);
        var endPct = pctInRange(end, from, to);
        var card = item.querySelector(".vtl-card");
        var cardH = card ? card.offsetHeight : 140;
        var midPct = (startPct + endPct) / 2;
        var desiredPx = (midPct / 100) * innerH;
        plans.push({
          item: item,
          side: item.classList.contains("vtl-left") ? "left" : "right",
          startPct: startPct,
          endPct: endPct,
          cardH: cardH,
          desiredPx: desiredPx
        });
      });

      plans.sort(function (a, b) {
        return a.startPct - b.startPct;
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
      root.style.minHeight = (firstPass.requiredInnerH + padVertical) + "px";
      finalInnerH = (list && list.clientHeight > 0) ? list.clientHeight : firstPass.requiredInnerH;
      firstPass = computePositions(finalInnerH);
      // One more check in case expanded height shifted desiredPx downward
      if (firstPass.requiredInnerH > finalInnerH) {
        root.style.minHeight = (firstPass.requiredInnerH + padVertical) + "px";
        finalInnerH = (list && list.clientHeight > 0) ? list.clientHeight : firstPass.requiredInnerH;
        firstPass = computePositions(finalInnerH);
      }
    }

    var actualInnerH = finalInnerH;

    // Position year badges
    var yearPxs = [];
    years.forEach(function (el) {
      var pct = pctInRange(el.getAttribute("data-ym"), from, to);
      el.style.top = pct + "%";
      yearPxs.push((pct / 100) * actualInnerH);
    });

    // Assign non-overlapping lanes per side and z-order spans chronologically
    var ranked = items.slice().sort(function (a, b) {
      return monthIndex(a.getAttribute("data-start")) - monthIndex(b.getAttribute("data-start"));
    });
    var laneEnds = { left: [], right: [] };
    ranked.forEach(function (item, i) {
      var side = item.classList.contains("vtl-left") ? "left" : "right";
      var sIdx = monthIndex(item.getAttribute("data-start"));
      var eIdx = monthIndex(item.getAttribute("data-end"));
      var ends = laneEnds[side];
      var lane = 0;
      while (lane < ends.length && ends[lane] > sIdx) {
        lane++;
      }
      ends[lane] = eIdx;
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
        span.style.top = p.startPct + "%";
        span.style.height = Math.max(p.endPct - p.startPct, 1.1) + "%";
      }
      if (startNode) startNode.style.top = p.startPct + "%";
      if (endNode) endNode.style.top = p.endPct + "%";

      var cardTopPct = (p.centerPx / actualInnerH) * 100;
      item.style.setProperty("--card-top", cardTopPct + "%");
      if (connector) connector.style.top = cardTopPct + "%";
    });

    renderUniqueMonths(root, items, from, to, actualInnerH, yearPxs);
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
    stamps.sort(function (a, b) {
      return monthIndex(a) - monthIndex(b);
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

    toggleBtn.addEventListener("click", function () {
      activeAnims.forEach(function (a) {
        try { a.cancel(); } catch (_) {}
      });
      activeAnims = [];

      var cards = Array.prototype.slice.call(root.querySelectorAll(".vtl-card"));
      cards.forEach(function (c) {
        if (c.classList.contains("reveal") && !c.classList.contains("is-in")) {
          c.classList.add("is-in");
        }
      });

      var expanding = root.classList.contains("is-compact");
      var firstHeight = root.offsetHeight;
      var prevBtnTop = toggleBtn.getBoundingClientRect().top;
      var firstRects = cards.map(function (c) { return c.getBoundingClientRect(); });

      root.classList.add("is-animating");
      root.classList.toggle("is-compact", !expanding);
      if (headers) headers.classList.toggle("is-hidden", !expanding);
      toggleBtn.setAttribute("aria-expanded", expanding ? "true" : "false");
      toggleBtn.textContent = expanding ? "Collapse timeline" : "Expand full timeline";

      layoutAllTimelines();

      if (reduceMotion || !("animate" in root)) {
        if (!expanding && toggleBtn.getBoundingClientRect().top < 80) {
          var jumpY = Math.max(0, window.scrollY + toggleBtn.getBoundingClientRect().top - prevBtnTop);
          window.scrollTo({ top: jumpY, behavior: "instant" });
        }
        root.classList.remove("is-animating");
        return;
      }

      var lastHeight = root.offsetHeight;
      var hAnim = root.animate(
        [
          { height: firstHeight + "px", minHeight: "0px" },
          { height: lastHeight + "px", minHeight: "0px" }
        ],
        { duration: 540, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      activeAnims.push(hAnim);

      cards.forEach(function (card, idx) {
        var f = firstRects[idx];
        var l = card.getBoundingClientRect();
        var dx = (f.left + f.width / 2) - (l.left + l.width / 2);
        var dy = (f.top + f.height / 2) - (l.top + l.height / 2);
        var cAnim = card.animate(
          [
            { translate: dx.toFixed(1) + "px " + dy.toFixed(1) + "px", opacity: 0.9 },
            { translate: "0px 0px", opacity: 1 }
          ],
          {
            duration: 520,
            delay: idx * 30,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "both"
          }
        );
        cAnim.onfinish = function () {
          try { cAnim.cancel(); } catch (_) {}
        };
        activeAnims.push(cAnim);
      });

      var decors = Array.prototype.slice.call(
        root.querySelectorAll(".vtl-years, .vtl-months, .vtl-span, .vtl-node, .vtl-connector")
      );
      decors.forEach(function (el) {
        if (window.getComputedStyle(el).display === "none") return;
        var dAnim = el.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          {
            duration: 340,
            delay: expanding ? 140 : 40,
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
        root.classList.remove("is-animating");
        if (expanding) {
          sizeConnectors(Array.prototype.slice.call(root.querySelectorAll(".vtl-item")));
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
