#!/bin/sh
# Lists the repository files install.sh downloads onto the server. Run from the repository root
# after adding or removing files under moodle/theme, moodle/local or the seed media, then commit.
cd "$(dirname "$0")/../../.." || exit 1
{
  git ls-files moodle/theme/bloomymarsh moodle/local moodle/cli/seed_projects.php moodle/cli/seed_casestudy.php moodle/casestudies moodle/projects.json
  python3 -c "import json; [print(f) for p in json.load(open('moodle/projects.json')) for f in (p.get('image'), p.get('video')) if f]"
  python3 -c "import json,glob; [print(c['image']) for f in sorted(glob.glob('moodle/casestudies/*.json')) for c in [json.load(open(f))] if c.get('image')]"
} | sort -u > moodle/deploy/gcp/files.txt
