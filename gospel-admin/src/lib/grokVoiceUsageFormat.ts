/** Shared with Admin → Grok voice codes. Listen omits the estimate suffix. */

export function formatGrokVoiceMinutes(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function formatGrokVoiceDollars(value: number): string {
  return `$${value.toFixed(2)}`
}

export function formatGrokVoiceUsageCompact(minutes: number, dollars: number): string {
  return `${formatGrokVoiceMinutes(minutes)} min · ${formatGrokVoiceDollars(dollars)}`
}
