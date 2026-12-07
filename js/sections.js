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

    var navScrollRaf = 0;
    function glideScrollTo(destY, dur) {
      if (navScrollRaf) {
        window.cancelAnimationFrame(navScrollRaf);
        navScrollRaf = 0;
      }
      var targetY = Math.max(0, destY);
      var startY = window.scrollY;
      if (reduceMotion || Math.abs(targetY - startY) < 2) {
        window.scrollTo({ top: targetY, behavior: "instant" });
        return;
      }
      var startT = 0;
      var d = dur || 680;
      function cancelOnUserInput() {
        if (navScrollRaf) {
          window.cancelAnimationFrame(navScrollRaf);
          navScrollRaf = 0;
        }
        window.removeEventListener("wheel", cancelOnUserInput);
        window.removeEventListener("touchstart", cancelOnUserInput);
      }
      window.addEventListener("wheel", cancelOnUserInput, { passive: true });
      window.addEventListener("touchstart", cancelOnUserInput, { passive: true });
      function step(now) {
        if (!startT) startT = now;
        var t = Math.min(1, (now - startT) / d);
        var p = 1 - Math.pow(1 - t, 4);
        window.scrollTo({ top: startY + (targetY - startY) * p, behavior: "instant" });
        if (t < 1) {
          navScrollRaf = window.requestAnimationFrame(step);
        } else {
          navScrollRaf = 0;
          window.removeEventListener("wheel", cancelOnUserInput);
          window.removeEventListener("touchstart", cancelOnUserInput);
        }
      }
      navScrollRaf = window.requestAnimationFrame(step);
    }

    if (topnavBrand) {
      topnavBrand.addEventListener("click", function (ev) {
        ev.preventDefault();
        glideScrollTo(0, 680);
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
        }, 760);
        var h = syncTopnavHeight();
        var y = (id === "bio" && anchor.closest(".topnav-links"))
          ? 0
          : target.getBoundingClientRect().top + window.scrollY - (h - 1);
        glideScrollTo(y, 680);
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
    var listEl = $(".entry-list", section);
    var items = $$(".entry-list .entry-row", section);
    if (!listEl || !items.length) return;

    var segButtons = $$(".proj-controls .seg button[data-mode]", section);
    var thumb = $(".proj-controls .seg-thumb", section);
    var searchInput = document.getElementById("project-search");
    var clearBtn = document.getElementById("project-search-clear");
    var statusEl = document.getElementById("project-status");
    var toggleBtn = document.getElementById("project-toggle-more");

    var extraItems = items.filter(function (el) { return !el.hasAttribute("data-selected"); });
    var totalCount = items.length;
    var selectedCount = totalCount - extraItems.length;
    var hiddenCount = extraItems.length;

    var selCountEl = $(".seg button[data-mode='selected'] .count", section);
    var allCountEl = $(".seg button[data-mode='all'] .count", section);
    if (selCountEl) selCountEl.textContent = String(selectedCount);
    if (allCountEl) allCountEl.textContent = String(totalCount);

    var state = { mode: "selected", query: "" };
    var activeRaf = 0;

    function ensureRevealed(el) {
      if (el.classList.contains("reveal") && !el.classList.contains("is-in")) {
        el.classList.add("is-in");
      }
    }

    function clearInlineItemStyles() {
      extraItems.forEach(function (el) {
        el.style.height = "";
        el.style.minHeight = "";
        el.style.paddingTop = "";
        el.style.paddingBottom = "";
        el.style.borderTopWidth = "";
        el.style.borderBottomWidth = "";
        el.style.marginBottom = "";
        el.style.opacity = "";
        el.style.overflow = "";
        el.style.pointerEvents = "";
        el.style.boxShadow = "";
      });
    }

    function cancelProjAnim() {
      if (activeRaf) {
        window.cancelAnimationFrame(activeRaf);
        activeRaf = 0;
      }
      listEl.classList.remove("is-proj-animating");
      clearInlineItemStyles();
    }

    function moveThumb() {
      if (!thumb) return;
      var active = segButtons.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
      if (!active) return;
      thumb.style.width = active.offsetWidth + "px";
      thumb.style.transform = "translateX(" + Math.max(0, active.offsetLeft - 3) + "px)";
    }

    function getProjectsTopY() {
      var h = syncTopnavHeight();
      return Math.max(0, section.getBoundingClientRect().top + window.scrollY - (h - 1));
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

    // Silky synchronized transition for Selected <-> All + smooth viewport scroll/anchor
    function transitionMode(nextMode, scrollBehaviorMode) {
      // scrollBehaviorMode: "to-top" | "anchor-bottom"
      cancelProjAnim();

      var prevMode = state.mode;
      var startScrollY = window.scrollY;
      var anchorBtnViewportY = toggleBtn ? toggleBtn.getBoundingClientRect().top : 0;

      if (nextMode === prevMode) {
        if (scrollBehaviorMode === "to-top") {
          var destOnlyY = getProjectsTopY();
          if (Math.abs(startScrollY - destOnlyY) > 3 && !reduceMotion) {
            var sStart = performance.now();
            var sDur = 720;
            (function stepScroll(now) {
              var t = Math.min(1, (now - sStart) / sDur);
              var p = 1 - Math.pow(1 - t, 4);
              window.scrollTo({ top: startScrollY + (destOnlyY - startScrollY) * p, behavior: "instant" });
              if (t < 1) activeRaf = window.requestAnimationFrame(stepScroll);
              else activeRaf = 0;
            })(sStart);
          } else if (Math.abs(startScrollY - destOnlyY) > 3) {
            window.scrollTo({ top: destOnlyY, behavior: "auto" });
          }
        }
        return;
      }

      var expanding = nextMode === "all";
      state.mode = nextMode;

      if (reduceMotion || !extraItems.length) {
        applyFilter({ fromUser: true });
        if (scrollBehaviorMode === "to-top") {
          window.scrollTo({ top: getProjectsTopY(), behavior: "auto" });
        } else if (scrollBehaviorMode === "anchor-bottom" && toggleBtn) {
          var jumpY = Math.max(0, window.scrollY + toggleBtn.getBoundingClientRect().top - anchorBtnViewportY);
          window.scrollTo({ top: jumpY, behavior: "instant" });
        }
        return;
      }

      listEl.classList.add("is-proj-animating");

      // Temporarily show all items so we can measure natural full heights & paddings cleanly
      items.forEach(function (el) {
        el.classList.remove("is-filtered");
        ensureRevealed(el);
      });

      var listCs = window.getComputedStyle(listEl);
      var listGap = parseFloat(listCs.rowGap || listCs.gap) || 20;

      var metrics = extraItems.map(function (el) {
        var cs = window.getComputedStyle(el);
        return {
          el: el,
          h: el.offsetHeight,
          pt: parseFloat(cs.paddingTop) || 16,
          pb: parseFloat(cs.paddingBottom) || 16,
          bt: parseFloat(cs.borderTopWidth) || 1,
          bb: parseFloat(cs.borderBottomWidth) || 1
        };
      });

      segButtons.forEach(function (btn) {
        var pressed = btn.getAttribute("data-mode") === nextMode;
        btn.setAttribute("aria-pressed", pressed ? "true" : "false");
      });
      moveThumb();
      if (toggleBtn) {
        toggleBtn.setAttribute("aria-expanded", expanding ? "true" : "false");
        toggleBtn.textContent = expanding
          ? "Collapse to " + selectedCount + " selected projects"
          : "Show all " + totalCount + " projects (+" + hiddenCount + " more)";
      }

      function applyProgress(k) {
        var inv = 1 - k;
        for (var i = 0; i < metrics.length; i++) {
          var m = metrics[i];
          var el = m.el;
          el.style.minHeight = "0px";
          el.style.overflow = "hidden";
          el.style.pointerEvents = "none";
          el.style.height = (m.h * k).toFixed(2) + "px";
          el.style.paddingTop = (m.pt * k).toFixed(2) + "px";
          el.style.paddingBottom = (m.pb * k).toFixed(2) + "px";
          el.style.borderTopWidth = (m.bt * k).toFixed(2) + "px";
          el.style.borderBottomWidth = (m.bb * k).toFixed(2) + "px";
          el.style.marginBottom = (-listGap * inv).toFixed(2) + "px";
          el.style.opacity = Math.max(0, Math.min(1, (k - 0.08) / 0.92)).toFixed(3);
          el.style.boxShadow = k < 0.12 ? "none" : "";
        }
      }

      applyProgress(expanding ? 0 : 1);
      var targetTopY = getProjectsTopY();

      var startTime = 0;
      var duration = 760;

      function tick(now) {
        if (!startTime) startTime = now;
        var t = Math.min(1, (now - startTime) / duration);
        var p = 1 - Math.pow(1 - t, 4);
        var k = expanding ? p : (1 - p);

        applyProgress(k);

        if (scrollBehaviorMode === "to-top") {
          var nextScroll = startScrollY + (targetTopY - startScrollY) * p;
          window.scrollTo({ top: Math.max(0, nextScroll), behavior: "instant" });
        } else if (scrollBehaviorMode === "anchor-bottom" && toggleBtn) {
          var curBtnTop = toggleBtn.getBoundingClientRect().top;
          var anchoredScroll = Math.max(0, window.scrollY + (curBtnTop - anchorBtnViewportY));
          window.scrollTo({ top: anchoredScroll, behavior: "instant" });
        }

        if (t < 1) {
          activeRaf = window.requestAnimationFrame(tick);
        } else {
          activeRaf = 0;
          listEl.classList.remove("is-proj-animating");
          clearInlineItemStyles();
          applyFilter({ fromUser: true });
          if (scrollBehaviorMode === "anchor-bottom" && toggleBtn) {
            var finalBtnTop = toggleBtn.getBoundingClientRect().top;
            if (Math.abs(finalBtnTop - anchorBtnViewportY) > 0.5) {
              window.scrollTo({
                top: Math.max(0, window.scrollY + (finalBtnTop - anchorBtnViewportY)),
                behavior: "instant"
              });
            }
          }
        }
      }

      activeRaf = window.requestAnimationFrame(tick);
    }

    segButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextMode = btn.getAttribute("data-mode");
        if (searchInput && searchInput.value) {
          cancelProjAnim();
          searchInput.value = "";
          state.query = "";
          state.mode = nextMode;
          applyFilter({ fromUser: true });
          window.scrollTo({ top: getProjectsTopY(), behavior: reduceMotion ? "auto" : "smooth" });
          return;
        }
        transitionMode(nextMode, "to-top");
      });
    });

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        var collapsing = state.mode === "all";
        if (collapsing) {
          transitionMode("selected", "anchor-bottom");
        } else {
          transitionMode("all", "to-top");
        }
      });
    }

    if (searchInput) {
      var timer = null;
      searchInput.addEventListener("input", function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          cancelProjAnim();
          state.query = searchInput.value;
          applyFilter({ fromUser: true });
        }, 90);
      });
      searchInput.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") {
          cancelProjAnim();
          searchInput.value = "";
          state.query = "";
          applyFilter({ fromUser: true });
          searchInput.blur();
        }
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener("click", function () {
        cancelProjAnim();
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
      var linkCard = $(".service-demo-link", panel);
      var video = $("video", panel);
      var label = $(".service-demo-label", btn);
      var runningAnims = [];

      function stopRunning() {
        runningAnims.forEach(function (a) {
          try { a.cancel(); } catch (_) {}
        });
        runningAnims = [];
        panel.style.overflow = "";
      }

      btn.addEventListener("click", function () {
        var opening = btn.getAttribute("aria-expanded") !== "true";
        var midHeight = !panel.hidden ? panel.offsetHeight : 0;
        stopRunning();

        btn.setAttribute("aria-expanded", opening ? "true" : "false");
        if (label) {
          label.textContent = opening ? "Hide preview" : "Preview";
        }

        if (reduceMotion || !("animate" in panel)) {
          panel.hidden = !opening;
          if (video) {
            if (opening) {
              var p0 = video.play();
              if (p0 && p0.catch) p0.catch(function () {});
            } else if (!video.paused) {
              video.pause();
            }
          }
          return;
        }

        var easing = "cubic-bezier(0.22, 1, 0.36, 1)";

        if (opening) {
          panel.hidden = false;
          if (video) {
            var p1 = video.play();
            if (p1 && p1.catch) p1.catch(function () {});
          }
          var csOpen = window.getComputedStyle(panel);
          var fullH = panel.offsetHeight;
          var mtOpen = parseFloat(csOpen.marginTop) || 12;
          var ptOpen = parseFloat(csOpen.paddingTop) || 12;
          var borderColOpen = csOpen.borderTopColor;
          var startRatio = fullH > 0 ? Math.min(1, midHeight / fullH) : 0;

          panel.style.overflow = "hidden";
          var pAnimOpen = panel.animate(
            [
              {
                height: midHeight + "px",
                marginTop: (mtOpen * startRatio).toFixed(1) + "px",
                paddingTop: (ptOpen * startRatio).toFixed(1) + "px",
                borderTopColor: startRatio > 0.2 ? borderColOpen : "transparent",
                opacity: Math.max(0, startRatio)
              },
              {
                height: fullH + "px",
                marginTop: mtOpen + "px",
                paddingTop: ptOpen + "px",
                borderTopColor: borderColOpen,
                opacity: 1
              }
            ],
            { duration: 460, easing: easing }
          );
          runningAnims.push(pAnimOpen);

          if (linkCard) {
            var cAnimOpen = linkCard.animate(
              [
                { translate: "0px -8px", scale: "0.985" },
                { translate: "0px 0px", scale: "1" }
              ],
              { duration: 460, easing: easing }
            );
            runningAnims.push(cAnimOpen);
          }

          pAnimOpen.onfinish = function () {
            runningAnims = [];
            panel.style.overflow = "";
          };
        } else {
          if (video && !video.paused) {
            video.pause();
          }
          var csClose = window.getComputedStyle(panel);
          var startH = panel.offsetHeight;
          var mtClose = parseFloat(csClose.marginTop) || 12;
          var ptClose = parseFloat(csClose.paddingTop) || 12;
          var borderColClose = csClose.borderTopColor;

          panel.style.overflow = "hidden";
          var pAnimClose = panel.animate(
            [
              {
                height: startH + "px",
                marginTop: mtClose + "px",
                paddingTop: ptClose + "px",
                borderTopColor: borderColClose,
                opacity: 1
              },
              {
                height: "0px",
                marginTop: "0px",
                paddingTop: "0px",
                borderTopColor: "transparent",
                opacity: 0
              }
            ],
            { duration: 380, easing: easing }
          );
          runningAnims.push(pAnimClose);

          if (linkCard) {
            var cAnimClose = linkCard.animate(
              [
                { translate: "0px 0px", scale: "1" },
                { translate: "0px -6px", scale: "0.985" }
              ],
              { duration: 360, easing: easing }
            );
            runningAnims.push(cAnimClose);
          }

          pAnimClose.onfinish = function () {
            runningAnims = [];
            panel.hidden = true;
            panel.style.overflow = "";
          };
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
