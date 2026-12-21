'use strict';
// Only the visible location field uses this projection. Authority always comes from WebContents.
function displayURL(raw) {
 if (!raw || raw === 'about:blank') return raw;
 try {
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
  u.username = '';
  u.password = '';
  return u.href;
 } catch { return ''; }
}
module.exports = { displayURL };
