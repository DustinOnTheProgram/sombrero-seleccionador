const { DATABASE_URL } = require("./config");
const db = DATABASE_URL
  ? new (require("pg").Pool)({ connectionString: DATABASE_URL })
  : new (require("@electric-sql/pglite").PGlite)(
      process.env.NODE_ENV === "test" ? undefined : "./.local-db",
    );
const query = async (sql, args = []) => (await db.query(sql, args)).rows;
const categories = [
  "Peluches",
  "Figuras de acción",
  "Muñecas",
  "Juguetes educativos",
  "Vehículos",
  "Juegos de mesa",
  "Juguetes para bebés",
  "Otros juguetes",
];
const products = [
  "Osito Canela",
  "Robot Astro",
  "Muñeca Sofía",
  "Castillo de bloques",
  "Auto clásico",
  "Tres en raya",
  "Aros arcoíris",
  "Balón de básquet",
  "Dino Kiwi",
].map((name, i) => ({
  id: String(i),
  name,
  category: categories[i % 8],
  age: [3, 5, 4, 3, 4, 6, 1, 6, 3][i],
  price: [24.99, 32, 25, 19, 15, 12, 14, 10, 22][i],
  sale: i === 0 ? 19.99 : 0,
  available: i !== 7,
  featured: [0, 1, 3, 4].includes(i),
  description: [
    "Un compañero suave con lazo rojo para tardes de cuentos.",
    "Explora planetas imaginarios con este robot retro.",
    "Vestido de encaje y rizos para inventar historias.",
    "Crea torres y combina formas y colores.",
    "Un pequeño clásico rojo para carreras en casa.",
    "Alinea tres fichas en el tablero de madera.",
    "Ordena los aros por tamaño y color.",
    "Practica tus primeros lanzamientos.",
    "Un dinosaurio de peluche con cresta amarilla.",
  ][i],
  photos: ["/" + i + ".webp"],
}));
async function init() {
  await query(
    "CREATE TABLE IF NOT EXISTS store(id integer primary key, version integer default 1, data jsonb not null)",
  );
  await query(
    "INSERT INTO store(id,data) VALUES(1,$1) ON CONFLICT DO NOTHING",
    [
      JSON.stringify({
        categories,
        products,
        banners: [0, 4, 8].map((i) => ({
          title: products[i].name,
          photos: products[i].photos,
        })),
        info: {
          demo: true,
          address: "",
          hours: "",
          phone: "",
          instagram: "",
          facebook: "",
        },
      }),
    ],
  );
  await query(
    "CREATE TABLE IF NOT EXISTS photos(id uuid primary key, body bytea not null, created timestamptz default now())",
  );
  await query(
    "CREATE TABLE IF NOT EXISTS visits(id uuid primary key, latitude numeric(5,2), longitude numeric(5,2), accuracy integer, recorded timestamptz default now(), consent text not null)",
  );
  // Migrate the original rounded fields once, preserving legacy consent records.
  const legacy = await query(
    "SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='visits' AND column_name='latitude' AND data_type='numeric'",
  );
  if (legacy.length)
    await query(
      "ALTER TABLE visits ALTER COLUMN latitude TYPE double precision, ALTER COLUMN longitude TYPE double precision, ALTER COLUMN accuracy TYPE double precision",
    );
  await query("CREATE INDEX IF NOT EXISTS recent ON visits(recorded)");
  await purge();
}
async function purge() {
  await query("DELETE FROM visits WHERE recorded<=now()-interval '30 days'");
  await query(
    "DELETE FROM photos WHERE created<now()-interval '24 hours' AND NOT EXISTS (SELECT FROM store WHERE strpos(data::text,photos.id::text)>0)",
  );
}
const read = async () =>
  (await query("SELECT version,data FROM store WHERE id=1"))[0];
module.exports = { db, query, read, init, purge };
