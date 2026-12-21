import providers from "./providers.json" with { type: "json" };
export { providers };
export const defaultProvider = Object.keys(providers)[0];
export function promptFor(provider) {
  return (
    "Search " +
    (Object.hasOwn(providers, provider)
      ? providers[provider]
      : providers[defaultProvider]
    ).name +
    " or type a URL"
  );
}
export function direct(value) {
  const q = value.trim();
  if (!q || q.length > 2048 || /[\x00-\x1f\\]/.test(value)) return "";
  const absolute = /^https?:\/\/[^/]/i.test(q);
  const local = /^(?:localhost|127(?:\.\d+){3}|\[::1\])(?=[:/?#]|$)/i.test(q);
  const host = q.split(/[/?#]/, 1)[0];
  if (
    !absolute &&
    (!/^(?:localhost|\[[\da-f:.]+\]|[\p{L}\p{N}.-]+\.[\p{L}\p{N}-]+)(?::\d{1,5})?$/iu.test(
      host,
    ) ||
      host.startsWith("."))
  )
    return "";
  try {
    const u = new URL(absolute ? q : (local ? "http://" : "https://") + q);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.hostname.includes("..") ||
      u.password ||
      u.username ||
      u.href.length > 2048
    )
      return "";
    return u.href;
  } catch {
    return "";
  }
}
export function addressTarget(value, { searchEngine }) {
  const q = value.trim();
  if (!q || q.length > 2048 || /[\x00-\x1f\x7f]/.test(value)) return "";
  const url = direct(q);
  if (url) return url;
  if (/^[^\s]*\.\.[^\s]*$|^[\w.-]+:\d|^[\w.-]+[?#].+=/.test(q)) return "";
  // Never turn rejected navigation, credentials or common local commands into a search.
  if (
    /^(?:[a-z][\w+.-]*:|[~/\\]|\.\.?\/|\[|localhost\b|\d+(?:\.\d+){3}\b|[$#>]|(?:sudo|su|cd|ls|cat|rm|cp|mv|chmod|chown|mkdir|touch|echo|export|env|curl|wget|bash|sh|zsh|ssh|scp|git|npm|npx|node|python\d*|pip\d*|apt|docker|systemctl|powershell|cmd)(?:\s|$))/i.test(
      q,
    ) ||
    /\\|@|:\/\/|&&|\|\||\$\(|\b(?:bearer|password|passwd|token|api[_-]?key|secret|authorization|cookie)\s*[:= ]|^[\w.-]+\/\S|^[\w.-]+:\d|^[\w.-]+\.[\w-]+\s|^[\w-]+=.{5,}/i.test(
      q,
    )
  )
    return "";
  const provider =
    providers[
      Object.hasOwn(providers, searchEngine) ? searchEngine : defaultProvider
    ];
  const target = new URL(provider.base);
  target.searchParams.set(provider.parameter, q);
  return target.href.length <= 2048 ? target.href : "";
}

// Typed shell input only. Never used by the page navigation or SDK boundary.
export function shellTarget(value, settings) {
  return /^bowl:\/\/(?:settings(?:\/(?:profile|passwords|privacy|performance|appearance|search|default|startup|languages|downloads|accessibility|system|developer|terminal|automation|extensions|reset|about))?|history|bookmarks|downloads|help|about|extensions|newtab)$/.test(
    value.trim(),
  )
    ? value.trim()
    : addressTarget(value, settings);
}
