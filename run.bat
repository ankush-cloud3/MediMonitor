@echo off
cd /d "%~dp0"
java -jar run/medimonitor.jar "--spring.config.import=optional:file:./.env[.properties]" --server.address=127.0.0.1 %*
