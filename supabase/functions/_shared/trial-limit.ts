// trial-limit (2026-12-28 draft): which bucket an unauthenticated
// trial-chat request counts against.
//
// The per-IP limit used to key on the FIRST x-forwarded-for entry.
// That is the client-supplied end of the chain: a caller can send
// "X-Forwarded-For: 1.2.3.4" and rotate it per request, so the
// 3/day gate bounded nothing. The LAST entry is the one the
// platform proxy appends (the address it actually saw); if the
// gateway overwrites the header instead of appending, last ==
// only == real either way. Safe under both behaviours.
//
// IPv6 is bucketed to its /64: a single allocation typically owns
// the whole /64, so per-address keying would hand one caller
// 2^64 fresh buckets. Anything unparseable lands in one shared
// "unknown" bucket (3/day total) rather than a fresh bucket per
// request -- fail closed.

function parseIpv4(s: string): string | null {
  const parts = s.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    octets.push(n);
  }
  return octets.join(".");
}

function parseIpv6Bucket(s: string): string | null {
  // Strip zone id (fe80::1%eth0).
  const addr = s.split("%")[0];
  // IPv4-mapped/embedded tail: ::ffff:1.2.3.4 -> bucket as IPv4.
  const lastColon = addr.lastIndexOf(":");
  if (lastColon >= 0 && addr.slice(lastColon + 1).includes(".")) {
    const v4 = parseIpv4(addr.slice(lastColon + 1));
    if (!v4) return null;
    const head = addr.slice(0, lastColon);
    if (head === "::ffff" || head === "0:0:0:0:0:ffff") return v4;
    // Other embedded forms: fall through with the tail expanded
    // to two hextets so the /64 prefix is still computed.
    const o = v4.split(".").map(Number);
    const hi = ((o[0] << 8) | o[1]).toString(16);
    const lo = ((o[2] << 8) | o[3]).toString(16);
    return parseIpv6Bucket(`${head}:${hi}:${lo}`);
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const headGroups = halves[0] ? halves[0].split(":") : [];
  const tailGroups = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (halves.length === 1 && headGroups.length !== 8) return null;
  if (headGroups.length + tailGroups.length > 8) return null;
  const groups = [
    ...headGroups,
    ...Array(8 - headGroups.length - tailGroups.length).fill("0"),
    ...tailGroups,
  ];
  const norm: string[] = [];
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    norm.push(parseInt(g, 16).toString(16).padStart(4, "0"));
  }
  return `${norm.slice(0, 4).join(":")}::/64`;
}

export function clientIpBucket(xForwardedFor: string | null): string {
  if (!xForwardedFor) return "unknown";
  const entries = xForwardedFor.split(",").map((e) => e.trim()).filter(Boolean);
  if (!entries.length) return "unknown";
  let last = entries[entries.length - 1];
  // [v6]:port or [v6]
  if (last.startsWith("[")) {
    const close = last.indexOf("]");
    if (close < 0) return "unknown";
    last = last.slice(1, close);
  } else if ((last.match(/:/g) || []).length === 1) {
    // v4:port
    last = last.split(":")[0];
  }
  return parseIpv4(last) ?? parseIpv6Bucket(last) ?? "unknown";
}
