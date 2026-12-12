/**
 * Lo último que cargó cada pantalla, en memoria mientras la app está abierta.
 *
 * Al cambiar de pestaña, cada pantalla volvía a empezar en blanco: un
 * esqueleto gris y luego los datos (Natalia, 2026-12-12: "se demora en pasar
 * de un botón a otro"). Ahora enseña al instante lo que ya tenía y lo pone al
 * día por detrás. No se guarda nada en el disco: al cerrar la app se olvida.
 */
const memoria = new Map<string, unknown>();

export function recordado<T>(clave: string): T | undefined {
  return memoria.get(clave) as T | undefined;
}

export function recordar<T>(clave: string, valor: T): T {
  memoria.set(clave, valor);
  return valor;
}

/** Al salir de la cuenta: que la siguiente persona no vea lo de la anterior. */
export function olvidarTodo() {
  memoria.clear();
}
