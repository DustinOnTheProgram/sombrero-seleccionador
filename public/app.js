const $ = (s) => document.querySelector(s);
function add(parent, tag, text, click) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (click) el.onclick = click;
  parent.append(el);
  return el;
}
function link(parent, title, url) {
  const a = add(parent, "a", title);
  a.href = url;
  return a;
}
const money = (n) => "$" + n.toFixed(2);
const cost = (p) => p.sale || p.price;
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
async function start() {
  const {
    data: { info, products, categories, banners },
  } = await (await fetch("/api/catalog")).json();
  $("#demo").hidden = !info.demo;
  if (info.demo) {
    info.address ||= "García Moreno y Chile, Centro Histórico de Quito";
    info.hours ||= "10:00 a. m. a 7:00 p. m.";
    info.phone ||= "593012345678";
  }
  const fictional = info.phone === "593012345678";
  const wa = "https://wa.me/" + info.phone + "?text=";
  if (fictional) $("#contact").href = "#tienda";
  else if (info.phone)
    $("#contact").href =
      wa + encodeURIComponent("Hola KidStore, quisiera información.");
  else $("#contact").textContent = "Contacto";
  add(
    $("#details"),
    "p",
    [
      info.address || "Dirección pendiente",
      info.hours || "Horario pendiente",
      fictional
        ? "WhatsApp ficticio +593 012 345 678"
        : info.phone
          ? "WhatsApp +" + info.phone
          : "WhatsApp pendiente",
    ].join(" · "),
  );
  link(
    $("#details"),
    "Google Maps ↗",
    "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(info.address + " Quito Ecuador"),
  );
  for (const k of ["instagram", "facebook"])
    if (info[k]) link($("#social"), "　" + k, info[k]);
  let b = 0;
  function banner() {
    const item = banners[b++ % banners.length];
    if (!item) {
      $("figure").hidden = true;
      return;
    }
    $("#cover").src = item.photos[0];
    $("#caption").textContent = item.title;
    $("#next").hidden = banners.length < 2;
  }
  banner();
  $("#next").onclick = banner;
  let category = "";
  function card(root, p, detail) {
    const img = add(root, "img");
    img.loading = "lazy";
    img.src = p.photos[0];
    img.alt = p.name;
    if (detail)
      for (const [i, url] of p.photos.entries())
        if (p.photos.length > 1)
          add(root, "button", "Foto " + (i + 1), () => (img.src = url));
    add(
      root,
      "small",
      (p.featured ? "★ " : "") + p.category + " · " + p.age + "+ años",
    );
    add(root, "h3", p.name);
    if (p.sale) add(root, "del", money(p.price) + " ");
    add(root, "strong", money(cost(p)));
    add(root, "p", p.available ? "Disponible" : "Agotado");
    if (detail) add(root, "p", p.description);
    else
      add(root, "button", "Ver detalle", () => {
        const a = $("article");
        a.replaceChildren();
        card(a, p, true);
        $("#product").showModal();
      });
    if (fictional) return;
    const chat = info.phone
      ? link(
          root,
          "WhatsApp ↗",
          wa +
            encodeURIComponent(
              "Hola KidStore, quisiera consultar por " + p.name,
            ),
        )
      : add(root, "button", "WhatsApp pendiente");
    if (!info.phone) chat.disabled = true;
    chat.className = "wa button";
  }
  function render() {
    $("#cats").replaceChildren();
    for (const [i, c] of ["", ...categories].entries()) {
      const btn = add($("#cats"), "button", c || "Todas", () => {
        category = c;
        render();
      });
      btn.setAttribute("aria-pressed", category === c);
      const photo = products.find((p) => !c || p.category === c);
      if (photo) {
        const img = document.createElement("img");
        img.src = photo.photos[0];
        img.alt = "";
        btn.prepend(img);
      }
    }
    const order = $("#sort").selectedIndex;
    const list = products.filter(
      (p, i) =>
        (!category || p.category === category) &&
        norm([p.name, p.description, p.category].join(" ")).includes(
          norm($("#search").value.trim()),
        ) &&
        (!$("#price").value || cost(p) <= Number($("#price").value)) &&
        (!$("#age").value || p.age <= Number($("#age").value)) &&
        (!$("#stock").checked || p.available) &&
        (order !== 1 || p.featured) &&
        (order !== 2 || i < 6),
    );
    if (order >= 3)
      list.sort((a, b) => (cost(a) - cost(b)) * (order === 3 ? 1 : -1));
    $("#grid").replaceChildren();
    $("#status").textContent = list.length
      ? list.length + " resultados"
      : "Sin coincidencias. Prueba con otros filtros.";
    for (const p of list) card(add($("#grid"), "section"), p, false);
  }
  render();
  for (const el of document.querySelectorAll("input,select"))
    el.oninput = () => {
      render();
      if (el.id === "search") $("#catalogo").scrollIntoView();
    };
  $("#clear").onclick = () => {
    category = "";
    for (const e of document.querySelectorAll("input")) {
      e.value = "";
      e.checked = false;
    }
    $("#sort").selectedIndex = 0;
    render();
  };
}
start().catch(
  () =>
    ($("#status").textContent =
      "No pudimos cargar el catálogo. Recarga la página."),
);
let attempt = 0,
  sent = false;
