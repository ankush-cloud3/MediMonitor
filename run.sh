#!/bin/sh
cd "$(dirname "$0")" || exit 1
exec java -jar run/medimonitor.jar '--spring.config.import=optional:file:./.env[.properties]' --server.address=127.0.0.1 "$@"