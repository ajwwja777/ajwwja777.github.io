(function () {
  "use strict";

  var doc = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function syncTopnavHeight() {
    var topnav = $(".topnav");
    if (!topnav) return 46;
    var h = Math.floor(topnav.getBoundingClientRect().height);
    if (h > 0) {
      doc.style.setProperty("--topnav-h", h + "px");
    }
    return h || 46;
  }

  function initStickyAndNav() {
    var topnavH = syncTopnavHeight();
    var topnav = $(".topnav");
    if (topnav && "ResizeObserver" in window) {
      new ResizeObserver(function () {
        topnavH = syncTopnavHeight();
        updateStickyState();
      }).observe(topnav);
    }

    var sectionBars = $$(".page-section > .section-bar");
    var navLinks = $$(".topnav-links a[href^='#']");
    var sections = $$(".page-section[id]");
    var heroHeading = $(".page-heading");
    var topnavBrand = $(".topnav-brand");
    var lockedNavId = null;
    var lockTimer = null;

    function updateStickyState() {
      topnavH = syncTopnavHeight();
      if (topnav) {
        var scrolled = heroHeading
          ? heroHeading.getBoundingClientRect().bottom <= topnavH + 4
          : window.scrollY > 60;
        topnav.classList.toggle("is-scrolled", scrolled);
      }

      sectionBars.forEach(function (bar) {
        var sec = bar.parentElement;
        if (!sec) return;
        var br = bar.getBoundingClientRect();
        var sr = sec.getBoundingClientRect();
        var stuck = br.top <= topnavH + 1 && sr.top <= topnavH + 1 && sr.bottom > topnavH + bar.offsetHeight + 4;
        bar.classList.toggle("is-stuck", stuck);
      });

      if (sections.length && navLinks.length) {
        if (lockedNavId) {
          navLinks.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + lockedNavId);
          });
          return;
        }
        var current = sections[0];
        var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
        if (atBottom) {
          current = sections[sections.length - 1];
        } else {
          var threshold = topnavH + 85;
          sections.forEach(function (sec) {
            if (sec.getBoundingClientRect().top <= threshold) {
              current = sec;
            }
          });
        }
        navLinks.forEach(function (a) {
          a.classList.toggle("is-active", !!current && a.getAttribute("href") === "#" + current.id);
        });
      }
    }

    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        updateStickyState();
      });
    }, { passive: true });
    window.addEventListener("resize", updateStickyState, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        topnavH = syncTopnavHeight();
        updateStickyState();
      });
    }
    updateStickyState();

    if (topnavBrand) {
      topnavBrand.addEventListener("click", function (ev) {
        ev.preventDefault();
        window.scrollTo({
          top: 0,
          behavior: reduceMotion ? "auto" : "smooth"
        });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#bio");
        }
      });
    }

    // Clicking any section anchor or topnav link scrolls smoothly to section top
    $$(".section-anchor[href^='#'], .topnav-links a[href^='#']").forEach(function (anchor) {
      anchor.addEventListener("click", function (ev) {
        var id = anchor.getAttribute("href").slice(1);
        var target = document.getElementById(id);
        if (!target) return;
        ev.preventDefault();
        lockedNavId = id;
        window.clearTimeout(lockTimer);
        lockTimer = window.setTimeout(function () {
          lockedNavId = null;
        }, 750);
        var h = syncTopnavHeight();
        var y = (id === "bio" && anchor.closest(".topnav-links"))
          ? 0
          : target.getBoundingClientRect().top + window.scrollY - (h - 1);
        window.scrollTo({
          top: Math.max(0, y),
          behavior: reduceMotion ? "auto" : "smooth"
        });
        navLinks.forEach(function (a) {
          a.classList.toggle("is-active", a.getAttribute("href") === "#" + id);
        });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#" + id);
        }
      });
    });
  }

  function initProjectsFilter() {
    var section = document.getElementById("projects");
    if (!section) return;
    var items = $$(".entry-list .entry-row", section);
    if (!items.length) return;

    var segButtons = $$(".proj-controls .seg button[data-mode]", section);
    var thumb = $(".proj-controls .seg-thumb", section);
    var searchInput = document.getElementById("project-search");
    var clearBtn = document.getElementById("project-search-clear");
    var statusEl = document.getElementById("project-status");
    var toggleBtn = document.getElementById("project-toggle-more");

    var totalCount = items.length;
    var selectedCount = items.filter(function (el) { return el.hasAttribute("data-selected"); }).length;
    var hiddenCount = Math.max(0, totalCount - selectedCount);

    var selCountEl = $(".seg button[data-mode='selected'] .count", section);
    var allCountEl = $(".seg button[data-mode='all'] .count", section);
    if (selCountEl) selCountEl.textContent = String(selectedCount);
    if (allCountEl) allCountEl.textContent = String(totalCount);

    var state = { mode: "selected", query: "" };

    function ensureRevealed(el) {
      if (el.classList.contains("reveal") && !el.classList.contains("is-in")) {
        el.classList.add("is-in");
      }
    }

    function moveThumb() {
      if (!thumb) return;
      var active = segButtons.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
      if (!active) return;
      thumb.style.width = active.offsetWidth + "px";
      thumb.style.transform = "translateX(" + Math.max(0, active.offsetLeft - 3) + "px)";
    }

    function scrollToProjectsTopIfBelow() {
      var h = syncTopnavHeight();
      var top = section.getBoundingClientRect().top + window.scrollY - (h - 1);
      if (window.scrollY > top + 20) {
        window.scrollTo({
          top: Math.max(0, top),
          behavior: reduceMotion ? "auto" : "smooth"
        });
      }
    }

    function applyFilter(options) {
      var fromUser = options && options.fromUser;
      var rawQuery = state.query.trim();
      var terms = rawQuery ? rawQuery.toLowerCase().split(/\s+/).filter(Boolean) : [];
      var searching = terms.length > 0;
      var matchCount = 0;

      items.forEach(function (el) {
        var text = (el.textContent || "").toLowerCase();
        var visible;
        if (searching) {
          visible = terms.every(function (term) { return text.indexOf(term) !== -1; });
        } else if (state.mode === "selected") {
          visible = el.hasAttribute("data-selected");
        } else {
          visible = true;
        }
        el.classList.toggle("is-filtered", !visible);
        if (visible) {
          matchCount++;
          if (fromUser || searching) {
            ensureRevealed(el);
          }
        }
      });

      var uiMode = searching ? "all" : state.mode;
      segButtons.forEach(function (btn) {
        var pressed = btn.getAttribute("data-mode") === uiMode;
        btn.setAttribute("aria-pressed", pressed ? "true" : "false");
      });
      moveThumb();

      if (clearBtn) {
        clearBtn.hidden = !state.query.length;
      }

      if (statusEl) {
        if (searching) {
          statusEl.hidden = false;
          statusEl.textContent = matchCount
            ? matchCount + (matchCount === 1 ? " project matches " : " projects match ") + "“" + rawQuery + "”"
            : "No projects match “" + rawQuery + "”";
        } else {
          statusEl.hidden = true;
          statusEl.textContent = "";
        }
      }

      if (toggleBtn) {
        if (searching || hiddenCount === 0) {
          toggleBtn.hidden = true;
        } else {
          toggleBtn.hidden = false;
          var expanded = state.mode === "all";
          toggleBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
          toggleBtn.textContent = expanded
            ? "Collapse to " + selectedCount + " selected projects"
            : "Show all " + totalCount + " projects (+" + hiddenCount + " more)";
        }
      }

      doc.classList.add("projects-ready");
    }

    segButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextMode = btn.getAttribute("data-mode");
        if (searchInput && searchInput.value) {
          searchInput.value = "";
          state.query = "";
        }
        var changed = nextMode !== state.mode;
        state.mode = nextMode;
        applyFilter({ fromUser: true });
        if (changed) {
          scrollToProjectsTopIfBelow();
        }
      });
    });

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        var collapsing = state.mode === "all";
        var prevTop = collapsing ? toggleBtn.getBoundingClientRect().top : 0;
        state.mode = collapsing ? "selected" : "all";
        applyFilter({ fromUser: true });
        if (collapsing) {
          var nextY = Math.max(0, window.scrollY + toggleBtn.getBoundingClientRect().top - prevTop);
          window.scrollTo({ top: nextY, behavior: "instant" });
        }
      });
    }

    if (searchInput) {
      var timer = null;
      searchInput.addEventListener("input", function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          state.query = searchInput.value;
          applyFilter({ fromUser: true });
        }, 90);
      });
      searchInput.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") {
          searchInput.value = "";
          state.query = "";
          applyFilter({ fromUser: true });
          searchInput.blur();
        }
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener("click", function () {
        searchInput.value = "";
        state.query = "";
        applyFilter({ fromUser: true });
        searchInput.focus();
      });
    }

    window.addEventListener("resize", moveThumb, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(moveThumb);
    }

    applyFilter({ fromUser: false });
  }

  function initServiceDemos() {
    var btns = $$(".service-demo-btn[aria-controls]");
    if (!btns.length) return;
    btns.forEach(function (btn) {
      var id = btn.getAttribute("aria-controls");
      var panel = id ? document.getElementById(id) : null;
      if (!panel) return;
      var video = $("video", panel);
      var label = $(".service-demo-label", btn);
      btn.addEventListener("click", function () {
        var opening = panel.hidden;
        panel.hidden = !opening;
        btn.setAttribute("aria-expanded", opening ? "true" : "false");
        if (label) {
          label.textContent = opening ? "Hide preview" : "Preview";
        }
        if (video) {
          if (opening && !reduceMotion) {
            var p = video.play();
            if (p && p.catch) p.catch(function () {});
          } else if (!opening && !video.paused) {
            video.pause();
          }
        }
      });
    });
  }

  function initCollapsibleSection(opts) {
    var section = document.getElementById(opts.sectionId);
    var toggleBtn = document.getElementById(opts.buttonId);
    if (!section || !toggleBtn) return;
    var listEl = $(opts.listSelector, section);
    var items = $$(opts.itemSelector, section);
    if (!listEl || !items.length) return;

    var extraItems = items.filter(function (el) { return !el.hasAttribute("data-selected"); });
    var totalCount = items.length;
    var selectedCount = items.length - extraItems.length;
    var hiddenCount = extraItems.length;
    var expanded = false;
    var activeAnims = [];

    function clearAnims() {
      activeAnims.forEach(function (a) {
        try { a.cancel(); } catch (_) {}
      });
      activeAnims = [];
      listEl.style.padding = "";
      listEl.style.margin = "";
      listEl.style.overflow = "";
    }

    function pauseHiddenDemos() {
      extraItems.forEach(function (el) {
        $$(".service-demo-panel", el).forEach(function (panel) {
          if (!panel.hidden) {
            panel.hidden = true;
            var v = $("video", panel);
            if (v && !v.paused) v.pause();
          }
        });
        $$(".service-demo-btn[aria-expanded='true']", el).forEach(function (b) {
          b.setAttribute("aria-expanded", "false");
          var lbl = $(".service-demo-label", b);
          if (lbl) lbl.textContent = "Preview";
        });
      });
    }

    function apply() {
      items.forEach(function (el) {
        var visible = expanded || el.hasAttribute("data-selected");
        el.classList.toggle("is-filtered", !visible);
      });
      if (!expanded) {
        pauseHiddenDemos();
      }
      if (hiddenCount === 0) {
        toggleBtn.hidden = true;
      } else {
        toggleBtn.hidden = false;
        toggleBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
        toggleBtn.textContent = expanded
          ? opts.collapseLabel(selectedCount)
          : opts.expandLabel(totalCount, hiddenCount);
      }
      doc.classList.add(opts.readyClass);
    }

    toggleBtn.addEventListener("click", function () {
      clearAnims();

      if (reduceMotion || !("animate" in listEl) || !extraItems.length) {
        expanded = !expanded;
        apply();
        return;
      }

      listEl.style.padding = "6px 12px";
      listEl.style.margin = "-6px -12px";
      listEl.style.overflow = "hidden";

      var startHeight = listEl.offsetHeight;
      expanded = !expanded;
      apply();
      var endHeight = listEl.offsetHeight;

      if (!expanded) {
        // Keep extra items rendered inside clipping container while folding bottom-up
        extraItems.forEach(function (el) { el.classList.remove("is-filtered"); });
      }

      var dur = expanded ? 320 : 280;
      var hAnim = listEl.animate(
        [{ height: startHeight + "px" }, { height: endHeight + "px" }],
        { duration: dur, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      activeAnims.push(hAnim);

      extraItems.forEach(function (el) {
        var iAnim = el.animate(
          expanded
            ? [{ opacity: 0, translate: "0px -8px" }, { opacity: 1, translate: "0px 0px" }]
            : [{ opacity: 1, translate: "0px 0px" }, { opacity: 0, translate: "0px -8px" }],
          { duration: dur - 30, easing: "ease-out", fill: "both" }
        );
        activeAnims.push(iAnim);
      });

      hAnim.onfinish = function () {
        clearAnims();
        extraItems.forEach(function (el) {
          el.classList.toggle("is-filtered", !expanded);
        });
      };
    });

    apply();
  }

  function init() {
    initStickyAndNav();
    initProjectsFilter();
    initCollapsibleSection({
      sectionId: "news",
      buttonId: "news-toggle-more",
      listSelector: ".news-list",
      itemSelector: ".news-list li",
      readyClass: "news-ready",
      expandLabel: function (total, hidden) { return "Show all " + total + " news (+" + hidden + " more)"; },
      collapseLabel: function (sel) { return "Collapse to " + sel + " recent news"; }
    });
    initCollapsibleSection({
      sectionId: "services",
      buttonId: "services-toggle-more",
      listSelector: ".service-list",
      itemSelector: ".service-list .service-item",
      readyClass: "services-ready",
      expandLabel: function (total, hidden) { return "Show all " + total + " services (+" + hidden + " more)"; },
      collapseLabel: function (sel) { return "Collapse to " + sel + " selected service" + (sel === 1 ? "" : "s"); }
    });
    initServiceDemos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
