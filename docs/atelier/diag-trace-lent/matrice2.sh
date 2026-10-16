#!/bin/bash
cd /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag
for cfg in "1 100 3" "2 100 3" "1 250 3" "2 250 3" "1 500 3" "2 500 3" "2 2500 0" "2 250 1"; do
  set -- $cfg
  echo "charge $(uptime | sed 's/.*averages: //')"
  ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4275/ LDPR=$1 NPTS=5 CAS="[[$2,$3,\"etoile\"]]" NODE_PATH=/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/b59bis/node_modules /usr/bin/env node diag.mjs > /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run2-$1-$2-$3.log 2>&1
  python3 fmt.py "dpr $1" < /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run2-$1-$2-$3.log
done
echo FINI
