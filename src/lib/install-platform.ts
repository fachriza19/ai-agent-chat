/** Which way of installing the app the browser offers. Pure, so it can be tested without a browser. */

/** iPhone and iPad. iPadOS asks for desktop sites as a Mac, which only its touch screen gives away. */
export function isIos(userAgent: string, maxTouchPoints: number) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1
}

/**
 * The browsers that open inside other apps have no Share menu with "Add to Home Screen",
 * so the page has to be opened in Safari first.
 */
export function isInAppBrowser(userAgent: string) {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Twitter|TikTok|musical_ly|Snapchat|LinkedInApp|GSA\//.test(userAgent)
}
