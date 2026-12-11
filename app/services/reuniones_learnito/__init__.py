"""Reuniones con Learnito (ADR-W518, docs/MODELO/REUNIONES.md).

Learnito lee las notas de Gemini de las reuniones del equipo (y los Looms que alguien pega en el chat), saca
resumen, decisiones, trabas, tareas, preguntas y avisos, y lo guarda en `meeting_notes.analysis`:
- reunión grupal (3 personas del equipo o más) o Loom: crea las tareas en Leadership y deja una tarjeta viva en
  el chat del equipo (Academia) que etiqueta a cada uno;
- 1:1: las tareas quedan como propuestas para revisar en la herramienta Reuniones de Work.

Piezas: config (desde cuándo y a qué canal), equipo (quiénes son, de Leadership), lectura (Claude), procesar
(el flujo de una nota), leadership (crear y seguir), tarjeta (lo que ve cada uno), acciones (los clics),
chat (publicar en la Academia), loom (transcripción) y recordatorios (lo vencido y lo sin responder).
"""
