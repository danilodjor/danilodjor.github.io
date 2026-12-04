#!/usr/bin/env bash
# One-time migration of the existing personal site. Later CMS commits deploy automatically.
set -euo pipefail
repo=danilodjor/danilodjor.github.io
project_dir=$(cd "$(dirname "$0")/.." && pwd)
cd "$project_dir"
if ! gh api user --silent; then
  if [[ ! -t 0 ]]; then
    echo "Run this command in a terminal with network access and sign in to GitHub." >&2
    exit 1
  fi
  gh auth login --hostname github.com --web --git-protocol https --scopes repo,workflow
fi

branch=$(gh api "repos/$repo" --jq '.default_branch')
pages_mode=$(gh api "repos/$repo/pages" --jq '.build_type')
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
checkout="$scratch/site"
git_auth=(git -c credential.helper= -c 'credential.helper=!gh auth git-credential')
"${git_auth[@]}" clone --quiet --depth=1 --single-branch --branch "$branch" "https://github.com/$repo.git" "$checkout"

# On a retry, use the remote version so subsequent browser edits are preserved.
pushed=false
if ! git -C "$checkout" ls-files --error-unmatch scripts/publish-github.sh >/dev/null 2>&1; then
  npm test
  npm run build
  for dir in src public tests; do
    mkdir -p "$checkout/$dir"
    rsync -a --delete --exclude=.DS_Store "$project_dir/$dir/" "$checkout/$dir/"
  done
  cp .gitignore .pages.yml astro.config.mjs package.json package-lock.json tsconfig.json README.md preview.html "$checkout/"
  mkdir -p "$checkout/scripts" "$checkout/.github/workflows"
  cp scripts/publish-github.sh "$checkout/scripts/"
  # Retire earlier Pages deployers in this checkout to prevent competing deployments.
  for workflow in "$checkout"/.github/workflows/*.{yml,yaml}; do
    if [[ -f "$workflow" ]] && grep -Eiq 'uses:[[:space:]]*(actions/deploy-pages|peaceiris/actions-gh-pages|JamesIves/github-pages-deploy-action)@' "$workflow"; then
      rm "$workflow"
    fi
  done
  cp .github/workflows/deploy.yml "$checkout/.github/workflows/"
  git -C "$checkout" add -A
  login=$(gh api user --jq '.login')
  email=$(gh api user --jq '(.id | tostring) + "+" + .login + "@users.noreply.github.com"')
  git -C "$checkout" -c "user.name=$login" -c "user.email=$email" commit -qm 'Publish personal website and browser content editor'
  started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  "${git_auth[@]}" -C "$checkout" push origin "HEAD:refs/heads/$branch"
  pushed=true
fi

event=push
if [[ "$pages_mode" != workflow || "$pushed" == false ]]; then
  if [[ "$pages_mode" != workflow ]]; then
    gh api --method PUT "repos/$repo/pages" -f build_type=workflow --silent
  fi
  started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  gh workflow run deploy.yml --repo "$repo" --ref "$branch"
  event=workflow_dispatch
fi

sha=$(git -C "$checkout" rev-parse HEAD)
for attempt in {1..30}; do
  run=$(gh run list --repo "$repo" --workflow deploy.yml --branch "$branch" --commit "$sha" --event "$event" --created ">=$started" --limit 1 --json databaseId --jq '.[0].databaseId // empty')
  if [[ -n "$run" ]]; then
    gh run watch "$run" --repo "$repo" --exit-status
    gh api "repos/$repo/pages" --jq '.html_url'
    exit 0
  fi
  sleep 4
done
echo "Source is on GitHub. Check https://github.com/$repo/actions/workflows/deploy.yml for deployment status." >&2
exit 1
