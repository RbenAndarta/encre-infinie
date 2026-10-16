#!/bin/bash
cd /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag
for cfg in "4275 1280 800 base 2500" "4277 1280 800 sans-MSAA 2500" "4275 640 400 base 2500" "4277 640 400 sans-MSAA 2500" "4275 960 600 base 2500" "4275 1280 800 base 250" "4275 1280 800 base 1000"; do
  set -- $cfg
  echo "charge $(uptime | sed 's/.*averages: //')"
  ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:$1/ LW=$2 LH=$3 NPTS=5 CAS="[[$5,3,\"etoile\"]]" NODE_PATH=/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/b59bis/node_modules /usr/bin/env node diag.mjs > /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run-$4-$2-$5.log 2>&1
  python3 fmt.py "$4 ${2}x$3" < /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/pdf/diag/run-$4-$2-$5.log
done
echo FINI
