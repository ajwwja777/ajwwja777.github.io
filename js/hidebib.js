// Adapted from http://www.robots.ox.ac.uk/~vedaldi/assets/hidebib.js
function hideallbibs() {
  var papers = document.getElementsByClassName("paper");
  for (var i = 0; i < papers.length; ++i) {
    var bibs = papers[i].getElementsByTagName("pre");
    for (var j = 0; j < bibs.length; ++j) {
      bibs[j].style.display = "none";
    }
  }
}

function togglebib(paperid) {
  var paper = document.getElementById(paperid);
  if (!paper) return;
  var bibs = paper.getElementsByTagName("pre");
  if (bibs.length > 0) {
    var isHidden = bibs[0].style.display === "none";
    bibs[0].style.display = isHidden ? "block" : "none";
  }
}

function toggleblock(blockId) {
  var block = document.getElementById(blockId);
  if (!block) return;
  var isHidden = block.style.display === "none";
  block.style.display = isHidden ? "block" : "none";
}

function hideblock(blockId) {
  var block = document.getElementById(blockId);
  if (!block) return;
  block.style.display = "none";
}

document.addEventListener("DOMContentLoaded", function () {
  hideallbibs();
  var collapsed = document.querySelectorAll("[data-collapse='true']");
  for (var i = 0; i < collapsed.length; ++i) {
    collapsed[i].style.display = "none";
  }

  var modal = document.getElementById("qr-modal");
  if (!modal) return;
  var titleEl = document.getElementById("qr-modal-title");
  var imgEl = document.getElementById("qr-modal-img");
  var captionEl = document.getElementById("qr-modal-caption");
  var closeBtn = modal.querySelector(".qr-modal-close");

  document.querySelectorAll(".qr-trigger").forEach(function (link) {
    link.addEventListener("click", function (event) {
      if (typeof modal.showModal !== "function") return;
      event.preventDefault();
      var title = link.getAttribute("data-qr-title") || "";
      var imgSrc = link.getAttribute("data-qr-img") || "";
      var caption = link.getAttribute("data-qr-caption") || "";
      if (titleEl) titleEl.textContent = title;
      if (imgEl) {
        imgEl.src = imgSrc;
        imgEl.alt = title + " QR code";
      }
      if (captionEl) {
        captionEl.textContent = caption;
        captionEl.hidden = !caption;
      }
      modal.showModal();
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      modal.close();
    });
  }

  modal.addEventListener("click", function (event) {
    if (event.target === modal) {
      modal.close();
    }
  });
});
