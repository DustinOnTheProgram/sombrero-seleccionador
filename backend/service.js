const { query } = require("./model");
function check(ok) {
  if (!ok) throw Object.assign(Error(), { status: 400 });
}
function str(v, max = 100, min = 1) {
  check(typeof v === "string" && v.trim().length >= min && v.length <= max);
  return v.trim();
}
function bool(v) {
  check(typeof v === "boolean");
  return v;
}
function money(v) {
  check(
    Number.isFinite(v) && v >= 0 && v < 100000 && Number(v.toFixed(2)) === v,
  );
  return v;
}
async function edit(data, { kind, index, item, remove }) {
  if (kind === "info") {
    const { demo, address, hours, phone, instagram, facebook } = item;
    check(/^([1-9]\d{7,14})?$/.test(phone));
    for (const url of [instagram, facebook])
      check(!url || /^https:\/\/[\w.-]+\//.test(url));
    data.info = {
      demo: bool(demo),
      address: str(address, 240, 0),
      hours: str(hours, 240, 0),
      phone: str(phone, 14, 0),
      instagram: str(instagram, 300, 0),
      facebook: str(facebook, 300, 0),
    };
    return;
  }
  check(["products", "categories", "banners"].includes(kind));
  const list = data[kind];
  check(Number.isInteger(index) && index >= -1 && index < list.length);
  const old = list[index];
  if (remove) {
    check(
      index >= 0 &&
        !(
          kind === "categories" && data.products.some((p) => p.category === old)
        ),
    );
    list.splice(index, 1);
    return;
  }
  let entry;
  if (kind === "categories") {
    entry = str(item.name, 50);
    check(!list.some((v, i) => i !== index && v === entry));
    for (const p of data.products) if (p.category === old) p.category = entry;
  } else {
    const { photos } = item;
    check(
      Array.isArray(photos) &&
        photos.length >= 1 &&
        photos.length <= (kind === "products" ? 5 : 1),
    );
    for (const path of photos) {
      if (/^\/[0-8]\.webp$/.test(str(path))) continue;
      check(
        /^\/photo\/[a-f0-9-]{36}$/.test(path) &&
          (await query("SELECT id FROM photos WHERE id=$1", [path.slice(7)]))
            .length,
      );
    }
    if (kind === "banners") entry = { photos, title: str(item.title) };
    else {
      const {
        name,
        category,
        description,
        age,
        price,
        sale,
        available,
        featured,
      } = item;
      check(
        data.categories.includes(category) &&
          Number.isInteger(age) &&
          age >= 0 &&
          age <= 18 &&
          money(price) > money(sale),
      );
      entry = {
        id: old?.id || crypto.randomUUID(),
        photos,
        name: str(name),
        category,
        description: str(description, 1500),
        age,
        price,
        sale,
        available: bool(available),
        featured: bool(featured),
      };
    }
  }
  if (index === -1) list.unshift(entry);
  else list[index] = entry;
}
module.exports = { check, edit };
