// Pulsa todo lo que se puede pulsar y comprueba que nada se rompe. Va en varios archivos para que
// `node --test` los ejecute a la vez.
import { before, test } from "node:test";
import { arrancar, pulsarTodo } from "./ayudas/app.js";

before(arrancar);

for (const ruta of ["libros", "recordatorios", "guardados", "compra", "modulo/libros", "modulo/renovaciones", "modulo/guardados", "modulo/compra"]) {
  test(`en ${ruta} se puede pulsar todo`, () => pulsarTodo(ruta));
}
