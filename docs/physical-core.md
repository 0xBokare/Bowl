# Kali x64 acceptance

Use a normal non-root account, separate test profile and synthetic records. Keep the Chromium sandbox enabled. Run these from the folder containing the retrieved internal archive.

```sh
umask 077
unzip -tq Bowl-Core-Automation-Kali-x64.zip
kit=$(mktemp -d)
unzip -q Bowl-Core-Automation-Kali-x64.zip -d "$kit"
cd "$kit"
sha256sum -c SHA256SUMS
cat REVISIONS
chmod u+x Bowl.AppImage bin/bowl
python3 -m http.server 8766 --bind 127.0.0.1 --directory examples/registration/site &
site=$!
```

Follow the README installation block in this shell. Skip the second instance of the 8766 server. Stop it with `kill "$site"` when finished. Keep the working copy separate from the original verified archive.

- Verify the profile name before importing anything. Open the mixed roster with the supplied rules. Check 101 and 102, 75.00 and 82.00.
- Compare the source, rejected rows and output. Review a two-record mapping. Check the displayed target before each action. Compare the actual roll-specific receipts.
- Open Settings while Data floats. Check the imported rows, keyboard focus and restored tab. Move the tool between monitors. Save plans before changing tools or documents.
- Test interruption on fresh synthetic copies and reconcile any pending row in the destination. Confirm no duplicate.
- Serve the catalog as described in README. Check two items and 1798.50 across outputs. Verify existing destinations stay unchanged.
- Record versions, peak memory and idle CPU, display size, permission decisions and failures on i3-4130, 8 GB, Kali x64. Exit the practice profile normally.

## Isolated smoke check

In the extracted internal kit run `python3 -I bin/kali-check.py --check-only` for offline checksum, version pin and disk preparation checks. Run `python3 -I bin/kali-check.py` from a normal desktop account for a new named profile and a loopback page on a random port. Check the Practice registration page, fill R001 and score 51 under Roster lookup and confirm one new receipt. Repeat the submission and check that the page reports a duplicate without adding a second receipt. Close the test browser. The runner leaves this named profile available for inspection. A page request alone does not prove rendering or correct form behavior. Use the separate fixed-port walkthrough above for the sample scripts that require port 8766.
