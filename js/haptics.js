// Petits retours sous le doigt. Android : vibration. iPhone : pas de vibration sur le web, on tente le léger « clic » des interrupteurs natifs.
const KEY = 'caliskills.haptics';
const FEEL = { tick: 6, tap: 10, snap: 16, goal: [10, 45, 14], done: 18, master: [18, 50, 30] };
export const hapticsOn = () => localStorage.getItem(KEY) !== '0';
export const setHaptics = on => { localStorage.setItem(KEY, on ? '1' : '0'); if (on) haptic('tap'); };
let sw = null;
function iosClick() {
  if (!('switch' in HTMLInputElement.prototype)) return;
  if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; sw.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.append(sw); }
  sw.click();
}
export function haptic(kind = 'tap') {
  if (!hapticsOn()) return;
  try { navigator.vibrate ? navigator.vibrate(FEEL[kind]) : iosClick(); } catch (e) { /* sans effet */ }
}
