const section = document.querySelector("section"),
  dialog = document.querySelector("dialog");
const titles = {
  products: "Productos",
  categories: "Categorías",
  banners: "Banners",
  info: "Tienda",
  visits: "Estadísticas geográficas",
};
const labels = {
  name: "Nombre",
  category: "Categoría",
  age: "Edad mínima",
  price: "Precio USD",
  sale: "Oferta USD (0 sin descuento)",
  description: "Descripción",
  available: "Disponible",
  featured: "Destacado",
  title: "Título",
  demo: "Mostrar aviso de demostración",
  address: "Dirección",
  hours: "Horario",
  phone: "WhatsApp con código de país, solo dígitos",
  instagram: "Instagram https://",
  facebook: "Facebook https://",
};
let data,
  version,
  map,
  sequence = 0;
function el(root, tag, text, click) {
  const node = document.createElement(tag);
  root.append(node);
  if (text != null) node.textContent = text;
  if (click) {
    node.type = "button";
    node.onclick = click;
  }
  return node;
}
async function request(url, method = "GET", body) {
  const res = await fetch("/admin/" + url, {
    method,
    body,
    headers: {
      "X-KidStore": "1",
      "Content-Type": body instanceof File ? body.type : "application/json",
    },
  });
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Hubo cambios. Actualiza la página."
        : "Verifica los datos, fotos y conexión.",
    );
  return res;
}
async function save(kind, index, item, remove = false) {
  await request(
    "save",
    "POST",
    JSON.stringify({ kind, index, item, remove, version }),
  );
  dialog.close();
  await show(kind);
}
function edit(kind, index) {
  const old = data[kind][index];
  const item =
    kind === "info"
      ? data.info
      : kind === "categories"
        ? { name: old || "" }
        : old ||
          (kind === "banners"
            ? { title: "", photos: [] }
            : {
                name: "",
                category: data.categories[0] || "",
                age: 3,
                price: 1,
                sale: 0,
                description: "",
                available: true,
                featured: false,
                photos: [],
              });
  dialog.replaceChildren();
  el(dialog, "button", "Cerrar", () => dialog.close());
  const form = el(dialog, "form"),
    fields = {};
  for (const [key, value] of Object.entries(item)) {
    if (!labels[key]) continue;
    const label = el(form, "label", labels[key]);
    const input = (fields[key] = el(
      label,
      key === "category"
        ? "select"
        : key === "description"
          ? "textarea"
          : "input",
    ));
    if (key === "category")
      for (const c of data.categories) el(input, "option", c);
    if (typeof value === "boolean") {
      input.type = "checkbox";
      input.checked = value;
      continue;
    }
    input.required = kind !== "info";
    if (typeof value === "number") {
      input.type = "number";
      input.min = key === "price" ? "0.01" : "0";
      input.step = key === "age" ? 1 : 0.01;
      if (key === "age") input.max = 18;
    }
    if (key === "phone") input.pattern = "[1-9][0-9]{7,14}";
    if (["instagram", "facebook"].includes(key)) input.type = "url";
    input.value = value;
  }
  let files;
  if (item.photos) {
    const label = el(
      form,
      "label",
      "Reemplazar fotos (primera principal, máximo 4 MB por foto)",
    );
    files = el(label, "input");
    files.type = "file";
    files.multiple = kind === "products";
    files.required = !item.photos.length;
    files.accept = "image/jpeg,image/png,image/webp";
  }
  const submit = el(form, "button", "Guardar");
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      const result = {};
      for (const [k, v] of Object.entries(fields))
        result[k] =
          v.type === "checkbox"
            ? v.checked
            : v.type === "number"
              ? v.valueAsNumber
              : v.value.trim();
      if (result.sale >= result.price)
        throw Error("La oferta debe ser menor al precio.");
      if (files) {
        result.photos = item.photos;
        if (files.files.length) {
          if (
            files.files.length > 5 ||
            Array.from(files.files).some(
              (f) =>
                f.size > 4194304 || !files.accept.split(",").includes(f.type),
            )
          )
            throw Error("Usa hasta 5 fotos JPG, PNG o WebP de hasta 4 MB.");
          result.photos = [];
          for (const f of files.files)
            result.photos.push(
              await (await request("upload", "POST", f)).json(),
            );
        }
      }
      await save(kind, index, result);
    } catch (err) {
      alert(err.message);
    } finally {
      submit.disabled = false;
    }
  };
  dialog.showModal();
}
async function show(kind) {
  const turn = ++sequence;
  try {
    if (map) {
      map.remove();
      map = null;
    }
    section.replaceChildren();
    el(section, "h2", titles[kind]);
    if (kind === "visits") {
      const visits = await (await request("visits")).json();
      if (turn !== sequence) return;
      el(
        section,
        "p",
        visits.length +
          " visitas en 30 días · " +
          new Set(visits.map((v) => v.latitude + "," + v.longitude)).size +
          " zonas",
      );
      const box = el(section, "div");
      box.id = "map";
      map = L.map(box).setView([-0.18, -78.47], 10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const points = [];
      for (const v of visits) {
        const point = [+v.latitude, +v.longitude];
        points.push(point);
        const date = new Date(v.recorded).toLocaleString();
        L.circle(point, { radius: v.accuracy }).addTo(map);
        L.circleMarker(point, { radius: 5, fillOpacity: 1 })
          .bindPopup(
            date + " · " + point.join(", ") + " ± " + v.accuracy + " m",
          )
          .addTo(map);
        const row = el(
          section,
          "p",
          date +
            " · " +
            point +
            " ± " +
            v.accuracy +
            " m · " +
            v.consent +
            " · " +
            v.id +
            " ",
        );
        el(row, "button", "Eliminar", async () => {
          if (confirm("¿Borrar esta visita?"))
            try {
              await request("visits/" + v.id, "DELETE");
              show(kind);
            } catch (e) {
              alert(e.message);
            }
        });
      }
      if (points.length) map.fitBounds(points, { maxZoom: 17 });
      return;
    }
    const catalog = await (await fetch("/api/catalog")).json();
    if (turn !== sequence) return;
    data = catalog.data;
    version = catalog.version;
    el(section, "button", kind === "info" ? "Editar tienda" : "Crear", () =>
      edit(kind, -1),
    );
    if (kind === "info") return;
    data[kind].forEach((item, i) => {
      const row = el(section, "p", (item.name || item.title || item) + " ");
      el(row, "button", "Editar", () => edit(kind, i));
      el(row, "button", "Eliminar", async () => {
        if (confirm("¿Eliminar? Las categorías deben estar vacías."))
          try {
            await save(kind, i, null, true);
          } catch (e) {
            alert(e.message);
          }
      });
    });
  } catch (e) {
    el(section, "p", e.message);
  }
}
for (const [k, v] of Object.entries(titles))
  el(document.querySelector("nav"), "button", v, () => show(k));
show("products");
