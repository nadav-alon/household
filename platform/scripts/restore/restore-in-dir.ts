declare const restoreInDirBrand: unique symbol;

/** The export directory `npm run restore` loads, as passed to `--in`. */
export type RestoreInDir = string & { readonly [restoreInDirBrand]: true };

/** A non-empty value that isn't another flag, which a forgotten `--in` value would otherwise swallow. */
export function isRestoreInDir(value: string): value is RestoreInDir {
  return value !== "" && !value.startsWith("--");
}

export function restoreInDir(value: string): RestoreInDir {
  if (!isRestoreInDir(value)) {
    throw new Error(`Not a directory for --in: ${JSON.stringify(value)}`);
  }
  return value;
}
