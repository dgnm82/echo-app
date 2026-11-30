#!/bin/bash
# Fail if a commit in the range is missing the phone-side habit trailer:
#   Device: data | code | none
# (also accepts "Device: data, code" and similar). Jay writes it; this check
# keeps it from being dropped. Invoked from .github/workflows/checks.yml.
set -euo pipefail

TRAILER_RE='^Device:[[:space:]]*(data|code|none)([[:space:]]*[,|][[:space:]]*(data|code|none))*$'

range_spec() {
  if [ "$#" -ge 1 ]; then
    printf '%s\n' "$1"
    return
  fi
  local event="${EVENT_NAME:-}${GITHUB_EVENT_NAME:-}"
  # Prefer the explicit EVENT_NAME from the workflow; fall back to GitHub's.
  event="${EVENT_NAME:-${GITHUB_EVENT_NAME:-}}"
  if [ "$event" = pull_request ] && [ -n "${BASE_REF:-}" ]; then
    git fetch --deepen=100 origin "$BASE_REF" >/dev/null 2>&1 || true
    printf 'origin/%s..HEAD\n' "$BASE_REF"
    return
  fi
  if [ "$event" = push ] && [ -n "${BEFORE:-}" ] && [ "$BEFORE" != "0000000000000000000000000000000000000000" ]; then
    printf '%s..%s\n' "$BEFORE" "${SHA:-HEAD}"
    return
  fi
  printf '%s\n' '-1'
}

# Pass "$@" so a no-arg CI invocation falls through to the push/PR range
# (range_spec "${1:-}" would pass an empty argument and skip that logic).
if [ "$#" -ge 1 ] && [ -n "$1" ]; then
  RANGE=$(range_spec "$1")
else
  RANGE=$(range_spec)
fi
if [ "$RANGE" = '-1' ]; then
  LOG_ARGS=(-1)
else
  LOG_ARGS=("$RANGE")
fi

missing=0
checked=0
# Unique SHAs; skip empty.
while IFS= read -r sha; do
  [ -n "$sha" ] || continue
  checked=$((checked + 1))
  body=$(git log -1 --format=%B "$sha")
  if ! printf '%s\n' "$body" | grep -Eq "$TRAILER_RE"; then
    subj=$(git log -1 --format='%h %s' "$sha")
    echo "check_device_trailer: FAIL missing 'Device: data | code | none' on $subj"
    missing=$((missing + 1))
  fi
done < <(git log --format=%H "${LOG_ARGS[@]}")

if [ "$checked" -eq 0 ]; then
  echo "check_device_trailer: FAIL no commits in range $RANGE"
  exit 1
fi
if [ "$missing" -ne 0 ]; then
  echo "check_device_trailer: $missing of $checked commit(s) missing the Device trailer"
  exit 1
fi
echo "check_device_trailer: ok ($checked commit(s) in $RANGE)"
exit 0
