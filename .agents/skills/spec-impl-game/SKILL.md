---
name: spec-impl-game
description: Implementa la spec aprobada de un juego con el mismo flujo que /spec-impl y, al terminar, lanza uno tras otro el agente skin-designer y después mobile-porter sobre ese juego.
disable-model-invocation: true
argument-hint: <NN-game-id-jugable>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementar un juego y pulirlo

Es `/spec-impl` con un paso más al final. Las fases 1 a 4 son **exactamente** las de `/spec-impl`; la fase 5 lanza dos agentes, uno después del otro.

## Contexto de la sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "No config file — defaults apply: AutoCreateBranch: true, AutoCommitSteps: false"`

Instrucciones de /spec-impl (fuente única de las fases 1 a 4):
!`cat .agents/skills/spec-impl/SKILL.md`

---

## Instrucciones

El argumento recibido es: `$ARGUMENTS`

### Fases 1 a 4 — Igual que /spec-impl

Sigue las fases 1, 2, 3 y 4 de las instrucciones de `/spec-impl` que tienes arriba, al pie de la letra y en el mismo orden, usando `$ARGUMENTS` como argumento. Valen todas sus reglas: el bloqueo si la spec no está `Aprobado`, la rama `spec-NN-slug`, el aviso de cambios sin guardar, las pausas tras cada paso, `AutoCommitSteps` y no salirse del alcance.

Añade solo esta comprobación en la fase 1: la spec debe ser de un juego jugable (normalmente `specs/NN-[game-id]-jugable.md`). Si no lo es, dilo y pregunta si quiere usar `/spec-impl` en su lugar. Nunca la ejecutes sobre un `spec.md` de `specs/game-jam/`.

Cuando termines el último paso, muestra el mensaje de cierre de `/spec-impl` y continúa con la fase 5. Si el usuario paró antes del último paso, no hagas la fase 5.

### Fase 5 — Skins y móvil, en serie

1. Saca el **id del juego** de la spec (el id de `games`, el nombre del motor en `lib/` o el nombre del archivo). Si no está claro, pregunta antes de lanzar nada.
2. Avisa al usuario:

   ```
   🎨 Lanzo skin-designer para [game-id]. Después irá mobile-porter.
   ```

3. Lanza el agente **`skin-designer`** con la herramienta `Agent` (`subagent_type: "skin-designer"`). En el prompt nombra el juego de forma explícita, porque el agente solo trabaja en el juego que se le indica: «Revisa y añade las skins que falten (neon, retro, clasico) al juego `[game-id]`, recién implementado en la rama `[rama]`. Actualiza `references/game-with-themes.md`. No hagas commits.»
4. **Espera a que termine.** No lances `mobile-porter` hasta tener el informe de `skin-designer`. Nunca los lances en paralelo: los dos pueden tocar el mismo player y el mismo canvas.
5. Resume al usuario lo que hizo `skin-designer`: archivos tocados y skins añadidas. Si falló o se paró, cuéntalo y pregunta si sigues con `mobile-porter` o paras.
6. Lanza el agente **`mobile-porter`** (`subagent_type: "mobile-porter"`) con un prompt que nombre el juego: «Revisa y arregla en móvil (vertical, horizontal y pantalla de inicio) el juego `[game-id]`, su página `/games/[game-id]/play` y su mando táctil, según la SPEC 10. Ya tiene las skins de `skin-designer`; no cambies sus colores. Actualiza `references/mobile-audit.md`. No hagas commits.»
7. Espera a que termine y resume su informe.

Reglas de la fase 5:

- Los agentes no hacen commits. Si `AutoCommitSteps` es `true`, haz tú un commit por agente con solo los archivos que tocó (`git add -- <archivos>`), con el mensaje `spec-NN-skins` y luego `spec-NN-mobile`. Si es `false`, no hagas commits.
- No hagas push ni abras pull requests.
- No arregles tú lo que un agente dejó pendiente: anótalo en el resumen final.

### Cierre

```
✅ Juego implementado, con skins y revisado en móvil.

Spec:   specs/NN-slug.md
Rama:   spec-NN-slug
Skins:  [resumen de skin-designer]
Móvil:  [resumen de mobile-porter]
Pendiente: [lo que quedó abierto, o "nada"]

Siguiente paso: verifica los criterios de aceptación uno a uno. Si pasan,
cambia el estado de la spec a "Implementado" y haz el commit final antes de
abrir el pull request.
```
