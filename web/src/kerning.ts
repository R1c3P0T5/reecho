const longRun = /[!-\u024f]{200}/

/** Chromium lays out a long run of kerned letters in quadratic time, so 64 KiB would stall the page. */
export const kerningFor = (text: string) =>
  longRun.test(text) ? "[font-kerning:none]" : undefined
