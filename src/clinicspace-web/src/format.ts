// Start and end times come from the API as UK local time with no time zone, e.g.
// "2030-03-04T09:00:00". The browser reads that as its own local time and prints it
// back unchanged, so the wall-clock time is always what the requester typed.
const localFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatLocal(value: string): string {
  return localFormat.format(new Date(value))
}

// Audit times (…Utc) end in "Z". Show them in UK time.
const utcFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/London',
})

export function formatUtc(value: string): string {
  return utcFormat.format(new Date(value))
}
