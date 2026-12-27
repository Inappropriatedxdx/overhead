export const partName = (raw: string) =>
  raw.replace(/\((?:r|tm|c)\)/gi, ' ').split('@')[0]
    .replace(/^\s*\d+th gen /i, '')
    .replace(/\b(?:\d+-core|(?:six|eight|twelve|sixteen|quad|dual)-core)? ?processor\b/gi, ' ')
    .replace(/\bcpu\b/gi, ' ').replace(/\bwith radeon.*$/i, ' ')
    .replace(/\s+/g, ' ').trim()
