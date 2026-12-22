export function stringToBoolean(s: string | undefined, defaultValue: boolean): boolean {
  if (s === undefined) {
    return defaultValue;
  }
  if (s === 'true') {
    return true;
  }
  if (s === 'false') {
    return false;
  }
  const parsed = parseInt(s);
  return Number.isInteger(parsed) ? parsed > 0 : defaultValue;
}
