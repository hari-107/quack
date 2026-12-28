(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Q = window.quackat || {};
  const toast = Q.toast || (() => {});
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
  const undoKeys = isMac ? "⌘Z" : "Ctrl+Z";
  const rand = (min, max) => min + Math.random() * (max - min);
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ---------- tiny sound effects ---------- */
  let ctx;
  const blip = (from, to, dur = 0.12, type = "triangle", vol = 0.08) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ctx = ctx || new Ctx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (_) { /* silence is fine */ }
  };

  /* ---------- 1. the breakable headline ---------- */
  const title = $(".hero-title");
  const breakBtn = $("#break-btn");
  const snackbar = $("#snackbar");
  const snackText = $("#snack-text");
  const undoBtn = $("#undo-btn");

  if (title) {
    // the lines clip while they slide in; after that the note and flying letters may spill out
    const settle = () => title.classList.add("settled");
    if (reduceMotion) settle(); else setTimeout(settle, 1400);
  }

  if (title && breakBtn && snackbar && snackText && undoBtn) {
    const original = breakBtn.textContent;
    breakBtn.setAttribute("aria-label", original);
    breakBtn.setAttribute("aria-pressed", "false");
    breakBtn.textContent = "";
    const shards = Array.from(original).map((ch, i) => {
      const s = document.createElement("span");
      s.className = "shard";
      s.setAttribute("aria-hidden", "true");
      s.textContent = ch;
      s.style.setProperty("--i", String(i));
      breakBtn.appendChild(s);
      return s;
    });
    const undoKbd = $("kbd", undoBtn);
    if (undoKbd) undoKbd.textContent = undoKeys;

    const lines = [
      "Oops, you broke the headline.",
      "Okay, now it's really broken.",
      "You're enjoying this, aren't you?",
      "Honestly, this is how I test things too.",
    ];
    let broken = false;
    let breaks = 0;
    let snackTimer;

    const breakIt = () => {
      broken = true;
      breaks += 1;
      const spread = Math.min(140, window.innerWidth * 0.22); // keep letters near the headline on phones
      shards.forEach((s) => {
        s.style.setProperty("--dx", `${Math.round(rand(-spread, spread))}px`);
        s.style.setProperty("--dy", `${Math.round(rand(-70, 150))}px`);
        s.style.setProperty("--rot", `${Math.round(rand(-75, 75))}deg`);
      });
      title.classList.add("is-broken", "tried");
      breakBtn.classList.add("broken");
      breakBtn.setAttribute("aria-pressed", "true");
      blip(220, 55, 0.25, "sawtooth", 0.06);
      snackText.textContent = lines[Math.min(breaks, lines.length) - 1];
      snackbar.hidden = false;
      document.body.classList.add("has-snack");
      clearTimeout(snackTimer);
      snackTimer = setTimeout(() => { if (broken) snackText.textContent = "Still broken. The duck is judging you."; }, 9000);
    };

    const fixIt = (viaKeys) => {
      if (!broken) return;
      broken = false;
      breakBtn.classList.remove("broken");
      breakBtn.setAttribute("aria-pressed", "false");
      clearTimeout(snackTimer);
      if (snackbar.contains(document.activeElement)) breakBtn.focus({ preventScroll: true });
      snackbar.hidden = true;
      document.body.classList.remove("has-snack");
      blip(330, 880, 0.14, "triangle", 0.06);
      // let the letters fly home before clipping the line again
      setTimeout(() => { if (!broken) title.classList.remove("is-broken"); }, 1100);
      if (viaKeys) toast(`↩️ ${undoKeys} works here too. Healthy habit.`);
    };

    breakBtn.addEventListener("click", () => (broken ? fixIt(false) : breakIt()));
    undoBtn.addEventListener("click", () => fixIt(false));
    document.addEventListener("keydown", (e) => {
      if (!broken || typeof e.key !== "string" || e.key.toLowerCase() !== "z") return;
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; // leave normal undo alone
      e.preventDefault();
      fixIt(true);
    });
  }

  /* ---------- 2. draggable laptop stickers ---------- */
  const stickerBox = $("#stickers");
  const dragHint = $("#drag-hint");
  if (stickerBox) {
    let topZ = 10;
    $$(".sticker", stickerBox).forEach((st) => {
      let startX = 0;
      let startY = 0;
      let baseX = 0;
      let baseY = 0;
      let moved = false;
      let active = false;

      st.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        active = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        baseX = parseFloat(st.style.getPropertyValue("--dx")) || 0;
        baseY = parseFloat(st.style.getPropertyValue("--dy")) || 0;
        topZ += 1;
        st.style.zIndex = String(topZ);
        try { st.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ }
        e.preventDefault();
      });

      st.addEventListener("pointermove", (e) => {
        if (!active) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved && Math.hypot(dx, dy) > 4) {
          moved = true;
          st.classList.add("dragging");
          if (dragHint) dragHint.classList.add("gone");
        }
        if (moved) {
          st.style.setProperty("--dx", `${baseX + dx}px`);
          st.style.setProperty("--dy", `${baseY + dy}px`);
        }
      });

      st.addEventListener("pointerup", () => {
        if (!active) return;
        active = false;
        st.classList.remove("dragging");
        if (!moved) {
          blip(760, 520, 0.08, "square", 0.035);
          toast(st.dataset.joke || "Sticky.");
        }
      });
      st.addEventListener("pointercancel", () => { active = false; st.classList.remove("dragging"); });
    });
  }

  /* ---------- 3. bug hunt ---------- */
  const bugs = $$(".hidden-bug");
  const counter = $("#bug-counter");
  const huntHint = $(".hunt-hint");
  const daysCount = $("#days-count");
  const daysSticker = $("#days-sticker");
  const total = bugs.length;
  const where = {
    hero: "near the very top",
    logs: "on the log monitoring card",
    leetcode: "on the LeetCode card",
    now: "on the “Now” card",
    footer: "down in the footer",
  };
  let squashed = 0;
  let counterTimer;

  const floatText = (x, y, text) => {
    const el = document.createElement("span");
    el.className = "plus-one";
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    const done = () => el.remove();
    el.addEventListener("animationend", done);
    setTimeout(done, 1500);
  };

  const confetti = () => {
    if (reduceMotion) return;
    const colors = ["#FFD23F", "#E5484D", "#2F5BFF", "#22A45D", "#111114", "#FF8A3D"];
    for (let i = 0; i < 90; i += 1) {
      const c = document.createElement("span");
      c.className = "confetti";
      c.style.left = `${(Math.random() * 100).toFixed(2)}vw`;
      c.style.background = colors[i % colors.length];
      c.style.setProperty("--dx", `${Math.round(rand(-120, 120))}px`);
      c.style.setProperty("--rot", `${Math.round(rand(-720, 720))}deg`);
      c.style.animationDelay = `${(Math.random() * 0.6).toFixed(2)}s`;
      c.style.animationDuration = `${rand(1.8, 3).toFixed(2)}s`;
      c.addEventListener("animationend", () => c.remove());
      document.body.appendChild(c);
    }
  };

  const countDays = () => {
    if (!daysCount) return;
    const to = 365;
    const finish = () => { if (daysSticker) restart(daysSticker, "bump"); };
    if (reduceMotion) { daysCount.textContent = String(to); finish(); return; }
    let start;
    const step = (now) => {
      if (start === undefined) start = now;
      const p = Math.min((now - start) / 1400, 1);
      daysCount.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  };

  const message = (n) => {
    const left = total - n;
    if (n === 1) return `🐞 Squashed! ${left} more are hiding around the page.`;
    if (left === 1) {
      const last = bugs.find((b) => !b.classList.contains("squashed"));
      return `🐞 One left. It's hiding ${where[last && last.dataset.bug] || "somewhere"}.`;
    }
    return n % 2 === 0
      ? `🐞 Nice catch. That one almost made it to production. ${left} to go.`
      : `🐞 Another one! QA would be proud. ${left} to go.`;
  };

  const showCounter = () => {
    if (!counter) return;
    const done = squashed === total;
    counter.hidden = false;
    counter.textContent = done ? `🏆 All ${total} bugs squashed!` : `🐞 ${squashed} / ${total} bugs squashed`;
    counter.classList.toggle("done", done);
    restart(counter, "bump");
    clearTimeout(counterTimer);
    counterTimer = setTimeout(() => { counter.hidden = true; }, done ? 7000 : 4500);
  };

  bugs.forEach((bug) => {
    bug.addEventListener("click", () => {
      if (bug.classList.contains("squashed")) return;
      bug.classList.add("squashed");
      bug.setAttribute("aria-label", "A squashed bug. Gross.");
      bug.setAttribute("aria-disabled", "true");
      squashed += 1;
      if (huntHint) {
        const left = total - squashed;
        huntHint.textContent = left > 0
          ? `psst… ${left} more bug${left === 1 ? " is" : "s are"} hiding on this page.`
          : `All ${total} caught. Thanks for the free QA! 🏆`;
      }
      blip(180, 60, 0.14, "square", 0.05);
      const r = bug.getBoundingClientRect();
      floatText(r.left + r.width / 2, r.top, squashed < total ? "+1 🐞" : "+1 🏆");
      showCounter();

      if (squashed < total) { toast(message(squashed)); return; }
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, f * 1.01, 0.16, "triangle", 0.06), i * 110));
      confetti();
      countDays();
      if (daysSticker) daysSticker.dataset.joke = "365 days without a bug. (In this tab. Please don't check my other repos.)";
      toast(`🏆 All ${total} bugs squashed! You'd make a great QA engineer.`);
    });
  });

  /* ---------- 4. the duck peeking out of the contact card ---------- */
  const peek = $("#peek-duck");
  const peekBubble = $("#peek-bubble");
  if (peek && peekBubble) {
    const quips = ["quack at me!", "QUACK!", "go on, say hi!", "I reviewed this site.", "it's always DNS.", "*squeak*", "hire my human pls"];
    const nightQuips = ["huh? oh. quack!", "5 more minutes…", "it's 2 AM. go to sleep.", "still debugging?", "zzz… *squeak*", "the bugs glow now. go!"];
    let squeezes = 0;
    let talkTimer;
    peek.addEventListener("animationend", (e) => { if (e.animationName === "duck-squeeze") peek.classList.remove("squeeze"); });
    peek.addEventListener("click", () => {
      squeezes += 1;
      if (Q.playQuack) Q.playQuack(); else blip(540, 270, 0.2, "sawtooth", 0.06);
      const list = document.documentElement.getAttribute("data-theme") === "dark" ? nightQuips : quips;
      peekBubble.textContent = list[squeezes % list.length];
      peek.classList.add("talking");
      restart(peek, "squeeze");
      clearTimeout(talkTimer);
      talkTimer = setTimeout(() => peek.classList.remove("talking"), 1800);
      if (squeezes === 10) toast("🦆 10 squeezes. The duck needs a minute.");
    });
  }

  /* ---------- 5. ticker tapes: make each half wider than the screen, then loop ---------- */
  const tapes = $(".tapes");
  if (tapes) {
    const need = Math.max(window.innerWidth, (window.screen && window.screen.width) || 0) * 1.3;
    $$(".tape-track", tapes).forEach((track) => {
      const base = Array.from(track.children);
      for (let guard = 0; track.offsetWidth < need && guard < 10; guard += 1) {
        base.forEach((item) => track.appendChild(item.cloneNode(true)));
      }
      Array.from(track.children).forEach((item) => track.appendChild(item.cloneNode(true)));
    });
    tapes.classList.add("ready");
  }
})();
