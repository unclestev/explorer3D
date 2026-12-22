#!/usr/bin/env bash
# Pre-commit / pre-push checks for Yorkville Driver.
#   bash tools/check.sh            compare against origin/main
#   bash tools/check.sh <ref>      compare against another ref
# 1. every JS file parses
# 2. every JS/CSS file changed since <ref> (committed or not) has a new ?v= in index.html
# 3. the automated tests (tools/tests)
# 4. warns about "//" comments followed by more code on the same line (the one-liner pitfall)
set -u
cd "$(dirname "$0")/.." || exit 1
BASE="${1:-origin/main}"
fail=0

# the tests run while the other checks do (tools/tests: distances, saving, traffic, bowling)
tlog=$(mktemp)
node --test tools/tests/*.test.js >"$tlog" 2>&1 &
tpid=$!

echo "== syntax of every JS file"
node -e '
const fs=require("fs"), vm=require("vm"); let bad=0, n=0;
for(const d of ["js","js/enh","js/lib"]) for(const f of fs.readdirSync(d)) if(f.endsWith(".js")){ n++; try{ new vm.Script(fs.readFileSync(d+"/"+f,"utf8"),{filename:d+"/"+f}); }catch(e){ bad++; console.log("  FAIL "+(e.stack||e).split("\n").slice(0,5).join("\n       ")); } }
console.log("  "+(n-bad)+" of "+n+" files fine"); process.exit(bad?1:0);' || fail=1

echo "== ?v= bumps vs $BASE"
if ! git rev-parse -q --verify "$BASE" >/dev/null; then
  echo "  (no $BASE here; run: git fetch origin main)"
else
  changed=$( { git diff --name-only "$BASE" -- js css; git ls-files --others --exclude-standard js css; } | sort -u)
  oldidx=$(git show "$BASE:index.html" 2>/dev/null)
  for f in $changed; do
    [ -f "$f" ] || continue
    case "$f" in js/lib/*) continue;; esac
    if [ "$f" = "js/enh/engine-worklet.js" ]; then
      old=$(git show "$BASE:js/enh/sound.js" 2>/dev/null | grep -o 'engine-worklet.js?v=[0-9]*' | head -1)
      new=$(grep -o 'engine-worklet.js?v=[0-9]*' js/enh/sound.js | head -1)
    else
      old=$(printf '%s' "$oldidx" | grep -o "$f?v=[0-9]*" | head -1)
      new=$(grep -o "$f?v=[0-9]*" index.html | head -1)
    fi
    if [ -z "$new" ]; then echo "  WARN $f has no ?v= tag in index.html (new file not loaded?)"; fail=1
    elif [ -n "$old" ] && [ "$old" = "$new" ]; then echo "  FAIL $f changed but still ${new#*\?}"; fail=1
    else echo "  ok   $f  ${old#*\?} -> ${new#*\?}"; fi
  done
  [ -z "$changed" ] && echo "  (no JS/CSS changes)"
fi

echo "== '//' comment followed by code on the same line (changed lines only)"
if git rev-parse -q --verify "$BASE" >/dev/null; then
  hits=$(git diff -U0 "$BASE" -- '*.js' | grep '^+[^+]' | grep -E '[;{}]\s*//[^/].*;\s*\S' | grep -vE "https?://" | head -20)
  if [ -n "$hits" ]; then printf '%s\n' "$hits"; echo "  ^ check these: a // comment swallows everything after it on the line"; else echo "  none"; fi
fi

echo "== tests"
if wait $tpid; then echo "  $(grep -c '^ok' "$tlog") passed"
else grep -E "^ *not ok|error:" "$tlog"; echo "  FAIL (all of it: node --test tools/tests/*.test.js)"; fail=1; fi
rm -f "$tlog"

[ $fail = 0 ] && echo "ALL OK" || { echo "PROBLEMS FOUND"; exit 1; }
