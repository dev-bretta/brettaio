"""Compare historical route definitions with the successfully tested local release.

Run after check-services.mjs in a checkout with Git history. The history step
stays separate from CI because the deployment job uses a shallow checkout.
"""
import argparse
import csv
import json
import subprocess

from commercial import BASE, ROOT, OUTPUT, slug

parser = argparse.ArgumentParser()
parser.add_argument('--before', type=argparse.FileType('r'), help='Optional pre-change path-to-status JSON')
args = parser.parse_args()
before = json.load(args.before) if args.before else {}

REPORTS = ROOT / '.generated/migration'
REPORTS.mkdir(parents=True, exist_ok=True)
audit_file = ROOT / '.generated/sitemap-audit.json'
audit = json.loads(audit_file.read_bytes())
release = ROOT / 'dist/brettaio/server/commercial/manifest.json'
redirect_file = ROOT / 'src/legacy-redirects.json'
manifest = json.loads(release.read_bytes())
rules = json.loads(redirect_file.read_bytes())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def historical(commit, name):
    return json.loads(subprocess.check_output(
        ['git', 'show', f'{commit}:scripts/{name}.json'], cwd=ROOT))


def routes(pairs, markets):
    return {f'{pair}-{market}-ontario' for pair in pairs for market in markets}


def markets(commit):
    return {slug(m['city']) for m in historical(commit, 'markets')}


def offers(commit):
    return {slug(o['adjective'] + ' ' + o['service']) for o in historical(commit, 'service-content')}


def save(name, records, summary):
    with (REPORTS / (name + '.json')).open('w', encoding='utf8') as file:
        json.dump(dict(summary=summary, records=records), file, ensure_ascii=False, indent=2)
        file.write('\n')
    with (REPORTS / (name + '.csv')).open('w', encoding='utf8', newline='') as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(records)


current = routes(manifest['pairs'], manifest['markets'])
require(manifest == json.loads((OUTPUT / 'manifest.json').read_bytes()), 'Stale packaged inventory')
require(audit.get('passed') and audit['validated'] == len(current)
        and audit.get('redirects') == len(rules)
        and audit_file.stat().st_mtime >= max(release.stat().st_mtime, redirect_file.stat().st_mtime),
        'Run npm run sitemap:check against the latest local build first')

# Historic generated leaves were ignored by Git. Reconstruct their exact inputs.
first = routes(offers('230f9eb'), markets('230f9eb'))
catalogue = routes(offers('cec501b'), markets('cec501b'))
families = {slug(name) for name in historical('cec501b', 'market-context')}
retired = {'services', 'locations'} | {f'services-{s}-ontario' for s in families} | {
    f'locations-{city}-ontario' for city in markets('cec501b')}
matrix = historical('8d8d87a', 'content/compatibility')
pairs = {f'{a}-{k}' for a, keywords in matrix.items() for k in keywords}
expanded = routes(pairs | set(historical('8d8d87a', 'content/legacy')), markets('8d8d87a'))
require(len(first) == len(catalogue) == 5000 and len(expanded) == 53000, 'Review historical inputs')
require(len(retired) == audit['retired404'] and not retired & current, 'Review retired paths')

confirmed = {r['from']: r for r in rules}
known = first | catalogue | expanded | retired | set(confirmed)
rows = []
for path in sorted(known):
    source = ('230f9eb' if path in first else 'cec501b' if path in catalogue or path in retired
              else '8d8d87a' if path in expanded else 'Owner-confirmed')
    if path in current:
        status, target, reason = 200, path, 'Existing self-canonical commercial route'
    elif path in confirmed:
        rule = confirmed[path]
        status, target, reason = 301, rule['to'], rule['reason']
        require(target in current, 'Unknown redirect target ' + target)
    else:
        require(path in retired, 'Unverified missing route ' + path)
        status, target = 404, None
        reason = ('Retired geographic directory without a single service equivalent'
                  if path.startswith('locations') else
                  'Retired service directory without a single geographic equivalent')
    rows.append(dict(historicalUrl=BASE + path, source=source,
                     measuredBeforeHttpStatus=before.get('/' + path),
                     currentHttpStatus=status, proposedDestination=BASE + target if target else None,
                     matchingReason=reason, redirectStatus=301 if status == 301 else None,
                     destinationValidation='200 self-canonical' if target else 'No equivalent, retain 404'))

unmatched = [row for row in rows if row['proposedDestination'] is None]
summary = dict(statusBasis='Local built HTTP responses, slash variants counted once',
               initialCommercial=len(first), catalogueCommercial=len(catalogue),
               expandedCommercial=len(expanded), gitInventory=len(first | catalogue | expanded | retired),
               confirmedOutsideGit=len(set(confirmed) - first - catalogue - expanded - retired),
               historical=len(known), currentCommercial=len(current),
               retained=len(known & current), redirected=len(confirmed), unmatched=len(unmatched),
               excludedPrototypes=['/work', '/about', '/contact'])
save('migration', rows, summary)
save('recovered', [row for row in rows if row['redirectStatus']], dict(redirected=len(confirmed)))
save('unmatched', unmatched, dict(unmatched=len(unmatched)))
print(json.dumps(summary, indent=2))
