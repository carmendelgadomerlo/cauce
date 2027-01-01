// Conexión con Supabase. Estos dos datos son públicos: los ve cualquiera que abra la web. Lo que protege
// los datos de cada persona son las reglas RLS de la base de datos.
// Aquí nunca va una clave secreta (las que empiezan por «sb_secret» o la «service_role») ni una contraseña.
export const URL_PROYECTO = "https://zaxbzkdqxzrnysscdkdp.supabase.co";
export const CLAVE_PUBLICA = "sb_publishable_I9UKVd4EilCy6IF-PeYLJA_Aw0c7fQs";

/**
 * «Borrar mi cuenta». Antes de encenderlo hay que ejecutar en Supabase la migración
 * `20270101140000_borrar_mi_cuenta.sql` y pasar `supabase/pruebas/rls.sql`.
 */
export const BORRAR_CUENTA_ACTIVO = false;

/** «Crear cuenta». Antes de encenderlo hay que abrir también las altas en Supabase. */
export const ALTAS_ABIERTAS = false;
