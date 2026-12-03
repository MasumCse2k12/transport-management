#!/usr/bin/env bash
# Print the value of KEY from a dotenv file (last occurrence wins).
# Strips surrounding quotes, inline " # comments" and Windows CR. Missing key → empty output.
# Usage: deploy/envget.sh KEY FILE
set -euo pipefail
key=$1 file=$2
line=$(tr -d '\r' < "$file" | grep -E "^${key}=" | tail -n1 || true)
v=${line#*=}
case "$v" in
  \"*) v=${v#\"}; v=${v%%\"*} ;;
  \'*) v=${v#\'}; v=${v%%\'*} ;;
  *)   v=$(printf '%s' "$v" | sed -E 's/[[:space:]]+#.*$//; s/[[:space:]]+$//') ;;
esac
printf '%s' "$v"
