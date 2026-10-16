#!/bin/bash
cd /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag
for cfg in "4275 1 2500 base" "4277 1 2500 opaque" "4275 2 250 base" "4277 2 250 opaque" "4277 2 2500 opaque"; do
  set -- $cfg
  echo "charge $(uptime | sed 's/.*averages: //')"
  ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:$1/ LDPR=$2 NPTS=5 CAS="[[$3,3,\"etoile\"]]" NODE_PATH=/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/b59bis/node_modules /usr/bin/env node diag.mjs > /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run3-$4-$2-$3.log 2>&1
  python3 fmt.py "$4 dpr $2" < /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run3-$4-$2-$3.log
done
echo FINI
