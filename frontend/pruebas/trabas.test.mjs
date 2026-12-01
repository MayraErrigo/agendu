// Pruebas del plan gratis (las "trabas").
// Se corren con: npm test (desde la carpeta frontend)

import { test } from "node:test";
import assert from "node:assert/strict";
import { accesoMateria, periodoDe, planDe } from "../src/lib/logica/trabas.ts";

test("si la base no dice completo, es gratis", () => {
  assert.equal(planDe("completo"), "completo");
  assert.equal(planDe("gratis"), "gratis");
  assert.equal(planDe(null), "gratis");
});

test("cuatrimestre de una fecha", () => {
  assert.equal(periodoDe("2026-03-10"), "2026-1");
  assert.equal(periodoDe("2026-07-31"), "2026-1");
  assert.equal(periodoDe("2026-08-01"), "2026-2");
  assert.equal(periodoDe("2026-12-20"), "2026-2");
  assert.equal(periodoDe("2027-01-15"), "2027-1");
});

test("plan completo: todo habilitado", () => {
  assert.deepEqual(accesoMateria({ plan: "completo", libres: [] }, "m1"), { tipo: "completo" });
});

test("plan gratis sin elegir: le quedan 2 lugares", () => {
  assert.deepEqual(accesoMateria({ plan: "gratis", libres: [] }, "m1"), { tipo: "elegir", quedan: 2 });
});

test("plan gratis con 1 elegida: esa habilitada y le queda 1 lugar", () => {
  const datos = { plan: "gratis", libres: ["m1"] };
  assert.deepEqual(accesoMateria(datos, "m1"), { tipo: "libre" });
  assert.deepEqual(accesoMateria(datos, "m2"), { tipo: "elegir", quedan: 1 });
});

test("plan gratis con 2 elegidas: las dos habilitadas y el resto bloqueadas", () => {
  const datos = { plan: "gratis", libres: ["m1", "m2"] };
  assert.deepEqual(accesoMateria(datos, "m1"), { tipo: "libre" });
  assert.deepEqual(accesoMateria(datos, "m2"), { tipo: "libre" });
  assert.deepEqual(accesoMateria(datos, "m3"), { tipo: "bloqueada" });
});