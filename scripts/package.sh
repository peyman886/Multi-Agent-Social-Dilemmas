#!/usr/bin/env bash
# Builds the course submission zip (MA_HW2_[firstName]_[lastName]_[StudentId].zip) from the committed tree.
# It contains notebook.ipynb, logs/, report/report.pdf (+ .html) and the full source; never .env or node_modules.
set -euo pipefail
cd "$(dirname "$0")/.."
name="MA_HW2_Peyman_Naseri_405922512"
mkdir -p dist
git archive --format=zip --prefix="$name/" -o "dist/$name.zip" HEAD
echo "dist/$name.zip"
