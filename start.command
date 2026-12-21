#!/bin/bash
cd "$(dirname "$0")"
(sleep 1; open "http://127.0.0.1:4173") &
if command -v node >/dev/null; then node serve.mjs 4173; else cd dist && python3 -m http.server 4173 --bind 127.0.0.1; fi
