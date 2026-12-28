#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for command in java javac node npm curl openssl; do
  command -v "$command" >/dev/null || { echo "Install $command first. See README.md."; exit 1; }
done
mkdir -p lib
base=https://repo.maven.apache.org/maven2
curl -fSL --retry 3 "$base/com/google/code/gson/gson/2.11.0/gson-2.11.0.jar" -o lib/gson.jar
curl -fSL --retry 3 "$base/com/mysql/mysql-connector-j/9.2.0/mysql-connector-j-9.2.0.jar" -o lib/mysql.jar
sha256sum -c <<'HASH'
57928d6e5a6edeb2abd3770a8f95ba44dce45f3b23b7a9dc2b309c581552a78b  lib/gson.jar
7e9941bbdcca244d878ea95bfff788fd9ba6a65af757f24be6c632930d61c7ed  lib/mysql.jar
HASH
curl -fsSL --retry 3 "$base/org/apache/tomcat/embed/tomcat-embed-core/10.1.55/tomcat-embed-core-10.1.55.jar" -o lib/tomcat.jar
curl -fsSL --retry 3 "$base/jakarta/annotation/jakarta.annotation-api/2.1.1/jakarta.annotation-api-2.1.1.jar" -o lib/annotation.jar
npm ci --no-audit --no-fund
./node_modules/.bin/playwright-core install chromium --only-shell
if [[ ! -f .env ]]; then
  umask 077
  password="Iq9!$(openssl rand -hex 18)"
  admin="Iq9!$(openssl rand -hex 12)"
  echo "Creating a new local MySQL database and account. Existing databases and accounts will not be overwritten."
  sudo mysql <<SQL
CREATE DATABASE acessiq CHARACTER SET utf8mb4;
CREATE USER 'acessiq'@'localhost' IDENTIFIED BY '$password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON acessiq.* TO 'acessiq'@'localhost';
SQL
  printf "DB_PASSWORD='%s'\nADMIN_EMAIL='admin@acessiq.local'\nADMIN_PASSWORD='%s'\n" "$password" "$admin" > .env
  echo "Administrator credentials are stored in .env. Keep this file private."
fi
echo "Ready. Start with bash run.sh"
