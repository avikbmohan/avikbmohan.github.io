#!/usr/bin/env bash
# Refuses to publish if a site page is missing, still password-locked, hidden from
# search engines, or loads a local file that is not in the repo.
set -euo pipefail
cd "${1:-.}"

pages=(index.html resume.html roomstride.html contact.html)
fail=0

for f in "${pages[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "::error file=$f::missing"; fail=1; continue
  fi
  if grep -qi 'staticrypt' "$f"; then
    echo "::error file=$f::still password-locked"; fail=1
  fi
  if grep -qi 'noindex' "$f"; then
    echo "::error file=$f::hidden from search engines"; fail=1
  fi
done

# Every local file the pages load or link to must exist (?v= and #anchors are ignored).
for ref in $(grep -ohE '(src|href)="[^"#:]+["#]' "${pages[@]}" | sed -E 's/^(src|href)="//; s/["#?].*$//' | sort -u); do
  [[ -e "$ref" ]] || { echo "::error::a page uses $ref, which is not in the repo"; fail=1; }
done
[[ -e share.png ]] || { echo "::error::share.png is missing"; fail=1; }

if [[ $fail -ne 0 ]]; then
  echo "Not publishing: fix the problems above."
  exit 1
fi
echo "All ${#pages[@]} pages are public and their files are present."
