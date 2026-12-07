const { test, expect } = require("@playwright/test");

test.describe("Aviso de actualizaciones", () => {
  test("no muestra el aviso cuando la versión publicada es la misma", async ({ page }) => {
    const respuesta = page.waitForResponse((r) => r.url().includes("version.json"));
    await page.goto("/");
    await respuesta;
    await expect(page.locator("#btn-actualizacion")).toHaveClass(/d-none/);
  });

  test("muestra la versión nueva y abre el detalle", async ({ page }) => {
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));

    await page.route("**/version.json*", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        version: "99.0.0",
        url: "https://example.com/releases/99.0.0",
        notas: "Prueba de aviso de actualización",
      }),
    }));

    await page.goto("/");

    await expect.poll(() => page.evaluate(() => {
      const btn = document.getElementById("btn-actualizacion");
      return Boolean(btn) && !btn.classList.contains("d-none");
    })).toBe(true);

    await expect(page.locator("#btn-actualizacion")).toContainText("99.0.0");

    await page.evaluate(() => {
      document.getElementById("vista-login").classList.add("d-none");
      document.getElementById("vista-app").classList.remove("d-none");
    });
    await page.locator("#btn-actualizacion").click();
    await expect(page.locator("#modal-root")).toContainText("99.0.0");
    await expect(page.locator("#modal-root")).toContainText("Prueba de aviso");

    expect(errores).toEqual([]);
  });
});
