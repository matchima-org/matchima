#!/usr/bin/env bash
# Matchima's local CI: what .github/workflows/ci.yml runs, plus the Playwright e2e on the dev stack. Moved here from the
# burapha umbrella's scripts/ci-local.sh (target `matchima`, 13 Dec 2026) on 18 Dec 2026, when the owner moved
# everything about matchima out of the umbrella into this repo. The umbrella's target `matchima` still runs THIS script
# (from ~/Repositories/Matchima, CORE_HOME_MATCHIMA overrides) and writes the PASS proof core reads before a deploy
# (~/.ci-local/matchima/<sha>.json); see platform/README.md.
#
#   scripts/ci-local.sh            run every step; exit 0 = PASS, 1 = FAIL (the failed step is in $LOG_DIR/FAILED)
#
# Steps: a THROWAWAY postgres:16 on 127.0.0.1:5448 · pnpm install --frozen-lockfile (CI_LOCAL_SKIP_INSTALL=1 skips) ·
# format:check · turbo lint typecheck test build · pnpm audit (high) · then the e2e: a THROWAWAY SeaweedFS (s3) on 9100, a
# fresh database matchima_e2e migrated and seeded, `pnpm dev` (web 3000, api 4000: the ports the Playwright config
# uses), every spec file · then the same twice more, each on its own fresh database: with ลานสนทนา switched on
# (BOARD_ENABLED, e2e-board/), and with ห้องสนทนาสด too (LIVE_ENABLED, e2e-live/) on a THROWAWAY LiveKit server, the open
# source one, on 55880-55882. Both switches are off everywhere else. Refuses to start when 5448, 3000, 4000, 9100 or a
# LiveKit port is taken. Logs: $LOG_DIR (MATCHIMA_CI_LOG_DIR).
#
# Never 127.0.0.1:5432 (on the owner's workstation that port can be an ssh tunnel to production): the .env.example
# DATABASE_URL lines are dropped and only the 5448 URLs are exported. The JWT values below are test-only.
set -uo pipefail
DIR=$(cd "$(dirname "$0")/.." && pwd)
LOG_DIR=${MATCHIMA_CI_LOG_DIR:-${TMPDIR:-/tmp}/matchima-ci/$(date +%Y%m%d-%H%M%S)}
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/matchima.log"
PG_CONTAINER="ci-local-matchima-pg-$$"
PG_PORT=5448
S3_CONTAINER="ci-local-matchima-s3-$$"
LIVE_CONTAINER="ci-local-matchima-livekit-$$"
DEV_PID=""
DEV_SERVERS=""
FAIL_STEP=""

cleanup() {
  if [ -n "$DEV_PID" ]; then kill "$DEV_PID" 2>/dev/null; pkill -P "$DEV_PID" 2>/dev/null; wait "$DEV_PID" 2>/dev/null; fi
  # shellcheck disable=SC2086  # a list of pids
  [ -z "$DEV_SERVERS" ] || kill $DEV_SERVERS 2>/dev/null
  docker rm -fv "$PG_CONTAINER" "$S3_CONTAINER" "$LIVE_CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'echo; echo "interrupted"; exit 130' INT TERM

port_busy() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1 || lsof -nP -iUDP:"$1" >/dev/null 2>&1; }

# start_dev <log>: `pnpm dev` in the background until web and api answer; a step of its own, because without it nothing
# after it is tested. stop_dev: end it and wait for its two ports.
# Both ports were free when the run began, so the two listeners are this run's own servers: their pids are kept, and
# stop_dev ends them by pid if they are still there 10 seconds after `pnpm dev` was told to stop.
start_dev() {
  pnpm dev >"$LOG_DIR/$1" 2>&1 &
  DEV_PID=$!
  for _ in $(seq 1 120); do curl -s -o /dev/null http://127.0.0.1:3000/ && curl -s -o /dev/null http://127.0.0.1:4000/health/ready && break; sleep 1; done
  DEV_SERVERS=$(lsof -nP -t -iTCP:3000 -sTCP:LISTEN 2>/dev/null; lsof -nP -t -iTCP:4000 -sTCP:LISTEN 2>/dev/null)
  step "dev stack answers" sh -c "curl -sf -o /dev/null http://127.0.0.1:3000/ && curl -sf -o /dev/null http://127.0.0.1:4000/health/ready"
}
stop_dev() {
  kill "$DEV_PID" 2>/dev/null; pkill -P "$DEV_PID" 2>/dev/null; wait "$DEV_PID" 2>/dev/null; DEV_PID=""
  for i in $(seq 1 30); do
    if ! port_busy 3000 && ! port_busy 4000; then DEV_SERVERS=""; return 0; fi
    # shellcheck disable=SC2086  # a list of pids
    if [ "$i" -eq 10 ] && [ -n "$DEV_SERVERS" ]; then kill $DEV_SERVERS 2>/dev/null; fi
    sleep 1
  done
  return 1
}

