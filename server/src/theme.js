// Builds /theme.css from the colours chosen in Admin -> Appearance (light and dark mode separately)
const { getSettings } = require('./settings');
const toRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, w) => { const x = toRgb(a), y = toRgb(b); return toHex(x.map((v, i) => v * (1 - w) + y[i] * w)); };   // w = how much of b

function vars(t, dark) {
  return `--accent:${t.accent};--accent-dark:${dark ? mix(t.accent, '#ffffff', 0.2) : mix(t.accent, '#000000', 0.22)};--accent-soft:${mix(t.bg, t.accent, 0.14)};` +
    `--bg:${t.bg};--surface:${t.surface};--surface-2:${mix(t.bg, t.ink, 0.04)};--line:${mix(t.bg, t.ink, 0.1)};` +
    `--ink:${t.ink};--ink-2:${mix(t.ink, t.bg, 0.25)};--muted:${mix(t.ink, t.bg, 0.5)};`;
}
async function themeCss() {
  const { theme } = await getSettings();
  return `:root{${vars(theme.light, false)}}\n[data-theme="dark"]{${vars(theme.dark, true)}}\n`;
}
module.exports = { themeCss };
