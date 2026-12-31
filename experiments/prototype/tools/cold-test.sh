#!/bin/bash
# Tests an unpacked copy as somebody would find it: one line each here, the rest in the log folder.
#   bash cold-test.sh <unpacked prototype folder> <log folder> quick|browser        Mac and Linux
# GPU=<path to another checkout's gpu.mjs> shares that one's lock, when several checkouts are at work
TOOLS=$(cd "$(dirname "$0")" && pwd); GPU=${GPU:-$TOOLS/../gpu.mjs}; COLD=$(cd "$1" && pwd) || exit 1; mkdir -p "$2"; LOG=$(cd "$2" && pwd); cd "$COLD" || exit 1
one() { local name=$1; shift; "$@" > "$LOG/$name.log" 2>&1; local r=$?; echo "$name: exit $r | $(grep -v '^$' "$LOG/$name.log" | tail -1 | cut -c1-200)"; }
if [ "$3" = quick ]; then
  one ready node "$TOOLS/ready-check.mjs" "$COLD"
  one world node world/test.mjs 1
  one extend node world/test-extend.mjs
  for s in 1 2 3; do one "sim-$s" node sim/check.mjs $s; done
  for s in 1 2 3; do one "builders-$s" node sim/builders-check.mjs $s; done
  one trade node trade/check.mjs
  one join node life/check-join.mjs
  one flat node kits/flat-check.mjs
else # the graphics lock is the one of the folder these tools are in, so that everybody shares it
  for t in start play act days letters build layers figures paper ways panels hard works travel years; do one "$t" node "$GPU" node "page/test-$t.mjs"; done
  one absent node view/test-absent.mjs runs=4 # needs no browser, but the drawings the tests above have made
  one standing node "$GPU" node view/test-standing.mjs; one keep node "$GPU" node view/test-keep.mjs; one jumps node "$GPU" node view/test-jumps.mjs most=9
  for t in build life works; do one "life-$t" node "$GPU" node "life/test-$t.mjs"; done
fi
