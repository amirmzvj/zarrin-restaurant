/* Zarrin Django front-end: menu search/filter/sort, daily countdown,
   gallery lightbox, testimonials slider, FAQ, reservation chips/stepper. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function faNum(n) { return Number(n).toLocaleString("fa-IR"); }
  function normalize(s) {
    return String(s || "")
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/‌/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
  }

  /* Mobile nav */
  var toggle = document.getElementById("menuToggle"), navLinks = document.getElementById("navLinks");
  if (toggle && navLinks) {
    toggle.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.tagName === "A") { navLinks.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }

  /* Menu: tabs + search + chips + sort (all client-side over DB-rendered cards) */
  var grid = document.getElementById("menuGrid");
  if (grid) {
    var dishes = Array.prototype.slice.call(grid.querySelectorAll(".dish"));
    var state = { cat: "all", q: "", filters: {}, sort: "default" };
    var countEl = document.getElementById("menuCount");
    var emptyEl = document.getElementById("menuEmpty");
    var tagNeedle = { veg: "گیاهی", spicy: "تند", chef: "سرآشپز" };
    function apply() {
      var visible = dishes.filter(function (d) {
        if (state.cat !== "all" && d.dataset.cat !== state.cat) return false;
        if (state.q && normalize(d.dataset.search).indexOf(state.q) === -1) return false;
        for (var k in state.filters) {
          if (state.filters[k] && (d.dataset.tags || "").indexOf(tagNeedle[k]) === -1) return false;
        }
        return true;
      });
      var ordered = visible.slice();
      if (state.sort === "price-asc") ordered.sort(function (a, b) { return a.dataset.price - b.dataset.price; });
      if (state.sort === "price-desc") ordered.sort(function (a, b) { return b.dataset.price - a.dataset.price; });
      if (state.sort === "name") ordered.sort(function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, "fa"); });
      var showSet = {};
      ordered.forEach(function (d) { showSet[d.dataset.name] = true; });
      dishes.forEach(function (d) { d.classList.toggle("hide", !showSet[d.dataset.name]); });
      if (state.sort !== "default") {
        ordered.forEach(function (d) { d.style.animation = "none"; grid.appendChild(d); });
      }
      if (countEl) countEl.textContent = faNum(ordered.length) + " غذا نمایش داده می‌شود";
      if (emptyEl) emptyEl.classList.toggle("show", ordered.length === 0);
    }
    document.querySelectorAll("#menuTabs .tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        document.querySelectorAll("#menuTabs .tab").forEach(function (t) { t.setAttribute("aria-selected", "false"); });
        tab.setAttribute("aria-selected", "true");
        state.cat = tab.dataset.cat; apply();
      });
    });
    var search = document.getElementById("menuSearch");
    if (search) search.addEventListener("input", function () { state.q = normalize(search.value); apply(); });
    document.querySelectorAll(".chip[data-filter]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var on = chip.getAttribute("aria-pressed") !== "true";
        chip.setAttribute("aria-pressed", String(on));
        state.filters[chip.dataset.filter] = on; apply();
      });
    });
    var sort = document.getElementById("menuSort");
    if (sort) sort.addEventListener("change", function () { state.sort = sort.value; apply(); });
    apply();
  }

  /* Daily special countdown to 23:00 */
  var clock = document.getElementById("dailyClock");
  if (clock) {
    var tick = function () {
      var now = new Date(), end = new Date(now); end.setHours(23, 0, 0, 0);
      var diff = end - now;
      if (diff <= 0) { clock.textContent = "پایان یافت"; return; }
      var h = Math.floor(diff / 36e5), m = Math.floor(diff % 36e5 / 6e4), s = Math.floor(diff % 6e4 / 1e3);
      clock.textContent = [h, m, s].map(function (v) { return String(v).padStart(2, "0"); }).join(":");
    };
    tick(); setInterval(tick, 1000);
  }

  /* Gallery lightbox */
  var cards = Array.prototype.slice.call(document.querySelectorAll(".g-card"));
  var lb = document.getElementById("lightbox");
  if (lb && cards.length) {
    var idx = 0, lastFocus = null;
    var show = function (i) {
      idx = (i + cards.length) % cards.length;
      var card = cards[idx];
      var art = document.getElementById("lbArt");
      art.className = "lb-art " + Array.prototype.filter.call(card.classList, function (c) { return /^g\d$/.test(c); }).join(" ");
      art.innerHTML = "";
      var media = card.querySelector("img") || card.querySelector("svg");
      if (media) art.appendChild(media.cloneNode(true));
      var cap = card.querySelector(".g-cap");
      document.getElementById("lbTitle").textContent = cap ? cap.childNodes[0].textContent.trim() : "";
      var small = cap ? cap.querySelector("small") : null;
      document.getElementById("lbSub").textContent = small ? small.textContent : "";
    };
    var open = function (i) {
      lastFocus = document.activeElement;
      lb.hidden = false; lb.classList.add("open"); show(i);
      document.getElementById("lbClose").focus();
      document.body.style.overflow = "hidden";
    };
    var close = function () {
      lb.classList.remove("open"); lb.hidden = true;
      document.body.style.overflow = "";
      if (lastFocus) lastFocus.focus();
    };
    cards.forEach(function (c, i) { c.addEventListener("click", function () { open(i); }); });
    document.getElementById("lbClose").addEventListener("click", close);
    document.getElementById("lbNext").addEventListener("click", function () { show(idx + 1); });
    document.getElementById("lbPrev").addEventListener("click", function () { show(idx - 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(idx + 1);
      if (e.key === "ArrowRight") show(idx - 1);
    });
  }

  /* Testimonials slider */
  var slides = document.querySelectorAll("#slides .slide");
  var dotsNav = document.getElementById("dotsNav");
  if (slides.length && dotsNav) {
    var cur = 0, timer = null, dots = [];
    slides.forEach(function (_, i) {
      var d = document.createElement("button");
      d.className = "dot"; d.type = "button"; d.role = "tab";
      d.setAttribute("aria-label", "نظر " + faNum(i + 1));
      d.setAttribute("aria-current", i === 0 ? "true" : "false");
      d.addEventListener("click", function () { go(i); restart(); });
      dotsNav.appendChild(d); dots.push(d);
    });
    var go = function (i) {
      cur = (i + slides.length) % slides.length;
      slides.forEach(function (s, j) { s.classList.toggle("active", j === cur); });
      dots.forEach(function (d, j) { d.setAttribute("aria-current", String(j === cur)); });
    };
    var restart = function () { clearInterval(timer); if (!reduced) timer = setInterval(function () { go(cur + 1); }, 5500); };
    var next = document.getElementById("nextBtn"), prev = document.getElementById("prevBtn");
    if (next) next.addEventListener("click", function () { go(cur + 1); restart(); });
    if (prev) prev.addEventListener("click", function () { go(cur - 1); restart(); });
    var slider = document.getElementById("slider");
    if (slider) {
      slider.addEventListener("mouseenter", function () { clearInterval(timer); });
      slider.addEventListener("mouseleave", restart);
      slider.addEventListener("focusin", function () { clearInterval(timer); });
      slider.addEventListener("focusout", restart);
    }
    restart();
  }

  /* FAQ accordion */
  document.querySelectorAll(".faq-item").forEach(function (item) {
    var btn = item.querySelector(".faq-q"), panel = item.querySelector(".faq-a");
    if (!btn || !panel) return;
    btn.addEventListener("click", function () {
      var open = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      panel.style.maxHeight = open ? panel.scrollHeight + "px" : "0";
    });
  });

  /* Reservation: time chips + guests stepper + date min */
  var timeInput = document.getElementById("id_time");
  document.querySelectorAll(".time-chip").forEach(function (chip) {
    if (timeInput && timeInput.value && timeInput.value.slice(0, 5) === chip.dataset.time) chip.setAttribute("aria-pressed", "true");
    chip.addEventListener("click", function () {
      document.querySelectorAll(".time-chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      if (timeInput) timeInput.value = chip.dataset.time;
    });
  });
  var guestsInput = document.getElementById("id_guests"), guestOut = document.getElementById("guestOut");
  if (guestsInput && guestOut) {
    var renderGuests = function () { guestOut.textContent = faNum(guestsInput.value || 2) + " نفر"; };
    var step = function (d) {
      guestsInput.value = Math.min(20, Math.max(1, (parseInt(guestsInput.value, 10) || 2) + d));
      renderGuests();
    };
    var plus = document.getElementById("guestPlus"), minus = document.getElementById("guestMinus");
    if (plus) plus.addEventListener("click", function () { step(1); });
    if (minus) minus.addEventListener("click", function () { step(-1); });
    renderGuests();
  }
  var dateInput = document.getElementById("id_date");
  if (dateInput) {
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    dateInput.min = t.toISOString().slice(0, 10);
  }

  var errBox = document.querySelector(".form-errors");
  if (errBox) {
    var formEl = errBox.closest("form");
    if (formEl) setTimeout(function () { formEl.scrollIntoView({ block: "center" }); }, 60);
  }

  /* Scroll progress + back-to-top + reveal */
  var bar = document.getElementById("scrollProgressBar"), topBtn = document.getElementById("backToTop");
  var onScroll = function () {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
    if (topBtn) topBtn.classList.toggle("show", window.scrollY > 480);
  };
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  if (topBtn) topBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });
  var revealEls = document.querySelectorAll(".reveal");
  if (!reduced && "IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.02, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }
})();
