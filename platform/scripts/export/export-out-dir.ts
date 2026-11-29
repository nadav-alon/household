declare const exportOutDirBrand: unique symbol;

/** The directory `npm run export` writes its dump into, as passed to `--out`. */
export type ExportOutDir = string & { readonly [exportOutDirBrand]: true };

/** A non-empty value that isn't another flag, which a forgotten `--out` value would otherwise swallow. */
export function isExportOutDir(value: string): value is ExportOutDir {
  return value !== "" && !value.startsWith("--");
}

export function exportOutDir(value: string): ExportOutDir {
  if (!isExportOutDir(value)) {
    throw new Error(`Not a directory for --out: ${JSON.stringify(value)}`);
  }
  return value;
}
