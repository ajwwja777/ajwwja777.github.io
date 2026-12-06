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

  function layoutAllTimelines() {
    var roots = document.querySelectorAll(".vtl[data-layout='chrono']");
    var isMobile = window.matchMedia("(max-width: 820px)").matches;
    roots.forEach(function (root) {
      var items = root.querySelectorAll(".vtl-item");
      if (isMobile) {
        root.style.minHeight = "";
        items.forEach(function (item) {
          item.removeAttribute("data-lane");
          item.style.top = "";
          item.style.removeProperty("--card-top");
          var connector = item.querySelector(".vtl-connector");
          if (connector) {
            connector.style.width = "";
            connector.style.top = "";
          }
        });
        return;
      }
      layoutChronoTimeline(root);
    });
  }

  var resizeTimer = null;
  function scheduleLayout() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layoutAllTimelines, 80);
  }

  document.addEventListener("DOMContentLoaded", layoutAllTimelines);
  window.addEventListener("load", layoutAllTimelines);
  window.addEventListener("resize", scheduleLayout);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(layoutAllTimelines);
  }
})();
