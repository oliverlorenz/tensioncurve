#!/usr/bin/env bash
# Einmal pro Repository ausführen, mit Admin-Rechten über `gh auth login` (Issue #66).
# Legt das Ruleset "main" an oder aktualisiert es: Änderungen nur über PRs, Pflicht-Check
# "CI result" aus GitHub Actions, kein Force-Push, kein Löschen. Admins dürfen vorbei.
#
# Anders als in .lib-typescript bleibt der Merge-Commit erlaubt: Release-PRs von dev nach main
# werden gemergt, nicht gesquasht, sonst laufen dev und main auseinander.
#
# Aufruf: scripts/setup-ruleset.sh [owner/repo]   (Standard: aktuelles Repository)

set -euo pipefail

export REPO="${1:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}"
GITHUB_ACTIONS_APP_ID=15368
REPOSITORY_ADMIN_ROLE_ID=5

RULESET="$(cat <<JSON
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [
    { "actor_id": ${REPOSITORY_ADMIN_ROLE_ID}, "actor_type": "RepositoryRole", "bypass_mode": "always" }
  ],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false,
        "allowed_merge_methods": ["merge", "squash"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "CI result", "integration_id": ${GITHUB_ACTIONS_APP_ID} }
        ]
      }
    }
  ]
}
JSON
)"

EXISTING_ID="$(gh api "repos/${REPO}/rulesets" --jq '.[] | select(.name == "main") | .id')"

if [ -n "$EXISTING_ID" ]; then
  echo "$RULESET" | gh api -X PUT "repos/${REPO}/rulesets/${EXISTING_ID}" --input - --jq '"Ruleset \(.id) in \(env.REPO) aktualisiert"'
else
  echo "$RULESET" | gh api -X POST "repos/${REPO}/rulesets" --input - --jq '"Ruleset \(.id) in \(env.REPO) angelegt"'
fi