const note = (s) => ($("#notice").textContent = s);
function cancel() {
  if (sent) return;
  attempt++;
  $("#geo").disabled = false;
  note("Puedes continuar sin compartir.");
}
const promptGeo = $("#locationPrompt");
$("#openGeo").onclick = () => promptGeo.showModal();
let sending = false;
promptGeo.addEventListener("click", (event) => {
  if (event.target !== promptGeo) return;
  const rect = promptGeo.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    promptGeo.close();
});
promptGeo.addEventListener("close", () => {
  if ($("#geo").disabled && !sending) cancel();
});
function alreadyShared() {
  try {
    if (localStorage.getItem("kidShared") !== "yes") return false;
    sent = true;
    $("#geo").hidden = true;
    const [day, id] = localStorage.getItem("kidVisit")?.split("/") || [];
    if (id && Date.now() - Date.parse(day) < 30 * 86400000)
      note("Código de tu visita para solicitar borrado: " + id);
    else {
      localStorage.removeItem("kidVisit");
      note("Ya compartiste tu ubicación. No se solicitará de nuevo.");
    }
    return true;
  } catch {
    return sent;
  }
}
if (!alreadyShared()) promptGeo.showModal();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && $("#geo").disabled && !sending) cancel();
});
$("#geo").onclick = () => {
  if (sent || sending || alreadyShared()) return;
  if (document.hidden || !navigator.geolocation || !crypto.randomUUID)
    return note("Ubicación no disponible.");
  const current = ++attempt;
  $("#geo").disabled = true;
  note("Esperando permiso…");
  navigator.geolocation.getCurrentPosition(
    async ({ coords: c }) => {
      if (document.hidden || !promptGeo.open || attempt !== current) return;
      sending = true;
      try {
        const day = new Date().toISOString().slice(0, 10);
        const last = localStorage.getItem("kidVisit")?.split("/");
        const id = last?.[0] === day ? last[1] : crypto.randomUUID();
        localStorage.setItem("kidVisit", day + "/" + id);
        const res = await fetch("/api/location", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-KidStore": "1" },
          body: JSON.stringify({
            id,
            consent: true,
            latitude: +c.latitude.toFixed(2),
            longitude: +c.longitude.toFixed(2),
            accuracy: Math.max(800, Math.ceil(c.accuracy / 100) * 100),
          }),
        });
        if (!res.ok) throw Error();
        localStorage.setItem("kidShared", "yes");
        alreadyShared();
      } catch {
        note("No se pudo confirmar el registro.");
        $("#geo").disabled = false;
      } finally {
        sending = false;
      }
    },
    () => {
      if (current === attempt) {
        cancel();
        promptGeo.close();
      }
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
  );
};
