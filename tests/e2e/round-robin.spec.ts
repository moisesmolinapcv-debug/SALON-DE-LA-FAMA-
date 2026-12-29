import { expect, test } from "@playwright/test";

const POSICIONES_RR = {
  titulo: "LVBP · Round Robin",
  actualizado: "2027-01-03T23:00:00Z",
  calculada: true,
  filas: [
    { id: 693, equipo: "Cardenales", jj: 2, jg: 2, jp: 0, pct: "1.000", dif: "-", racha: "G2" },
    { id: 695, equipo: "Leones", jj: 2, jg: 1, jp: 1, pct: ".500", dif: "1.0", racha: "G1" },
    { id: 699, equipo: "Tigres", jj: 2, jg: 1, jp: 1, pct: ".500", dif: "1.0", racha: "P1" },
    { id: 692, equipo: "Águilas", jj: 2, jg: 1, jp: 1, pct: ".500", dif: "1.0", racha: "P1" },
    { id: 696, equipo: "Navegantes", jj: 2, jg: 0, jp: 2, pct: ".000", dif: "2.0", racha: "P2" },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/marcadores**", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });
  await page.route("**/api/posiciones**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(POSICIONES_RR),
    });
  });
});

test("portada muestra Edición Round Robin, tabla de Round Robin y las 5 salas activas", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await page.goto("/");
  await expect(page.getByText("Edición Round Robin")).toBeVisible();
  await expect(page.getByText("LVBP · Round Robin")).toBeVisible();
  await expect(page.getByText("Cardenales")).toBeVisible();
  await expect(page.getByText("El Millonario")).toBeVisible();
  await expect(page.getByText("El Almanaque")).toBeVisible();
  await expect(page.getByText("¿Quién es el pelotero?")).toBeVisible();
  await expect(page.getByText("Rosco del Diamante")).toBeVisible();
  await expect(page.getByText("Más o Menos")).toBeVisible();
  expect(errores).toEqual([]);
});

test("limpia progreso viejo de Temporada Regular sin borrar preferencias al abrir /perfil y /coleccion", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.removeItem("sdlf:edicion");
      localStorage.setItem("sdlf:progreso", JSON.stringify({ racha: 9, mejor: 14, ultimo: "2026-10-20", protectores: 2, hoy: { dia: "2026-10-20", modos: ["millonario"], premiado: false, sobre: true, libres: 2 }, placas: ["Q001", "Q002"] }));
      localStorage.setItem("sdlf:muted", "1");
      sessionStorage.setItem("seeded", "1");
    }
  });

  await page.goto("/perfil");
  await expect(page.getByText("Ver mi colección (0)")).toBeVisible();
  const muted = await page.evaluate(() => localStorage.getItem("sdlf:muted"));
  const edicion = await page.evaluate(() => localStorage.getItem("sdlf:edicion"));
  expect(muted).toBe("1");
  expect(edicion).toBe("round-robin-2026-27");

  await page.goto("/coleccion");
  await expect(page.getByText("0 de 8 placas")).toBeVisible();
});

test("las 5 salas abren su reto diario sin errores", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  for (const ruta of ["/jugar/millonario", "/jugar/almanaque", "/jugar/quien-es", "/jugar/rosco", "/jugar/mas-o-menos"]) {
    await page.goto(ruta, { waitUntil: "networkidle" });
    await expect(page.getByText("Banco en preparación")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Salas/i }).first()).toBeVisible();
  }
  expect(errores).toEqual([]);
});

test("/reglas muestra bonos de 5% a 25% y menor probabilidad para cartas altas", async ({ page }) => {
  await page.goto("/reglas");
  await expect(page.getByText("5%, 10%, 15%, 20% o 25%")).toBeVisible();
  await expect(page.getByText(/menor probabilidad/i)).toBeVisible();
  await expect(page.getByText("10%, 15% o 20%")).toHaveCount(0);
});