# step <name> <command...>: run quietly into the log; on failure remember the step's name.
step() {
  local name=$1; shift
  printf '  %-34s' "$name"
  echo "=== $name: $*" >>"$LOG"
  if "$@" >>"$LOG" 2>&1; then echo ok; return 0; fi
  echo FAIL; FAIL_STEP=$name; return 1
}

finish() {
  if [ -z "$FAIL_STEP" ]; then rm -f "$LOG_DIR/FAILED"; echo "matchima: PASS (log: $LOG)"; exit 0; fi
  echo "$FAIL_STEP" >"$LOG_DIR/FAILED"; echo "matchima: FAIL at $FAIL_STEP (log: $LOG)"; exit 1
}

cd "$DIR" || exit 1
[ -f pnpm-lock.yaml ] || { FAIL_STEP="no pnpm-lock.yaml in $DIR"; finish; }
for p in "$PG_PORT" 3000 4000 9100 55880 55881 55882; do
  if port_busy "$p"; then echo "  port $p is taken"; FAIL_STEP="port $p busy"; finish; fi
done

export DATABASE_URL="postgresql://matchima:ci_local@127.0.0.1:$PG_PORT/matchima_test" \
  TEST_DATABASE_URL="postgresql://matchima:ci_local@127.0.0.1:$PG_PORT/matchima_test" \
  JWT_SECRET=ci-local-secret-0123456789abcdef0123456789abcdef \
  ADMIN_JWT_SECRET=ci-local-admin-secret-0123456789abcdef0123456789 \
  STORAGE_DRIVER=memory API_URL=http://localhost:4000
step "postgres:16 on 127.0.0.1:$PG_PORT" \
  docker run -d --rm --name "$PG_CONTAINER" -p "127.0.0.1:$PG_PORT:5432" \
    -e POSTGRES_USER=matchima -e POSTGRES_PASSWORD=ci_local -e POSTGRES_DB=matchima_test postgres:16 &&
step "pg_isready" sh -c "for i in \$(seq 1 60); do docker exec $PG_CONTAINER pg_isready -U matchima >/dev/null 2>&1 && exit 0; sleep 1; done; exit 1" &&
if [ "${CI_LOCAL_SKIP_INSTALL:-}" != 1 ]; then step "pnpm install --frozen-lockfile" pnpm install --frozen-lockfile; fi &&
# A fresh checkout has no Prisma client: turbo runs `test` after ^build only, not after the api's own build (which is
# where `prisma generate` runs), so generate it first (18 Dec 2026: the first run from a new worktree failed 74 tests).
step "prisma generate" pnpm --filter @matchima/api exec prisma generate &&
step "format:check" pnpm format:check &&
step "lint typecheck test build" pnpm turbo lint typecheck test build &&
step "audit (high)" pnpm audit --audit-level high
[ -z "$FAIL_STEP" ] || finish

# The e2e stack is a developer's: apps/*/.env from the repo's .env.example (git-ignored, local values, no secret) and S3
# storage on a THROWAWAY SeaweedFS on 9100 (compose.dev.yml's s3). The database the unit tests used is not reused: a
# fresh database (matchima_e2e) is migrated and seeded with that storage.
[ -e apps/api/.env ] || grep -vE '^(TEST_)?DATABASE_URL=' apps/api/.env.example >apps/api/.env
[ -e apps/web/.env ] || cp apps/web/.env.example apps/web/.env
export STORAGE_DRIVER=s3
step "seaweedfs (s3) on 127.0.0.1:9100" \
  docker run -d --rm --name "$S3_CONTAINER" -p 127.0.0.1:9100:9000 -v "$DIR/scripts/s3-local.json:/etc/seaweedfs/s3.json:ro" \
    chrislusf/seaweedfs:4.50 server -dir=/data -s3 -s3.port=9000 -s3.config=/etc/seaweedfs/s3.json -ip.bind=0.0.0.0 &&
