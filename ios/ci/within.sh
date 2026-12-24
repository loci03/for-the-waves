#!/bin/bash
# within.sh SECONDS COMMAND...  runs a command and gives up on it after that long: simulators sometimes never answer.
exec perl -e 'alarm shift; exec @ARGV or die "cannot run $ARGV[0]: $!"' "$@"
