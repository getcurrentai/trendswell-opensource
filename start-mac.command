#!/bin/bash
# Double-click this file to open TrendSwell from the code on a Mac.
# It installs Node.js if it is missing (with Homebrew), then everything else,
# then starts.
cd "$(dirname "$0")" || exit 1

check_node() {
  command -v node >/dev/null 2>&1 &&
    node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]===22&&v[1]>=13)?0:1)"
}

if ! check_node && command -v brew >/dev/null 2>&1; then
  echo "TrendSwell needs Node.js 22.13 or newer. Installing it now ..."
  brew install node@22
  PATH="$(brew --prefix node@22)/bin:$PATH"
  export PATH
fi

if ! check_node; then
  echo "Please install Node.js from https://nodejs.org, then open this file again."
  exit 1
fi

npm run desktop
