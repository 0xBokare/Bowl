#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/home/.pki/nssdb" "$tmp/home/.local/share" "$tmp/home/.config"
ln -s "$tmp/home/.pki" "$tmp/home/.local/share/pki"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=Zero isolated test CA' -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout "$tmp/ca.key" -out "$tmp/ca.crt" 2>/dev/null
for kind in valid mismatch; do
  san=IP:127.0.0.1
  if [[ $kind == mismatch ]]; then san=DNS:unrelated.invalid; fi
  openssl req -new -newkey rsa:2048 -nodes -subj '/CN=Zero fixture' -keyout "$tmp/$kind.key" -out "$tmp/$kind.csr" 2>/dev/null
  printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nbasicConstraints=critical,CA:FALSE\n' "$san" > "$tmp/$kind.ext"
  openssl x509 -req -in "$tmp/$kind.csr" -CA "$tmp/ca.crt" -CAkey "$tmp/ca.key" -CAcreateserial -days 1 -extfile "$tmp/$kind.ext" -out "$tmp/$kind.crt" 2>/dev/null
done
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=Untrusted fixture' -addext 'subjectAltName=IP:127.0.0.1' -keyout "$tmp/untrusted.key" -out "$tmp/untrusted.crt" 2>/dev/null
certutil -N --empty-password -d "sql:$tmp/home/.pki/nssdb"
certutil -A -d "sql:$tmp/home/.pki/nssdb" -n 'Zero fixture CA' -t 'C,,' -i "$tmp/ca.crt"
HOME="$tmp/home" XDG_DATA_HOME="$tmp/home/.local/share" XDG_CONFIG_HOME="$tmp/home/.config" ZERO_HTTPS_FIXTURE="$tmp" timeout --signal=TERM --kill-after=5s 90s ./node_modules/.bin/electron tests/https-fixture.cjs
