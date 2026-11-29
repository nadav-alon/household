# Restore drill

How to export a Household, load the dump back, and check nothing changed, against the Firestore
emulator, so the first real restore isn't the first time anyone has run one. Nothing here touches a
real project: `FIRESTORE_EMULATOR_HOST` points the Admin SDK at the emulator, and the project id is
a `demo-` one.

## The commands

- `npm run export -- --project <id> --out <dir>` dumps every collection, subcollections included,
  one JSON file per collection.
- `npm run restore -- --project <id> --in <dir> [--overwrite]` loads such a directory into the project.
  It refuses a target that already holds any collection. `--overwrite` allows it: each exported
  document replaces the document at its path, and documents the export doesn't list stay. A restore
  never deletes, so to get a project to exactly the export's state, empty it first.

## The drill

1. **Start the emulator.** In a clone after `npm ci`, run
   `npx firebase emulators:start --only firestore --project demo-drill`. Leave it running; the
   Firestore emulator listens on `127.0.0.1:8090` (`firebase.json`).
2. **Point the scripts at it.** In a second terminal:
   `export FIRESTORE_EMULATOR_HOST=127.0.0.1:8090`.
3. **Seed some data.** Run a local kit scenario against the same emulator, or write a few
   documents through the emulator UI. Use data with a Timestamp and a reference in it, since those
   are what the format has to carry.
4. **Export.** `npm run export -- --project demo-drill --out /tmp/drill-dump`. It prints how many
   collections it wrote; `ls /tmp/drill-dump` shows one `<collection path>.json` each.
5. **Wipe.** Clear the emulator's data:
   `curl -X DELETE 'http://127.0.0.1:8090/emulator/v1/projects/demo-drill/databases/(default)/documents'`.
6. **Restore.** `npm run restore -- --project demo-drill --in /tmp/drill-dump`. It prints how many
   documents it wrote.
7. **Check the refusal.** Run step 6 again. It fails naming the collections already there; that is the
   guard working. Add `--overwrite` to restore over them anyway.
8. **Compare.** Export again to `/tmp/drill-after` and `diff -r /tmp/drill-dump /tmp/drill-after`.
   No output means every document equals the original.

`test/rules/restore.test.ts` runs steps 4, 5, 6 and 8 on every `npm run test:rules`, comparing the
documents through the Admin SDK and the two exports' files byte for byte. It checks the refusal of
step 7 on a target edited by hand, not on a repeated clean restore.

## Against a real project

The same two commands work with Admin SDK credentials (as `npm run deploy` uses) and
`FIRESTORE_EMULATOR_HOST` unset. Restore into a new, empty project, not over the live one, and
run the drill above first.
