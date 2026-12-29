// The small count on the first screen: requests from this page to other companies, kept from the browser's own record.
import { others } from './ledger-core';

export function startLedger() {
  const count = document.querySelector('[data-third-party]');
  if (!count) return;
  const render = () => {
    const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
    count.textContent = String(others(entries.map((e) => e.name), location.origin));
  };
  render();
  try {
    new PerformanceObserver(render).observe({ type: 'resource', buffered: true });
  } catch {
    setInterval(render, 4000);
  }
}
