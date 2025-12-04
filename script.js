
// --- Utility: coin toss simulation (like your Python function) ---
function coinTossSimulation(n) {
  const results = Array.from({ length: n }, () =>
    Math.random() < 0.5 ? 'H' : 'T'
  );
  const heads = results.filter(r => r === 'H').length;
  const tails = n - heads;
  const headPercent = (heads / n) * 100;
  const tailPercent = (tails / n) * 100;
  return { heads, tails, headPercent, tailPercent };
}

// --- DOM elements ---
const tossInput = document.getElementById('tosses');
const startBtn = document.getElementById('startBtn');
const resultEl = document.getElementById('result');

const barsContainer = document.getElementById('bars');
const headBar = document.getElementById('headBar');
const tailBar = document.getElementById('tailBar');
const headPercentText = document.getElementById('headPercent');
const tailPercentText = document.getElementById('tailPercent');

// --- Helpers to compute pixel height based on our CSS-configured bar area ---
function getBarAreaHeightPx() {
  // Should be 110px with current CSS: 170 - 60
  const h = barsContainer.offsetHeight;
  // Defensive: if CSS isn't applied yet or something is off, default to 110
  return (typeof h === 'number' && h > 0) ? h : 110;
}

function clampPercent(p) {
  if (Number.isNaN(p)) return 0;
  return Math.max(0, Math.min(100, p));
}

/**
 * Position the percent text so it stays just above the bar top,
 * but never leaves the bars region.
 * @param {HTMLElement} textEl
 * @param {number} barPx - current bar height in pixels
 * @param {number} areaHeight - total height of the bars region
 */
function placePercentText(textEl, barPx, areaHeight) {
  // Desired: 12px above the bar top
  let bottomPx = barPx + 20;

  // Clamp so the label never exceeds the bars region height
  // Leave ~4px padding from the top edge to avoid clipping
  const maxBottom = areaHeight - 4;
  if (bottomPx > maxBottom) bottomPx = maxBottom;
  if (bottomPx < 0) bottomPx = 0;

  textEl.style.bottom = `${bottomPx}px`;
}

// --- Draw bars instantly to target percentages (used for reset and fallback) ---
function drawBarsInstant(headPercent, tailPercent) {
  const areaHeight = getBarAreaHeightPx();

  const h = clampPercent(headPercent);
  const t = clampPercent(tailPercent);

  const headPx = (h / 100) * areaHeight;
  const tailPx = (t / 100) * areaHeight;

  // Update bar heights (bars grow upward because parent uses align-items:flex-end)
  headBar.style.height = `${headPx}px`;
  tailBar.style.height = `${tailPx}px`;

  // Update percentage texts
  headPercentText.textContent = `${h.toFixed(2)}%`;
  tailPercentText.textContent = `${t.toFixed(2)}%`;

  // Keep percent text above the bar top, clamped inside the bars area
  placePercentText(headPercentText, headPx, areaHeight);
  placePercentText(tailPercentText, tailPx, areaHeight);
}

// --- Animation state: allow cancelling previous runs on new clicks ---
let animationToken = 0;

/**
 * Animate a single bar from start to target.
 * Mirrors the spirit of Tkinter's animate_bar(current, target, step, delay).
 *
 * IMPORTANT: We do NOT increment the token here. We capture the run token
 * passed by the orchestrator so both bars share the same token and don't
 * cancel each other.
 *
 * @param {number} startPercent - starting percent (e.g., 0)
 * @param {number} targetPercent - target percent (0..100)
 * @param {HTMLElement} barEl - the bar <div>
 * @param {HTMLElement} textEl - the percent text <div>
 * @param {number} step - percent increase per frame (similar to Tk step=5.0)
 * @param {number} delayMs - minimum delay between frames (like Tk delay=1)
 * @param {number} runToken - token shared by both bar animations
 * @returns {Promise<void>} resolves when animation completes
 */
function animateBar(startPercent, targetPercent, barEl, textEl, step = 5.0, delayMs = 1, runToken) {
  const areaHeight = getBarAreaHeightPx();
  const start = clampPercent(startPercent);
  const target = clampPercent(targetPercent);

  // Capture the shared token from the caller
  const myToken = runToken;

  // Draw a frame at a given percent
  const draw = (p) => {
    const px = (p / 100) * areaHeight;
    barEl.style.height = `${px}px`;
    textEl.textContent = `${p.toFixed(2)}%`;
    // Position text above bar top, clamped
    placePercentText(textEl, px, areaHeight);
  };

  // Immediate initial draw
  draw(start);

  return new Promise((resolve) => {
    let current = start;
    let lastTime = 0;

    const loop = (ts) => {
      // Cancel if a new animation started elsewhere
      if (myToken !== animationToken) {
        return resolve();
      }

      // Enforce minimal delay between frames (optional)
      if (lastTime === 0) lastTime = ts;
      const elapsed = ts - lastTime;
      if (elapsed < delayMs) {
        return requestAnimationFrame(loop);
      }
      lastTime = ts;

      // Increase by fixed step until target
      current = Math.min(current + step, target);
      draw(current);

      if (current < target) {
        requestAnimationFrame(loop);
      } else {
        // Final exact snap to target to avoid rounding drift
        draw(target);
        resolve();
      }
    };

    requestAnimationFrame(loop);
  });
}

/**
 * Animate both bars from 0 to their targets.
 * Returns a Promise that resolves after both finish.
 */
function animateBarsToTargets(headPercent, tailPercent, opts = { step: 5.0, delayMs: 1 }) {
  // Increment once for this run and share the token across both bars
  animationToken += 1;
  const runToken = animationToken;

  // Reset both to zero first (visual consistency)
  drawBarsInstant(0, 0);

  const headAnim = animateBar(0, headPercent, headBar, headPercentText, opts.step, opts.delayMs, runToken);
  const tailAnim = animateBar(0, tailPercent, tailBar, tailPercentText, opts.step, opts.delayMs, runToken);

  return Promise.all([headAnim, tailAnim]);
}

// --- Main handler (similar to start_simulation in Tkinter), now with animation ---
function startSimulation() {
  const raw = tossInput.value.trim();
  const num = Number(raw);

  if (!Number.isInteger(num) || num <= 0) {
    resultEl.textContent = 'Please enter a positive number.';
    // Reset bars and text to 0
    drawBarsInstant(0, 0);
    return;
  }

  const { heads, tails, headPercent, tailPercent } = coinTossSimulation(num);

  // Show only counts in result label (like your Python)
  resultEl.textContent = `Heads: ${heads} | Tails: ${tails}`;

  // Animate quickly, similar to your Tk settings step=5.0 delay=1
  animateBarsToTargets(headPercent, tailPercent, { step: 5.0, delayMs: 1 });
}

// --- Wire up events (button click & Enter key) ---
startBtn.addEventListener('click', startSimulation);

tossInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    startSimulation();
  }
});

// Optional: focus the input on load (like entry.focus() in Tkinter)
window.addEventListener('DOMContentLoaded', () => {
  tossInput.focus();
});
