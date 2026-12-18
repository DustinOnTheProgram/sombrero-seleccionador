const { query, read } = require("./model");
const { edit, check } = require("./service");
const sharp = require("sharp");
exports.save = async (req, res) => {
  const { version, data } = await read();
  if (version !== req.body.version) return res.sendStatus(409);
  await edit(data, req.body);
  const rows = await query(
    "UPDATE store SET data=$1,version=version+1 WHERE version=$2 RETURNING version",
    [JSON.stringify(data), version],
  );
  res.sendStatus(rows.length ? 200 : 409);
};
exports.upload = async (req, res) => {
  check(Buffer.isBuffer(req.body));
  const img = sharp(req.body, { limitInputPixels: 16000000 });
  const meta = await img.metadata().catch(() => null);
  check(
    meta &&
      ["jpeg", "png", "webp"].includes(meta.format) &&
      req.is("image/" + meta.format) &&
      !meta.pages,
  );
  const body = await img
    .rotate()
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer();
  const id = crypto.randomUUID();
  await query("INSERT INTO photos(id,body) VALUES($1,$2)", [id, body]);
  res.json("/photo/" + id);
};
exports.visit = async (req, res) => {
  const { id, latitude, longitude, accuracy, consent } = req.body || {};
  check(
    typeof id === "string" &&
      /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(id) &&
      consent === true &&
      req.body.version === 2 &&
      [latitude, longitude, accuracy].every(Number.isFinite) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180 &&
      accuracy >= 0 &&
      accuracy <= 50000000,
  );
  await query(
    "INSERT INTO visits(id,latitude,longitude,accuracy,consent) VALUES($1,$2,$3,$4,'Aceptado v2 · alta precisión') ON CONFLICT (id) DO UPDATE SET latitude=EXCLUDED.latitude, longitude=EXCLUDED.longitude, accuracy=EXCLUDED.accuracy, recorded=EXCLUDED.recorded, consent=EXCLUDED.consent",
    [id, latitude, longitude, accuracy],
  );
  res.sendStatus(204);
};
