/**
 * In-app messages instead of the browser's own alert box.
 *
 * About forty screens call alert(). The browser box says "nessahub.com says…",
 * freezes the page and looks like an error even when something worked, so alert()
 * is replaced once here. It no longer waits for an answer, which no caller needs;
 * confirm() still does and is left alone.
 */
const BAD = /could not|couldn't|cannot|can't|fail|error|not sent|not found|not supported|invalid|must |please |too large|unable|wrong|expired/i;

let box = null;

export function notice(message) {
  const text = String(message ?? '').trim();
  if (!text) return;
  if (!box || !box.isConnected) {
    box = document.createElement('div');
    box.className = 'nh-notices';
    document.body.appendChild(box);
  }
  const bad = BAD.test(text);
  const item = document.createElement('div');
  item.className = `nh-notice${bad ? ' nh-notice-bad' : ''}`;
  item.setAttribute('role', bad ? 'alert' : 'status');
  const words = document.createElement('span');
  words.textContent = text;
  const close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close message');
  close.textContent = '\u00d7';
  close.onclick = () => item.remove();
  item.append(words, close);
  box.appendChild(item);
  while (box.children.length > 3) box.firstChild.remove();
  // Long enough to read; problems stay longer, and it waits under the pointer.
  let timer;
  const start = () => { timer = setTimeout(() => item.remove(), Math.max(bad ? 8000 : 4500, text.length * 70)); };
  item.onmouseenter = () => clearTimeout(timer);
  item.onmouseleave = start;
  start();
}

export function installNotices() { window.alert = notice; }
