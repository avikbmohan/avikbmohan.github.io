#!/usr/bin/env bash
# Refuses to publish if any site page is not password-locked, or if a page
# points at a local file that is missing from the repo.
set -euo pipefail
cd "${1:-.}"

pages=(index.html resume.html roomstride.html)
fail=0

for f in "${pages[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "::error file=$f::missing"; fail=1; continue
  fi
  # A locked page is the StatiCrypt form with the real page inside as ciphertext.
  grep -q 'staticryptEncryptedMsgUniqueVariableName' "$f" \
    || { echo "::error file=$f::not encrypted (no StatiCrypt payload)"; fail=1; }
  grep -q 'name="robots" content="noindex, nofollow"' "$f" \
    || { echo "::error file=$f::missing the noindex tag"; fail=1; }
  # Words that only appear in the unlocked pages. Seeing one means plain text leaked.
  if grep -qiE 'RoomStride|Cigna|linkedin\.com|gmail' "$f"; then
    echo "::error file=$f::plain page text found; this page would be public"; fail=1
  fi
done

# Every local file the locked pages load must exist (query strings like ?v= are ignored).
for ref in $(grep -ohE '(src|href)="[^"#:]+"' "${pages[@]}" | sed -E 's/^(src|href)="//; s/"$//; s/\?.*$//' | sort -u); do
  [[ -z "$ref" || "$ref" == /* ]] && continue
  [[ -e "$ref" ]] || { echo "::error::a page loads $ref, which is not in the repo"; fail=1; }
done

if [[ $fail -ne 0 ]]; then
  echo "Not publishing: fix the problems above."
  exit 1
fi
echo "All ${#pages[@]} pages are locked and their files are present."
