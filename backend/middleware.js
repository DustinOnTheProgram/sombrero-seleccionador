const { ADMIN_HASH } = require("./config");
const { timingSafeEqual, createHash, scrypt } = require("crypto");
let cached;
async function auth(req, res, next) {
  res.set("Cache-Control", "no-store");
  if (!ADMIN_HASH) return res.sendStatus(503);
  const token = req.get("authorization") || "";
  const digest = createHash("sha256").update(token).digest();
  if (cached && timingSafeEqual(cached, digest)) return next();
  const value = Buffer.from(token.slice(6), "base64").toString();
  if (token.startsWith("Basic ") && value.startsWith("admin:")) {
    const [salt, key] = ADMIN_HASH.split(".");
    const derived = await require("util").promisify(scrypt)(
      value.slice(6),
      salt,
      64,
      { N: 131072, maxmem: 256 * 1024 * 1024 },
    );
    if (
      key?.length === 128 &&
      timingSafeEqual(Buffer.from(key), Buffer.from(derived.toString("hex")))
    ) {
      cached = digest;
      return next();
    }
  }
  res
    .set("WWW-Authenticate", 'Basic realm="KidStore", charset="UTF-8"')
    .sendStatus(401);
}
function csrf(req, res, next) {
  if (
    !["GET", "HEAD"].includes(req.method) &&
    (req.get("X-KidStore") !== "1" ||
      ["cross-site", "same-site"].includes(req.get("sec-fetch-site")))
  )
    return res.sendStatus(403);
  next();
}
module.exports = { auth, csrf };
