---
name: reda-pas-de-chrome-sur-mcp
description: "Ne jamais ouvrir Claude in Chrome de ma propre initiative pour appairer un onglet Encre au pont MCP — Reda teste le MCP lui-même et ouvre l'onglet lui-même"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: a2bd9315-cbfa-4e82-87c4-8dd35fdf2aec
  modified: 2026-09-06T12:22:59.224Z
---

Quand Reda teste le MCP `encre` (06/09/2026), si aucun onglet n'est appairé, je lui
DONNE le lien d'appairage (`encre_pont_lien`) et je m'arrête. Je n'ouvre pas
Claude in Chrome pour le faire à sa place.

**Why:** il teste le pont dans sa session et veut appairer son propre onglet ; un
onglet ouvert par moi sur 5173 prend la main sur son document (voir
[[reda-canevas-instrument-debug]]) et court-circuite ce qu'il cherche à observer.

**How to apply:** état du pont → si « aucun onglet », rendre le lien en clair et
attendre ; n'ouvrir un onglet Chrome que s'il le demande explicitement.
