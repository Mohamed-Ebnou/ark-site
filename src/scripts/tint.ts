/** Browsers on Android, and older ones on the iPhone, paint their own bar in this colour. It follows what is on screen. */
const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
export const tint = (colour: string) => { for (const bar of bars) if (bar.content !== colour) bar.content = colour; };

/** Safari on an iPhone goes on showing the colour of a layer that filled the screen in its strips, behind the clock and under
    its bar, after that layer has gone. It looks again only when another one comes: so one does, for a moment, unseen. */
export const refresh = () => {
  if (!document.documentElement.classList.contains('under')) return;
  const pane = document.createElement('i');
  pane.className = 'pane';
  document.body.append(pane);
  setTimeout(() => pane.remove(), 100);
};
