require("dotenv").config({ quiet: true });
const prod = process.env.NODE_ENV === "production" || !!process.env.RENDER;
const { DATABASE_URL, ADMIN_HASH, SITE_URL, RENDER_EXTERNAL_URL, PORT } =
  process.env;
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
