require("dotenv").config({ quiet: true });
const prod = process.env.NODE_ENV === "production" || !!process.env.RENDER;
const { DATABASE_URL, SITE_URL, RENDER_EXTERNAL_URL, PORT } = process.env;
let ADMIN_HASH = process.env.ADMIN_HASH;
if (!ADMIN_HASH && process.env.ADMIN_PASSWORD?.length >= 24) {
  const crypto = require("node:crypto");
  const salt = crypto.randomBytes(16).toString("hex");
  ADMIN_HASH =
    salt +
    "." +
    crypto
      .scryptSync(process.env.ADMIN_PASSWORD, salt, 64, {
        N: 131072,
        maxmem: 256 * 1024 * 1024,
      })
      .toString("hex");
  delete process.env.ADMIN_PASSWORD;
}
if (prod && (!DATABASE_URL || !ADMIN_HASH))
  throw Error("Configura DATABASE_URL y ADMIN_HASH");
module.exports = {
  prod,
  DATABASE_URL,
  ADMIN_HASH,
  port: PORT || 3000,
  origin: new URL(
    SITE_URL || RENDER_EXTERNAL_URL || "http://localhost:" + (PORT || 3000),
  ).origin,
};
