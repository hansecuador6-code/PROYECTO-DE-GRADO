const { test, expect } = require("@playwright/test");

test.describe("Arranque de la aplicación", () => {
  test("muestra el inicio de sesión y carga las librerías", async ({ page }) => {
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));

    await page.goto("/");

    await expect(page.locator("#vista-login")).toBeVisible();
    await expect(page.locator("#form-login")).toBeVisible();
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.locator("#btn-entrar")).toBeVisible();
    await expect(page.locator("#pantalla-carga")).toBeHidden();

    const cargado = await page.evaluate(() => ({
      supabase: typeof window.supabase,
      cliente: typeof window.supabaseClient,
      bootstrap: typeof window.bootstrap,
      chart: typeof window.Chart,
      jspdf: typeof window.jspdf,
      xlsx: typeof window.XLSX,
      carrito: typeof (window.BE && window.BE.Carrito),
    }));

    expect(cargado.supabase).not.toBe("undefined");
    expect(cargado.cliente).not.toBe("undefined");
    expect(cargado.bootstrap).not.toBe("undefined");
    expect(cargado.chart).not.toBe("undefined");
    expect(cargado.jspdf).not.toBe("undefined");
    expect(cargado.xlsx).not.toBe("undefined");
    expect(cargado.carrito).not.toBe("undefined");
    expect(errores).toEqual([]);
  });

  test("valida credenciales vacías sin recargar", async ({ page }) => {
    await page.goto("/");
    await page.locator("#login-email").fill("");
    await page.locator("#login-password").fill("");
    await page.locator("#btn-entrar").click();
    await expect(page.locator("#login-alerta")).toContainText("Ingresa tu correo y contraseña");
  });

  test("el botón de ver contraseña alterna el tipo de input", async ({ page }) => {
    await page.goto("/");
    const input = page.locator("#login-password");
    await expect(input).toHaveAttribute("type", "password");
    await page.locator("#btn-ver-clave").click();
    await expect(input).toHaveAttribute("type", "text");
  });

  test("en móvil el panel lateral de login se oculta", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("#vista-login")).toBeVisible();
    await expect(page.locator(".login-panel")).toBeHidden();
    await expect(page.locator("#form-login")).toBeVisible();
  });
});
