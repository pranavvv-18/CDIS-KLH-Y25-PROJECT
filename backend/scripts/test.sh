#!/usr/bin/env sh
# Runs the suite in four parts at once, each with its own database.
# Needs the dev dependencies and: docker compose --profile test up -d db-test
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d)
run() {
    name=$1; shift
    TEST_DATABASE_SUFFIX=$name "${PYTHON:-python}" -m pytest -q "$@" >"$out/$name" 2>&1
    echo $? >"$out/$name.code"
}
run one tests/unit tests/api/test_auth.py tests/api/test_access.py &
run two tests/api/test_workflow.py &
run three tests/api/test_files.py tests/api/test_admin.py &
run four tests/integration &
wait
failed=0
for name in one two three four; do
    if [ "$(cat "$out/$name.code")" != 0 ]; then failed=1; cat "$out/$name"; else tail -1 "$out/$name"; fi
done
rm -r "$out"
exit $failed
