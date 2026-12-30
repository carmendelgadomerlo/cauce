// Pulsa todo lo que se puede pulsar y comprueba que nada se rompe. Va en varios archivos para que
// `node --test` los ejecute a la vez.
import { before, test } from "node:test";
import { arrancar, pulsarTodo } from "./ayudas/app.js";

before(arrancar);

for (const ruta of ["vision", "vision/montana", "modulo/vision", "estadisticas", "ajustes", "modulos", "modulo/plan"]) {
  test(`en ${ruta} se puede pulsar todo`, () => pulsarTodo(ruta));
}
