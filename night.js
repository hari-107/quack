(() => {
  "use strict";

  const root = document.documentElement;
  const btn = document.getElementById("theme-toggle");
  const sky = document.querySelector(".night-sky");
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  const KEY = "quackat-theme";
  const toast = (window.quackat && window.quackat.toast) || (() => {});

  const current = () => (root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  const saved = () => {
    try {
      const t = localStorage.getItem(KEY);
      return t === "dark" || t === "light" ? t : null;
    } catch (_) { return null; }
  };

  const paint = (theme) => {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    if (themeMeta) themeMeta.setAttribute("content", theme === "dark" ? "#0F1117" : "#FAFAF8");
    if (btn) {
      btn.setAttribute("aria-checked", String(theme === "dark"));
      btn.title = theme === "dark" ? "Lights on" : "Lights off";
    }
  };
  paint(current()); // the inline script in <head> already picked the theme; sync the switch with it

  /* ---------- the night sky: stars, a moon and two shooting stars ---------- */
  if (sky) {
    const frag = document.createDocumentFragment();
    const count = window.innerWidth < 760 ? 34 : 70;
    for (let i = 0; i < count; i += 1) {
      const star = document.createElement("span");
      star.className = "star";
      star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      star.style.top = `${(Math.pow(Math.random(), 1.5) * 100).toFixed(2)}%`; // more of them near the top
      const size = Math.random();
      star.style.setProperty("--s", size < 0.12 ? "3px" : size < 0.5 ? "2px" : "1.5px");
      star.style.setProperty("--t", `${(2.2 + Math.random() * 3).toFixed(2)}s`);
      star.style.setProperty("--delay", `${(-Math.random() * 5).toFixed(2)}s`);
      frag.appendChild(star);
    }
    ["moon", "shooting-star ss1", "shooting-star ss2"].forEach((cls) => {
      const el = document.createElement("span");
      el.className = cls;
      frag.appendChild(el);
    });
    sky.appendChild(frag);
  }

  /* ---------- a light-switch click ---------- */
  let audio;
  const switchClick = (toDark) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = audio || new Ctx();
      const t = audio.currentTime;
      [0, 0.05].forEach((delay, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const f = (toDark ? 1250 : 1600) - i * 450;
        osc.type = "square";
        osc.frequency.setValueAtTime(f, t + delay);
        osc.frequency.exponentialRampToValueAtTime(f / 2, t + delay + 0.03);
        gain.gain.setValueAtTime(0.0001, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.045, t + delay + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.035);
        osc.connect(gain).connect(audio.destination);
        osc.start(t + delay);
        osc.stop(t + delay + 0.04);
      });
    } catch (_) { /* no sound, still works */ }
  };

  /* ---------- what the site says when the lights change ---------- */
  const darkLines = [
    "🌙 Lights off. The duck put its nightcap on.",
    "🌙 After hours. Honestly, the best time to find bugs.",
    "🌙 Night mode. Shh, the duck is sleeping.",
  ];
  const lightLines = [
    "☀️ Good morning! The duck is up and quacking.",
    "☀️ Lights on. Who's ready for stand-up?",
    "☀️ Rise and shine. The bugs are still out there.",
  ];
  let darkIndex = 0;
  let lightIndex = 0;
  let bugHintShown = false;
  const flicks = [];

  const announce = (theme) => {
    const now = Date.now();
    flicks.push(now);
    while (flicks.length && now - flicks[0] > 8000) flicks.shift();
    if (flicks.length >= 5) {
      flicks.length = 0;
      toast("💡 Stop flicking the lights! The duck is trying to sleep.");
      return;
    }
    if (theme === "light") {
      toast(lightLines[lightIndex % lightLines.length]);
      lightIndex += 1;
      return;
    }
    const bugsLeft = document.querySelectorAll(".hidden-bug:not(.squashed)").length;
    if (!bugHintShown && bugsLeft > 0) {
      bugHintShown = true;
      const what = bugsLeft === 1 ? "the last hidden bug glows" : `the ${bugsLeft} hidden bugs glow`;
      toast(`🌙 Lights off. Psst: ${what} in the dark now.`);
      return;
    }
    toast(darkLines[darkIndex % darkLines.length]);
    darkIndex += 1;
  };

  /* ---------- switching: the new theme grows out of the switch in a circle ---------- */
  const setTheme = (theme, { animate = true, remember = true, after } = {}) => {
    if (theme === current()) return;
    if (remember) {
      try { localStorage.setItem(KEY, theme); } catch (_) { /* private mode: it just won't be remembered */ }
    }
    const update = () => {
      paint(theme);
      if (after) after(theme);
    };
    const canAnimate = animate && !reduceMotion && btn && typeof document.startViewTransition === "function";
    if (!canAnimate) { update(); return; }

    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const toDark = theme === "dark";
    const transition = document.startViewTransition(update);
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: toDark ? 950 : 700, easing: "cubic-bezier(.65, 0, .35, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => { /* skipped (for example by a fast second click); the theme still changed */ });
  };

  if (btn) {
    btn.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      switchClick(next === "dark");
      setTheme(next, { after: announce });
    });
  }

  // follow the system setting until the visitor picks a theme themselves
  const onSystemChange = (e) => {
    if (!saved()) setTheme(e.matches ? "dark" : "light", { animate: false, remember: false });
  };
  if (systemDark.addEventListener) systemDark.addEventListener("change", onSystemChange);
  else if (systemDark.addListener) systemDark.addListener(onSystemChange);
})();
