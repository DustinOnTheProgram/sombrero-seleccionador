const test = require("node:test"),
  assert = require("node:assert/strict");
const crypto = require("crypto");
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "";
const password = crypto.randomUUID();
process.env.ADMIN_HASH =
  "test." +
  crypto
    .scryptSync(password, "test", 64, { N: 131072, maxmem: 256 * 1024 * 1024 })
    .toString("hex");
const app = require("../server"),
  { db, init, purge, query } = require("../backend/model");
test("KidStore", async (t) => {
  await init();
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    await db.close();
  });
  const url = "http://127.0.0.1:" + server.address().port;
  const headers = {
    "X-KidStore": "1",
    "Content-Type": "application/json",
    Authorization:
      "Basic " + Buffer.from("admin:" + password).toString("base64"),
  };
  const post = (path, obj) =>
    fetch(url + path, { method: "POST", headers, body: JSON.stringify(obj) });
  await t.test("autenticación, CSRF y validación", async () => {
    assert.equal((await fetch(url + "/admin/visits")).status, 401);
    assert.equal(
      (await fetch(url + "/admin/save", { method: "POST" })).status,
      403,
    );
    assert.equal(
      (
        await post("/admin/save", {
          kind: "products",
          version: 1,
          index: 0,
          item: { photos: [] },
        })
      ).status,
      400,
    );
  });
  await t.test("consentimiento, precisión, duplicados y purga", async () => {
    const v = {
      id: crypto.randomUUID(),
      latitude: -0.12345,
      longitude: -78.456,
      accuracy: 4.25,
      version: 2,
    };
    assert.equal((await post("/api/location", v)).status, 400);
    v.consent = true;
    for (let i = 0; i < 2; i++)
      assert.equal((await post("/api/location", v)).status, 204);
    const rows = await (await fetch(url + "/admin/visits", { headers })).json();
    assert.equal(rows.length, 1);
    assert.equal(+rows[0].latitude, v.latitude);
    assert.equal(rows[0].accuracy, v.accuracy);
    await query("UPDATE visits SET recorded=now()-interval '31 days'");
    await purge();
    assert.equal((await query("SELECT * FROM visits")).length, 0);
  });
  await t.test("carga y edición", async () => {
    for (const body of ["bad", require("fs").readFileSync("public/0.webp")]) {
      const res = await fetch(url + "/admin/upload", {
        method: "POST",
        headers: { ...headers, "Content-Type": "image/webp" },
        body,
      });
      if (body === "bad") assert.equal(res.status, 400);
      else {
        assert.equal(res.status, 200);
        assert.equal((await fetch(url + (await res.json()))).status, 200);
      }
    }
    const edit = {
      kind: "categories",
      index: -1,
      version: 1,
      item: { name: "Prueba" },
    };
    assert.equal((await post("/admin/save", edit)).status, 200);
    assert.equal((await post("/admin/save", edit)).status, 409);
  });
  await t.test("productos y persistencia del catálogo", async () => {
    const catalog = async () =>
      (await (await fetch(url + "/api/catalog")).json()).data.products;
    const item = { ...(await catalog())[0], name: "Prueba", sale: 0 };
    for (const [version, index, remove] of [
      [2, -1, false],
      [3, 0, false],
      [4, 0, true],
    ]) {
      item.price = version;
      assert.equal(
        (
          await post("/admin/save", {
            version,
            index,
            kind: "products",
            item,
            remove,
          })
        ).status,
        200,
      );
      assert.equal((await catalog())[0].price, remove ? 24.99 : version);
    }
  });
  if (process.env.UI_TEST)
    await t.test("Edge", async () => {
      const browser = await require("playwright").chromium.launch({
        channel: "msedge",
      });
      try {
        const page = await browser.newPage({
          httpCredentials: { username: "admin", password },
          permissions: ["geolocation"],
          geolocation: { latitude: 1.23456, longitude: 3.45678 },
        });
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
        await page.goto(url);
        await page.waitForSelector("#grid section");
        for (const width of [360, 768, 1440]) {
          await page.setViewportSize({ width, height: 850 });
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth),
            width,
          );
        }
        assert.equal(await page.isVisible("#locationPrompt"), true);
        assert.equal(
          await page.locator("#locationPrompt").evaluate(
            (el) => getComputedStyle(el, "::backdrop").backdropFilter,
          ),
          "blur(10px)",
        );
        await page.mouse.click(5, 5);
        assert.equal(await page.isVisible("#locationPrompt"), false);
        assert.equal((await query("SELECT * FROM visits")).length, 0);
        assert.match(
          await page.innerText("#details"),
          /García Moreno y Chile.*10:00 a. m. a 7:00 p. m.*ficticio \+593 012 345 678/,
        );
        assert.doesNotMatch(
          await page.innerText("#details"),
          /Datos de demostración/,
        );
        await page.fill("#search", "sofia");
        assert.equal(await page.locator("#grid section").count(), 1);
        await page.click("#grid button");
        assert.equal(await page.locator("#grid .wa, #product .wa").count(), 0);
        await page.keyboard.press("Escape");
        await page.reload();
        await page.click("#geo");
        assert.equal(await page.isVisible("#locationPrompt"), false);
        await page
          .locator("#notice")
          .filter({ hasText: "Código de tu visita" })
          .waitFor({ state: "attached" });
        assert.equal(await page.isVisible("#notice"), false);
        await page.click("#openGeo");
        await page.waitForSelector("text=Código de tu visita");
        await page.keyboard.press("Escape");
        assert.equal(
          (await query("SELECT latitude FROM visits"))[0].latitude,
          1.23456,
        );
        await page.reload();
        await page.waitForSelector("#grid section");
        assert.equal(await page.isVisible("#locationPrompt"), true);
        await page
          .context()
          .setGeolocation({ latitude: 2.34567, longitude: 3.45678 });
        assert.equal(
          (await query("SELECT latitude FROM visits"))[0].latitude,
          1.23456,
        );
        await page.click("#geo");
        assert.equal(await page.isVisible("#locationPrompt"), false);
        await page
          .locator("#notice")
          .filter({ hasText: "Código de tu visita" })
          .waitFor({ state: "attached" });
        assert.equal(await page.isVisible("#notice"), false);
        await page.click("#openGeo");
        await page.waitForSelector("text=Código de tu visita");
        await page.keyboard.press("Escape");
        assert.equal(
          (await query("SELECT latitude FROM visits"))[0].latitude,
          2.34567,
        );
        assert.equal((await query("SELECT * FROM visits")).length, 1);
        await page.goto(url + "/admin/");
        await page.click("text=Estadísticas geográficas");
        await page.waitForSelector("#map");
        page.on("dialog", (d) => d.accept());
        await page.click("text=Eliminar");
        await page.waitForSelector("text=0 visitas");
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    });
});
