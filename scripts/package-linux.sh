#!/usr/bin/env bash
# Reuse electron-builder's locked AppImage runtime and packaged application,
# but replace its generated sandbox-disabling fallback before distribution.
set -euo pipefail
cd "$(dirname "$0")/.."
repo="$PWD"
command -v mksquashfs >/dev/null || { echo 'Install squashfs-tools to build the Linux AppImage' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"$repo/node_modules/.bin/electron-builder" --linux AppImage --publish never -c.directories.output="$tmp/raw"
shopt -s nullglob
images=("$tmp"/raw/*.AppImage)
test "${#images[@]}" -eq 1
image="${images[0]}"
offset=$("$image" --appimage-offset)
[[ "$offset" =~ ^[1-9][0-9]*$ ]]
test "$offset" -lt "$(stat -c %s "$image")"
(cd "$tmp"; "$image" --appimage-extract >/dev/null)
appdir="$tmp/squashfs-root"
test -x "$appdir/zero-brouser"
test -f "$appdir/chrome-sandbox"
rm -- "$appdir/AppRun"
install -m 0755 "$repo/scripts/AppRun" "$appdir/AppRun"
# Generated desktop entries must invoke the reviewed launcher, without extra flags.
for entry in "$appdir"/*.desktop; do
  sed -i 's/^Exec=.*/Exec=AppRun %U/' "$entry"
done
if grep -R --include='AppRun' --include='*.sh' --include='*.desktop' -n -- '--no-sandbox' "$appdir"; then
  echo 'Unsafe launcher: refusing to build' >&2; exit 1
fi
# Type-2 AppImage = original ELF runtime followed by SquashFS. Preserve
# the exact runtime prefix. Rebuild the filesystem without stale update metadata.
head -c "$offset" "$image" > "$tmp/runtime"
mksquashfs "$appdir" "$tmp/filesystem.squashfs" -noappend -all-root -comp gzip -processors 2 -quiet
cat "$tmp/runtime" "$tmp/filesystem.squashfs" > "$tmp/verified.AppImage"
chmod 0755 "$tmp/verified.AppImage"
test "$("$tmp/verified.AppImage" --appimage-offset)" = "$offset"
mkdir "$tmp/verify"
(cd "$tmp/verify"; "$tmp/verified.AppImage" --appimage-extract >/dev/null)
cmp "$repo/scripts/AppRun" "$tmp/verify/squashfs-root/AppRun"
test -x "$tmp/verify/squashfs-root/zero-brouser"
mkdir -p dist
mv "$tmp/verified.AppImage" "dist/$(basename "$image")"
echo 'Sandbox-preserving AppImage generated; CI launch verification still required.'
