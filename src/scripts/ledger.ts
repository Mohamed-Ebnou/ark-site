import { classify, formatBytes, type Entry } from './ledger-core';

/** Keeps the page's record in step with what the browser really fetched: the count of requests to other companies in the
    hero, and the figures and the list in 10 Proof. */
export function startLedger() {
  const lang = document.documentElement.lang;
  const all = (sel: string) => document.querySelectorAll<HTMLElement>(sel);
  const list = document.querySelector<HTMLDetailsElement>('details[data-record]');
  const cell = (text: string) => Object.assign(document.createElement('span'), { textContent: text });
  const render = () => {
    const entries = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ] as unknown as Entry[];
    const { rows, thirdParty, bytes } = classify(entries, location.origin);
    all('[data-third-party]').forEach((el) => (el.textContent = String(thirdParty)));
    all('[data-bytes]').forEach((el) => (el.textContent = formatBytes(bytes, lang)));
    // The list is only written while it is open.
    if (list?.open) list.querySelector('[data-rows]')!.replaceChildren(...rows.map((r) => {
      const li = document.createElement('li');
      li.append(cell(r.path), cell(formatBytes(r.bytes, lang)));
      return li;
    }));
  };
  all('[data-record]').forEach((el) => (el.hidden = false)); // without this script there is no record to show
  list?.addEventListener('toggle', render);
  render();
  try {
    new PerformanceObserver(render).observe({ type: 'resource', buffered: true });
  } catch {
    setInterval(render, 4000);
  }
}
