#!/bin/zsh
# nr.sh <banc> [env...] — joue le banc sur la base (4295) et le patch (4296) en parallèle
S=/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/ct3
W="/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct3"
B=$1; shift
TAG=${TAG:-$(basename $B .mjs)}
cd "$W"
( ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4295 "$@" node "$B" > $S/nr/$TAG-base.txt 2>&1; echo "code $?" >> $S/nr/$TAG-base.txt ) &
( ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296 "$@" node "$B" > $S/nr/$TAG-patch.txt 2>&1; echo "code $?" >> $S/nr/$TAG-patch.txt ) &
wait
for v in base patch; do echo "[$TAG $v] $(grep -E '^  ── ' $S/nr/$TAG-$v.txt | tail -1) $(tail -1 $S/nr/$TAG-$v.txt)"; done
