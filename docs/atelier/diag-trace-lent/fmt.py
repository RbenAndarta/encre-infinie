import json, sys
for l in sys.stdin:
    if not l.startswith('{'): continue
    r = json.loads(l)
    gf = r['gesteFrame']['med'] if r['gesteFrame'] else '-'
    print(f"{sys.argv[1]:26} N={r['N']} zoom={r['zoom']:g} {r['forme']} | repos méd {r['reposFrame']['med']} p95 {r['reposFrame']['p95']} | geste 20 pts {r['gesteMs']} ms (frame méd {gf}) | chunks {r['gestePerf']['chunks']:.1f} | par frame : {r.get('reposGl')}")
