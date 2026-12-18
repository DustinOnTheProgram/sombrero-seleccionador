const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { origin } = require("./config");
const { read, query } = require("./model");
const { csrf, auth } = require("./middleware");
const { visit, upload, save } = require("./controllers");
const router = express.Router();
const limit = (n, skipSuccessfulRequests = false) =>
  rateLimit({ windowMs: 60000, limit: n, skipSuccessfulRequests });
router.use(csrf, express.json({ limit: "32kb" }));
router.get("/api/catalog", limit(120), async (req, res) =>
  res.json(await read()),
);
router.post("/api/location", limit(10), visit);
router.get("/photo/:id", async (req, res) => {
  const [row] = await query("SELECT body FROM photos WHERE id::text=$1", [
    req.params.id,
  ]);
  if (!row) return res.sendStatus(404);
  res
    .type("webp")
    .set("Cache-Control", "public,max-age=86400")
    .send(Buffer.from(row.body));
});
router.get("/robots.txt", (req, res) =>
  res
    .type("text")
    .send(
      "User-agent: *\nDisallow: /admin\nSitemap: " + origin + "/sitemap.xml",
    ),
);
router.get("/sitemap.xml", (req, res) =>
  res
    .type("xml")
    .send(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
        origin +
        "/</loc></url><url><loc>" +
        origin +
        "/privacidad.html</loc></url></urlset>",
    ),
);
router.use(
  "/admin",
  limit(10, true),
  auth,
  limit(180),
  express.static("admin"),
);
router.post("/admin/save", save);
router.post(
  "/admin/upload",
  express.raw({ type: "image/*", limit: "4mb" }),
  upload,
);
router.get("/admin/visits", async (req, res) =>
  res.json(
    await query(
      "SELECT * FROM visits WHERE recorded>now()-interval '30 days' ORDER BY recorded DESC",
    ),
  ),
);
router.delete("/admin/visits/:id", async (req, res) => {
  await query("DELETE FROM visits WHERE id::text=$1", [req.params.id]);
  res.sendStatus(204);
});
module.exports = router;
