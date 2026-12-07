(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) return;

  function initReveal() {
    var targets = Array.prototype.slice.call(
      document.querySelectorAll(
        "#publications .entry-row:nth-child(n+3), #projects .entry-row, .vtl-card, .beyond-note"
      )
    );
    if (!targets.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        var entering = entries
          .filter(function (entry) { return entry.isIntersecting; })
          .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });

        entering.forEach(function (entry, index) {
          observer.unobserve(entry.target);
          window.setTimeout(function () {
            entry.target.classList.add("is-in");
          }, index * 120);
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
    );

    targets.forEach(function (el) {
      el.classList.add("reveal");
      var rect = el.getBoundingClientRect();
      if (rect.bottom < 0) {
        el.classList.add("is-in");
      } else {
        observer.observe(el);
      }
    });

    // Safety fallback when scrolled to bottom so no trailing element stays hidden
    window.addEventListener(
      "scroll",
      function () {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
          targets.forEach(function (el) {
            if (!el.classList.contains("is-in")) {
              observer.unobserve(el);
              el.classList.add("is-in");
            }
          });
        }
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initReveal);
  } else {
    initReveal();
  }
})();
