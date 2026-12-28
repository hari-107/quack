(() => {
  "use strict";
  window.quackReady = true;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // built from parts so the full address never appears in the page source, which keeps simple spam scrapers away
  const EMAIL = ["hariprasath90047", "gmail.com"].join("@");

  /* ---------- toast ---------- */
  const toastEl = $("#toast");
  let toastTimer;
  const toast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  };

  /* ---------- nav ---------- */
  const nav = $("#nav");
  const menuBtn = $("#menu-btn");
  const navLinks = $("#nav-links");

  const onScroll = () => { if (nav) nav.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const setMenu = (open) => {
    if (!menuBtn || !navLinks) return;
    navLinks.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
  };

  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
    navLinks.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navLinks.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
    });
    const wide = window.matchMedia("(min-width: 761px)");
    if (wide.addEventListener) wide.addEventListener("change", (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- stats count up ---------- */
  const countUp = (dd) => {
    const to = Number(dd.dataset.count);
    const from = Number(dd.dataset.from || 0);
    const prefix = dd.dataset.prefix || "";
    const suffix = dd.dataset.suffix || "";
    if (!Number.isFinite(to) || !Number.isFinite(from) || reduceMotion) return;
    const duration = 1300;
    let start;
    const step = (now) => {
      if (start === undefined) start = now;
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      dd.textContent = prefix + Math.round(from + (to - from) * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- reveal on scroll ---------- */
  const reveal = (el) => {
    el.classList.add("in");
    const dd = $("dd[data-count]", el);
    if (dd) countUp(dd);
  };
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach(reveal);
  }

  /* ---------- PhrasePilot demo ---------- */
  const ppInput = $("#pp-input");
  const ppGhost = $("#pp-ghost");
  const ppNote = $("#pp-note");
  const ppAccept = $("#pp-accept");

  if (ppInput && ppGhost) {
    const builtIn = [
      "Can you please check this when you get a chance?",
      "Can you please share the meeting link?",
      "Thanks for the quick reply!",
      "Thank you so much for your help.",
      "Let me know if you have any questions.",
      "Looking forward to hearing from you.",
      "Sorry for the late reply.",
      "I'll get back to you by tomorrow.",
      "Hope you're doing well.",
      "Would you be open to a quick call this week?",
      "Hari is open to internships, by the way.",
    ];
    const learned = [];
    const quiet = /\b(password|passcode|pin|otp|cvv|card number)\b/i;
    const defaultNote = "Runs in this tab only. Nothing you type leaves your browser.";
    let suggestion = "";
    let quietShown = false;

    const note = (msg) => { if (ppNote) ppNote.textContent = msg; };
    const short = (s) => (s.length > 42 ? `${s.slice(0, 42)}…` : s);
    note(defaultNote);
    ppInput.maxLength = 300;

    const fragmentOf = (value) => {
      const cut = Math.max(value.lastIndexOf("."), value.lastIndexOf("!"), value.lastIndexOf("?"), value.lastIndexOf("\n"));
      return value.slice(cut + 1).replace(/^\s+/, "");
    };

    // PhrasePilot learns phrases you repeat. Type the same sentence twice and the demo learns it too.
    const learn = (value) => {
      const counts = new Map();
      (value.match(/[^.!?\n]+[.!?]/g) || []).forEach((s) => {
        const t = s.trim();
        if (t.length >= 12) counts.set(t, (counts.get(t) || 0) + 1);
      });
      counts.forEach((n, t) => {
        const known = learned.concat(builtIn).some((p) => p.toLowerCase() === t.toLowerCase());
        if (n >= 2 && !known && learned.length < 20) {
          learned.unshift(t);
          note(`🧠 Learned “${short(t)}”. Type its first few letters again.`);
        }
      });
    };

    const resize = () => {
      ppInput.style.height = "auto";
      ppInput.style.height = `${Math.max(ppInput.scrollHeight, ppGhost.scrollHeight) + 2}px`;
    };

    const render = () => {
      const value = ppInput.value;
      const atEnd = ppInput.selectionStart === value.length && ppInput.selectionEnd === value.length;
      const fragment = fragmentOf(value);
      suggestion = "";

      if (quiet.test(fragment)) {
        note("🤫 Password-ish words spotted. PhrasePilot stays quiet here, and so do I.");
        quietShown = true;
      } else {
        if (quietShown) { note(defaultNote); quietShown = false; }
        if (atEnd && fragment.length >= 3) {
          const lower = fragment.toLowerCase();
          const match = learned.concat(builtIn).find((p) => p.length > fragment.length && p.toLowerCase().startsWith(lower));
          if (match) suggestion = match.slice(fragment.length);
        }
      }

      ppGhost.textContent = "";
      if (suggestion) {
        const sugg = document.createElement("span");
        sugg.className = "pp-sugg";
        sugg.textContent = suggestion;
        ppGhost.append(document.createTextNode(value), sugg);
      }
      if (ppAccept) ppAccept.hidden = !suggestion;
      resize();
    };

    const accept = () => {
      if (!suggestion) return false;
      ppInput.value += suggestion;
      const end = ppInput.value.length;
      ppInput.setSelectionRange(end, end);
      note("✨ Accepted. The real extension does this on any website.");
      learn(ppInput.value);
      render();
      return true;
    };

    ppInput.addEventListener("input", () => { learn(ppInput.value); render(); });
    ppInput.addEventListener("keydown", (e) => {
      const acceptKey = (e.key === "Tab" && !e.shiftKey) || e.key === "ArrowRight";
      if (acceptKey && suggestion && ppInput.selectionStart === ppInput.value.length && accept()) e.preventDefault();
    });
    ["click", "keyup", "focus"].forEach((ev) => ppInput.addEventListener(ev, render));

    if (ppAccept) {
      ppAccept.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus (and the phone keyboard) in the box
      ppAccept.addEventListener("click", () => { accept(); ppInput.focus(); });
    }
  }

  /* ---------- WebSec Scanner demo ---------- */
  const scanForm = $("#scan-demo");
  if (scanForm) {
    const ok = $("#scan-ok");
    const btn = $("#scan-btn");
    const out = $("#scan-out");
    const checks = [
      "Reconnaissance", "SSL/TLS", "Technology detection", "Port scan", "Directory enumeration", "Crawling",
      "SQL injection", "XSS", "Injection & misconfig", "Authentication", "Server misconfiguration",
    ];
    btn.disabled = false;

    ok.addEventListener("change", () => {
      if (ok.checked && out.classList.contains("nope")) { out.className = "scan-out"; out.textContent = ""; }
    });

    scanForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!ok.checked) {
        out.className = "scan-out nope";
        out.textContent = "Not starting: tick the box first. The real scanner has the same rule.";
        return;
      }
      btn.disabled = true;
      out.className = "scan-out";
      out.setAttribute("aria-busy", "true");
      let i = 0;
      const tick = () => {
        if (i < checks.length) {
          i += 1;
          out.textContent = `[${i}/${checks.length}] ${checks[i - 1]}…`;
          setTimeout(tick, 230);
          return;
        }
        out.className = "scan-out done";
        out.setAttribute("aria-busy", "false");
        out.textContent = "✓ 11/11 checks done. This demo didn't scan anything. The real tool hands you a PDF report.";
        btn.textContent = "Run again";
        btn.disabled = false;
      };
      tick();
    });
  }

  /* ---------- Cursed Inbox: tap to ignore ---------- */
  $$(".inbox").forEach((inbox) => {
    const card = inbox.closest(".work-card");
    const visual = inbox.closest(".work-visual");
    if (card && visual) visual.addEventListener("click", () => card.classList.toggle("cursed"));
  });

  /* ---------- live pull request status from GitHub ---------- */
  const rows = $$(".oss-row[data-pr]");
  if (rows.length && "fetch" in window) {
    const CACHE_KEY = "quackat-pr-status-v1";
    const MAX_AGE = 6 * 60 * 60 * 1000;
    const labels = { merged: "Merged", open: "Open", draft: "Draft", closed: "Closed" };
    const classes = { merged: "pill-merged", open: "pill-open", draft: "pill-closed", closed: "pill-closed" };

    const apply = (row, state) => {
      const pill = $(".pill", row);
      if (!pill || !labels[state]) return;
      pill.classList.remove("pill-merged", "pill-open", "pill-closed");
      pill.classList.add(classes[state]);
      $(".pill-text", pill).textContent = labels[state];
      row.dataset.state = state;
    };

    let cache = null;
    try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (_) { cache = null; }

    if (cache && cache.s && Date.now() - cache.t < MAX_AGE) {
      rows.forEach((row) => { if (cache.s[row.dataset.pr]) apply(row, cache.s[row.dataset.pr]); });
    } else {
      Promise.all(rows.map((row) => {
        const m = /^([\w.-]+)\/([\w.-]+)\/(\d+)$/.exec(row.dataset.pr);
        if (!m) return Promise.resolve(null);
        return fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/pulls/${m[3]}`, { headers: { Accept: "application/vnd.github+json" } })
          .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
          .then((pr) => {
            const state = pr.merged_at ? "merged" : pr.state === "open" ? (pr.draft ? "draft" : "open") : "closed";
            apply(row, state);
            return [row.dataset.pr, state];
          })
          .catch(() => null); // rate limited or offline: keep the statuses written in the HTML
      })).then((results) => {
        const s = {};
        results.forEach((r) => { if (r) s[r[0]] = r[1]; });
        if (Object.keys(s).length === rows.length) {
          try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), s })); } catch (_) { /* storage off */ }
        }
      });
    }
  }

  /* ---------- contact ---------- */
  const bigEmail = $("#big-email");
  if (bigEmail) {
    bigEmail.href = `mailto:${EMAIL}`;
    bigEmail.textContent = EMAIL;
  }
  const copyBtn = $("#copy-email");
  if (copyBtn) {
    const fallbackCopy = () => {
      const ta = document.createElement("textarea");
      ta.value = EMAIL;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let done = false;
      try { done = document.execCommand("copy"); } catch (_) { done = false; }
      ta.remove();
      return done;
    };
    copyBtn.addEventListener("click", async () => {
      let done = false;
      try { await navigator.clipboard.writeText(EMAIL); done = true; } catch (_) { done = fallbackCopy(); }
      toast(done ? "📋 Email copied. Talk soon!" : "Couldn't copy it, but the address is right above.");
      if (done) {
        copyBtn.textContent = "Copied ✓";
        setTimeout(() => { copyBtn.textContent = "Copy email"; }, 2000);
      }
    });
  }

  const timeEl = $("#local-time");
  if (timeEl) {
    try {
      const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
      const hourFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" });
      const mood = (h) => {
        if (h < 5) return "so I'm probably still debugging";
        if (h < 9) return "so I'm probably asleep";
        if (h < 18) return "so I'm probably in class or writing code";
        return "so I'm probably fixing “just one more thing”";
      };
      const update = () => {
        const now = new Date();
        const hourPart = hourFmt.formatToParts(now).find((p) => p.type === "hour");
        const h = parseInt(hourPart ? hourPart.value : "12", 10) % 24;
        timeEl.textContent = `Based in Tiruppur, Tamil Nadu. It's ${timeFmt.format(now)} there right now, ${mood(h)}.`;
      };
      update();
      setInterval(update, 30000);
    } catch (_) { /* keep the static line */ }
  }

  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- the duck (type "quack" anywhere) ---------- */
  const tpl = $("#duck-tpl");
  let audio;
  let released = 0;
  let onScreen = 0;

  const playQuack = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = audio || new Ctx();
      const t = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(270, t + 0.16);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    } catch (_) { /* no sound, still a good duck */ }
  };

  const releaseDuck = () => {
    released += 1;
    playQuack();
    if (released === 1) {
      toast(reduceMotion
        ? "🦆 Quack! You found the duck. It stayed put, since you prefer less motion."
        : "🦆 Quack! You found the duck. Type it again for more ducks.");
    } else if (released === 10) {
      toast("🏆 10 ducks released. You unlocked nothing, but I respect it.");
    } else if (released % 5 === 0) {
      toast(`🦆 ${released} ducks and counting.`);
    }
    if (reduceMotion || !tpl || onScreen >= 6) return;
    const duck = tpl.content.firstElementChild.cloneNode(true);
    duck.style.bottom = `${12 + Math.random() * 48}px`;
    duck.style.animationDuration = `${5.5 + Math.random() * 2.5}s`;
    duck.addEventListener("animationend", (e) => {
      if (e.target !== duck) return;
      duck.remove();
      onScreen -= 1;
    });
    onScreen += 1;
    document.body.appendChild(duck);
  };

  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typeof e.key !== "string" || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed === "quack") { typed = ""; releaseDuck(); }
  });
  const duckBtn = $("#duck-btn");
  if (duckBtn) duckBtn.addEventListener("click", releaseDuck);

  window.quackat = { toast, playQuack, releaseDuck };

  /* ---------- hello, devtools ---------- */
  console.log("%c🦆 quack!", "font: 700 20px system-ui, sans-serif");
  console.log(`Hi, curious person. This site is plain HTML, CSS and JS, no framework. There's a flag in a comment at the top of the page source. Also try: break the headline, catch the 5 bugs, type quack. Found a bug? ${EMAIL}`);
})();