step "s3 ready" sh -c "for i in \$(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:9100/ && exit 0; sleep 1; done; exit 1"
[ -z "$FAIL_STEP" ] || finish

# e2e <database> <step name> <package script> [playwright arguments]: a fresh database, migrated and seeded with the
# switches that are set now, `pnpm dev` with the same, the spec files, and `pnpm dev` ended again. Does nothing once a
# step has failed.
e2e() {
  [ -z "$FAIL_STEP" ] || return 0
  local db=$1 name=$2; shift 2
  export DATABASE_URL="postgresql://matchima:ci_local@127.0.0.1:$PG_PORT/$db" \
    TEST_DATABASE_URL="postgresql://matchima:ci_local@127.0.0.1:$PG_PORT/$db"
  step "createdb $db" docker exec "$PG_CONTAINER" createdb -U matchima "$db" &&
  step "migrate + seed" sh -c "pnpm --filter @matchima/api exec prisma migrate deploy && pnpm db:seed" &&
  start_dev "$db.log" &&
  step "$name" pnpm --filter @matchima/web "$@"
  [ -z "$DEV_PID" ] || stop_dev || FAIL_STEP=${FAIL_STEP:-"pnpm dev did not stop"}
}

# Three parts, each with a `pnpm dev` of its own. In one piece `next dev` slowed down over the run, from 0.3 s to build a
# page to 30 s, and the last tests ran out of time (25 Dec 2026, twice at 347 of 348); a new server is fast again. No
# test can fall between the parts: the first is every file but site-shell, the others are site-shell with and without
# the same pattern.
SHELL_TESTS='shell . banned words'
OTHER_SPECS=$(cd apps/web && ls e2e/*.spec.ts | grep -v '/site-shell\.spec\.ts$')
# shellcheck disable=SC2086  # a list of files
e2e matchima_e2e "e2e 1/3 (all but site-shell)" e2e $OTHER_SPECS
e2e matchima_e2e_2 "e2e 2/3 (site-shell: the frame)" e2e e2e/site-shell.spec.ts --grep "$SHELL_TESTS"
e2e matchima_e2e_3 "e2e 3/3 (site-shell: the rest)" e2e e2e/site-shell.spec.ts --grep-invert "$SHELL_TESTS"

# ลานสนทนา (docs/PRD.md §15) is off in the run above, as it is in production. The limits are test values: the owner has
# not set the real ones (DECISIONS MO-11).
export BOARD_ENABLED=true BOARD_IMAGE_MAX_COUNT=3 BOARD_IMAGE_MAX_MB=5 BOARD_AUDIO_MAX_MINUTES=5 BOARD_AUDIO_MAX_MB=8 \
  BOARD_VIDEO_HOSTS=video.example.com BOARD_READER_DELAY_HOURS=48
e2e matchima_e2e_board "e2e:board (BOARD_ENABLED=true)" e2e:board

# ห้องสนทนาสด (§16) with real sound. The key is the one in scripts/livekit-local.yaml, a test value everybody can read.
export LIVE_ENABLED=true LIVE_AUDIO_PROVIDER=livekit LIVEKIT_URL=ws://127.0.0.1:55880 LIVE_HOST_GRACE_SECONDS=15 LIVE_ROOM_MAX_LISTENERS=50 \
  LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET="$(sed -n 's/^  devkey: //p' "$DIR/scripts/livekit-local.yaml")"
if [ -z "$FAIL_STEP" ]; then
  step "livekit on 127.0.0.1:55880" \
    docker run -d --rm --name "$LIVE_CONTAINER" -p 127.0.0.1:55880:55880 -p 127.0.0.1:55881:55881 -p 127.0.0.1:55882:55882/udp \
      -v "$DIR/scripts/livekit-local.yaml:/etc/livekit.yaml:ro" livekit/livekit-server:v1.14.1 --config /etc/livekit.yaml &&
  step "livekit ready" sh -c "for i in \$(seq 1 60); do curl -sf -o /dev/null http://127.0.0.1:55880/ && exit 0; sleep 1; done; exit 1"
fi
e2e matchima_e2e_live "e2e:live (LIVE_ENABLED=true)" e2e:live

# The e2e rewrites docs/screenshots: put them back so the proof sees the clean commit (one pathspec per call: a path the
# repo does not track, like next-env.d.ts here, would make git restore nothing at all).
git -C "$DIR" checkout -q -- docs/screenshots 2>/dev/null
finish
