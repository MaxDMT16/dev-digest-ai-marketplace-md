#!/bin/bash
# Builds the workspace of a case: the sample project plus one spec, committed on a feature branch.
# Usage: scaffold.sh <spec-name>   (a file in specs/, without the date and .md)
# `claude plugin eval --scaffold` starts it in an empty temporary folder.
set -euo pipefail
shared="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -n "$(ls -A .)" ]; then echo "scaffold: $PWD is not empty" >&2; exit 1; fi

cp -R "$shared/project/." .
mkdir -p docs/specs
cp "$shared"/specs/*-"$1".md docs/specs/

git init -q -b main
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -qm "Sample project"
git switch -qc "feat/$1"
