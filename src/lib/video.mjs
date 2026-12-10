export const youtubeIdPattern = /^[A-Za-z0-9_-]{11}$/;

export function youtubeWatchUrl(id, seconds) {
  const url = new URL("https://www.youtube.com/watch");
  url.searchParams.set("v", id);
  if (seconds !== undefined) url.searchParams.set("t", String(seconds));
  return url.href;
}

export function timestampSeconds(stamp) {
  if (!/^\d+(?::[0-5]\d){1,2}$/.test(stamp)) return undefined;
  const seconds = stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}
