// Pulsa todo lo que se puede pulsar y comprueba que nada se rompe. Va en varios archivos para que
// `node --test` los ejecute a la vez.
import { before, test } from "node:test";
import { arrancar, pulsarTodo } from "./ayudas/app.js";

before(arrancar);

for (const ruta of ["modulo/deporte", "modulo/agua", "modulo/suplementos", "modulo/skincare", "modulo/proyectos", "modulo/calendario", "modulo/estadisticas", "dinero"]) {
  test(`en ${ruta} se puede pulsar todo`, () => pulsarTodo(ruta));
}
