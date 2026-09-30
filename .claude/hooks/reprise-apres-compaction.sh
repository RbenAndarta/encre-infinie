#!/bin/sh
# Après une compaction automatique (SessionStart, matcher « compact ») : réinjecte la
# consigne de reprise de l'atelier + le dernier point du journal de séance le plus récent.
# Le stdout d'un hook SessionStart est ajouté au contexte du modèle.
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" 2>/dev/null || exit 0
journal=$(ls -t docs/atelier/journal-seance-*.md 2>/dev/null | head -1)
echo "REPRISE APRÈS COMPACTION (hook du projet) — avant tout geste :"
echo "1. Relire docs/atelier/mandat-autonome.md (mandat de Reda, fait foi), docs/atelier/constats.md, le bandeau de tête de docs/prompts-reprise.md, et le journal ${journal:-docs/atelier/journal-seance-*.md}."
echo "2. ListAgents : quels implémenteurs / gardes tournent encore ; ne pas relancer un agent en double."
echo "3. git status + dernière ligne de .git/push-auto.log (chaque commit doit être poussé ; un ÉCHEC se dit à Reda)."
echo "Règles : garde bloquante + banc + un commit par tranche ; jamais de merge sur main ni de mise en ligne ; peindre sur le build 4180, jamais sur 5173."
if [ -n "$journal" ]; then
  echo ""
  echo "--- Dernier point de ${journal} ---"
  awk '/^## /{buf=""} {buf=buf $0 "\n"} END{printf "%s", buf}' "$journal" | head -60
fi
if [ -f .git/push-auto.log ]; then
  echo ""
  echo "--- Dernière poussée GitHub : $(tail -1 .git/push-auto.log)"
fi
exit 0
