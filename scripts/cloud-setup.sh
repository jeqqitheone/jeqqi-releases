#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'require("node:assert/strict").ok(Number(process.versions.node.split(".")[0]) >= 24, "Use Node 24.22.1 or a compatible version satisfying package.json")'
npm ci --engine-strict
npm --prefix cloud ci --engine-strict
