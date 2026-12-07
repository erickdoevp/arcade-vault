# SPEC {NN} — {TÍTULO} jugable y con ranking

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** {fecha}
> **Objetivo:** {una sola frase}

---

## Por qué existe esta spec

{Qué hay hoy y qué cambia. Origen del juego, ruta o URL, y licencia si viene de fuera.}

---

## Alcance

**Entra:**

- {Juego nuevo o simulado que pasa a ser real.}
- Motor, pantalla de inicio, pausa y ventana de fin.
- Portada, ficha y partida.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- {Lo aplazado.}
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo | Valor |
| --- | --- |
| `id` | `{id}` |
| `title` | {título} |
| `short` | {frase} |
| `long` | {descripción} |
| `cat` | {categoría} |
| `cover` | `{clase}` |
| `color` | {color} |
| `controls` | `TECLADO / TÁCTIL` |
| `sort_order` | {posición} |
| `max_score` | {máximo}: {cuenta} |

No hay tablas nuevas. {SQL de las dos migraciones.}

---

## Reglas

| Tema | Regla |
| --- | --- |
| Pantalla | {medidas} |
| Inicio | {valores} |
| Puntos | {acciones y puntos} |
| Vidas y niveles | {números, o no hay} |
| Dificultad | {cuándo y cuánto cambia} |
| Final | {derrota y victoria} |

**Cambios sobre el original:** {cada cambio y su motivo, incluidas las trampas quitadas}.

---

## Controles

| Entrada | Acción |
| --- | --- |
| `Espacio` | Empezar {y otra acción, si la hay} |
| `P` | Pausar o continuar |
| {tecla} | {acción y si se repite al mantenerla} |

**Mando táctil** (`TOUCH`):

| Botón | Tecla | Acción |
| --- | --- | --- |
| {`left`, `right`, `up` o `down`} | {tecla} | {acción} |
| `a`: {TEXTO} | {tecla} | {acción} |
| `b`: {TEXTO} | {tecla} | {acción, o quitar la fila} |

---

## Estados y aspecto

| Estado | Qué se ve |
| --- | --- |
| `ready` | {inicio; en táctil, botón `EMPEZAR` y mando atenuado} |
| `running` | {partida y datos dentro del canvas} |
| `paused` | {pausa} |
| `over` | {fin o victoria} |

{Colores de cada elemento, portada, imágenes y sonido.}

---

## Archivos

**Nuevos:**

- {ruta}: {trabajo}

**Modificados:**

- {ruta}: {cambio}

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Piezas comunes.** {Extraerlas o reutilizarlas.} Comprobar: ASTEROIDES funciona igual.
2. **Motor.** Comprobar: `npm run build` pasa.
3. **Portada y catálogo.** Con `/frontend-design`. Pedir confirmación antes de la primera migración. Comprobar: la ficha abre y el ranking dice `PRONTO`.
4. **Partida.** Conectar el jugador a la ruta. Comprobar: se puede jugar hasta el final.
5. **Estados y aspecto.** Inicio, pausa, foco, fin y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px.
6. **Ranking.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar la segunda migración. Comprobar: límites y guardado.
7. **Cierre.** Ejecutar lint y build, y revisar todos los criterios.

---

## Criterios de aceptación

**Juego**

- [ ] {Un criterio con números por cada regla.}
- [ ] Nada se mueve hasta pulsar `Espacio`, y ese toque no hace otra acción.
- [ ] `P` y el botón pausan y reanudan; en pausa no avanza ningún tiempo.
- [ ] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [ ] Pausar con una tecla pulsada no la deja activada.
- [ ] Tras `REANUDAR`, `Espacio` controla el juego y no el botón.
- [ ] `JUGAR DE NUEVO` reinicia todos los valores.
- [ ] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [ ] El juego va igual de rápido a 60 y 120 Hz.
- [ ] No hay atajos que permitan conseguir puntos sin jugar.

**Catálogo y ranking**

- [ ] El juego aparece en la posición acordada y en su filtro.
- [ ] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [ ] Con sesión, guardar crea una sola marca con los puntos de la barra.
- [ ] Un invitado no puede guardar y ve el enlace para entrar.
- [ ] Con 0 puntos no se puede guardar.
- [ ] Se acepta el máximo y se rechaza el máximo más 1.
- [ ] La marca aparece en la ficha, el Salón y la biblioteca.
- [ ] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [ ] ASTEROIDES y un juego simulado funcionan igual que antes.
- [ ] A 375 px no hay scroll horizontal.
- [ ] Las teclas del juego no mueven la página.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

- **Sí:** {decisión y motivo}.
- **No:** {alternativa y motivo}.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Se envían puntos falsos por debajo del máximo. | Aceptado. El ranking no debe dar premios. |
| La base de datos cambia antes que la web publicada. | Desplegar primero y activar el ranking al final. |
| {riesgo} | {mitigación} |

---

## Lo que **no** entra en esta spec

- {Repetir lo que queda fuera.}

Cada punto, si llega, va en su propia spec.
