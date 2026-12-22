#!/usr/bin/env bash
# Usage: ./push-to-github.sh <github-username> [repo-name]
# Requires: git and the GitHub CLI (gh) logged in:  gh auth login
set -e
USER_NAME="${1:?GitHub username required}"; REPO="${2:-hayat-builder-website}"
gh repo create "$USER_NAME/$REPO" --private --source=. --remote=origin --push
echo "Repo ready: https://github.com/$USER_NAME/$REPO"
