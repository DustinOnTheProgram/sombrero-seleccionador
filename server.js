const { port, prod } = require("./backend/config");
const { init, purge } = require("./backend/model");
const express = require("express");
const app = express();
if (process.env.RENDER) app.set("trust proxy", 1);
app.use(
  require("helmet")({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:", "https://tile.openstreetmap.org"],
        "upgrade-insecure-requests": prod ? [] : null,
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }),
);
app.use(require("./backend/routes"));
app.use("/fonts", express.static("node_modules/@fontsource/nunito/files"));
app.use("/leaflet", express.static("node_modules/leaflet/dist"));
app.use(express.static("public"));
app.use((err, req, res, next) =>
  res.sendStatus([400, 413, 415].includes(err.status) ? err.status : 500),
);
if (require.main === module)
  init()
    .then(() => {
      setInterval(
        () => purge().catch(() => console.error("Error de limpieza")),
        3600000,
      ).unref();
      app.listen(port, prod ? "0.0.0.0" : "127.0.0.1", () =>
        console.log("KidStore en puerto " + port),
      );
    })
    .catch(() => {
      console.error("No se pudo iniciar PostgreSQL");
      process.exit(1);
    });
module.exports = app;
