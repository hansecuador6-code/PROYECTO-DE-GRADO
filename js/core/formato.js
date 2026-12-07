/* Formato y validaciones compartidas. */
(function (root) {
  const ZONA = "America/Guayaquil";
  const LOCALE = "es-EC";

  const money = new Intl.NumberFormat(LOCALE, {
    style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const num = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 3 });

  function fmtMoney(valor) {
    const n = Number(valor);
    return money.format(Number.isFinite(n) ? n : 0);
  }

  function fmtNum(valor) {
    const n = Number(valor);
    return num.format(Number.isFinite(n) ? n : 0);
  }

  function fecha(valor) {
    if (!valor) return "—";
    const d = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(LOCALE, {
      timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric",
    }).format(d);
  }

  function fechaHora(valor) {
    if (!valor) return "—";
    const d = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(LOCALE, {
      timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(d);
  }

  function hora(valor) {
    if (!valor) return "—";
    const d = valor instanceof Date ? valor : new Date(valor);
    return new Intl.DateTimeFormat(LOCALE, {
      timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(d);
  }

  /** YYYY-MM-DD en la zona de Ecuador (para inputs date y filtros). */
  function isoDia(d = new Date()) {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(d);
    const v = Object.fromEntries(partes.map((p) => [p.type, p.value]));
    return `${v.year}-${v.month}-${v.day}`;
  }

  function inicioMesISO() {
    return isoDia().slice(0, 8) + "01";
  }

  function haceDiasISO(dias) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    return isoDia(d);
  }

  function esc(texto) {
    return String(texto ?? "")
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }

  function iniciales(nombre) {
    const partes = String(nombre || "?").trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return "?";
    return (partes[0][0] + (partes[1] ? partes[1][0] : "")).toUpperCase();
  }

  function redondear(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  /** Cédula ecuatoriana: 10 dígitos con dígito verificador. */
  function validarCedula(valor) {
    const cedula = String(valor || "").replace(/\D/g, "");
    if (cedula.length !== 10) return false;
    if (!/^\d+$/.test(cedula)) return false;
    const provincia = parseInt(cedula.slice(0, 2), 10);
    if (provincia < 1 || provincia > 24) return false;
    const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
    let suma = 0;
    for (let i = 0; i < 9; i++) {
      let mult = parseInt(cedula[i], 10) * coeficientes[i];
      if (mult > 9) mult -= 9;
      suma += mult;
    }
    const verificador = (10 - (suma % 10)) % 10;
    return verificador === parseInt(cedula[9], 10);
  }

  /** RUC de Ecuador: 13 dígitos (persona natural, sociedad o RUC de 9). */
  function validarRUC(valor) {
    const ruc = String(valor || "").replace(/\D/g, "");
    if (ruc.length !== 13) return false;
    const tercero = parseInt(ruc[2], 10);
    if (tercero < 6) return validarCedula(ruc.slice(0, 10)) && ruc.slice(10) === "001";
    return true;
  }

  root.BE = root.BE || {};
  root.BE.fmt = {
    money: fmtMoney, num: fmtNum, fecha, fechaHora, hora, isoDia,
    inicioMesISO, haceDiasISO, esc, iniciales, redondear, validarCedula, validarRUC,
    ZONA, LOCALE,
  };
})(typeof window !== "undefined" ? window : globalThis);
