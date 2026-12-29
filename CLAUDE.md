# Reglas del proyecto

Las reglas de los agentes viven en `.agents/` (una sola fuente para todas las herramientas). Este archivo solo las trae para Claude Code.

@.agents/rules/arquitectura.md
@.agents/rules/coding_standards.md
@.agents/rules/workflow.md
@.agents/rules/ui.md
@.agents/rules/graphify.md
@.agents/rules/modelo.md

Skills del proyecto: `.agents/skills/<nombre>/SKILL.md`. Leé la que corresponda antes de empezar:

- `explorar-ui`: antes de una vista nueva o un rediseño. Investiga casos parecidos y arma un mockup con tres alternativas.
- `ui-builder`: crear o cambiar una pantalla.
- `armar-guia`: crear, cambiar o activar una guía de Work.
- `consultar-agora`: saber qué dijo o pidió alguien en Ágora, el chat del equipo.
- `manage_rules`: crear o cambiar reglas.
- `graphify`: preguntas sobre cómo se conecta el código.

Para leer o cambiar una regla, editá el archivo de `.agents/`, no este.
