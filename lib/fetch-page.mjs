// Fetches a public web page safely. URLs here can come from the AI or from
// pages it read, so private and local network addresses are refused.
import https from "node:https";
import dns from "node:dns";
import net from "node:net";
import zlib from "node:zlib";

const MAX_BYTES = 4_000_000;
const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) blocked.addSubnet(ip, bits, "ipv4");

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  // Only global unicast IPv6 (2000::/3), minus ranges that can embed an IPv4 address.
  if (!net.isIPv6(ip)) return false;
  const first = parseInt(ip.split(":")[0] || "0", 16);
  return first >= 0x2000 && first <= 0x3fff && first !== 0x2002 && !/^2001:0{0,4}:/i.test(ip);
}

// Checked at connection time, so a name can't change its address after the check.
function safeLookup(host, options, cb) {
  dns.lookup(host, { ...options, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || !list.every((a) => isPublicAddress(a.address))) {
      return cb(new Error("address is not public"));
    }
    if (options.all) cb(null, list);
    else cb(null, list[0].address, list[0].family);
  });
}

export function checkUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("only https pages are allowed");
  if (url.username || url.password) throw new Error("address contains a login");
  if (url.port && url.port !== "443") throw new Error("unusual port");
  if (net.isIP(url.hostname.replace(/^\[|\]$/g, ""))) throw new Error("numeric address");
  return url;
}

function getOnce(url, signal) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      lookup: safeLookup, signal,
      headers: { "user-agent": "Mozilla/5.0 (compatible; approval-guides)", accept: "text/html,*/*", "accept-encoding": "gzip, br" },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.destroy();
        return resolve({ redirect: new URL(res.headers.location, url).href });
      }
      const enc = res.headers["content-encoding"];
      const body = enc === "gzip" ? res.pipe(zlib.createGunzip()) : enc === "br" ? res.pipe(zlib.createBrotliDecompress()) : res;
      const chunks = [];
      let size = 0;
      body.on("data", (c) => {
        size += c.length;
        if (size > MAX_BYTES) { req.destroy(); reject(new Error("page is too large")); }
        else chunks.push(c);
      });
      body.on("end", () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString("utf8") }));
      body.on("error", reject);
      res.on("error", reject);
    });
    req.on("error", reject);
  });
}

export async function fetchPage(raw, { timeout = 12_000 } = {}) {
  const signal = AbortSignal.timeout(timeout);
  let url = checkUrl(raw);
  for (let i = 0; i < 5; i++) {
    const r = await getOnce(url, signal);
    if (!r.redirect) {
      if (r.status !== 200) throw new Error(`page returned ${r.status}`);
      return r.text;
    }
    url = checkUrl(r.redirect);
  }
  throw new Error("too many redirects");
}
