#!/usr/bin/env bash
# `swag init` panics while evaluating one Go runtime const and prints a
# "failed to evaluate const" warning about the standard library on every run.
# Drop only that stdlib line; every other swag warning (duplicate @ID,
# malformed annotations, ...) still reaches the terminal, and the exit status
# is swag's own.
set -u

swag_bin=$(command -v swag || true)
if [ -z "$swag_bin" ]; then
  swag_bin="$(go env GOPATH)/bin/swag"
fi

out=$("$swag_bin" init --parseDependency --parseInternal 2>&1) && rc=0 || rc=$?
# The warning names a stdlib path, so accept both `/` and `\` separators.
printf '%s\n' "$out" | grep -v 'warning: failed to evaluate const .* at .*src[\\/]runtime[\\/]' || true
exit "$rc"
