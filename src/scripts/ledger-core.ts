/** How many of these addresses belong to somebody else. Only what travels over the web counts: not data: and blob:, and
    not the files a visitor's own browser extensions slip into every page (chrome-extension:, safari-web-extension:). */
export const others = (addresses: string[], origin: string) => addresses.filter((address) => {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return /^https?:$/.test(url.protocol) && url.origin !== origin;
}).length;
