// How the content check and the evidence check print findings that say the
// same of every passage of a volume. Where the line numbers of a whole volume
// are an estimate, a note stands on every passage cited from it, and the notes
// that say something about one passage drown among them. Those are printed as
// one line per file and volume. This is about printing alone: the counts and
// `--json` hold every finding.

interface Groupable {
  code: string;
  file: string;
  line?: number;
  path: string;
  passage?: string;
  message: string;
  /** The volume, when the finding holds for all of it and not for this passage. */
  wholeVolume?: string;
}

function summary(findings: readonly Groupable[], volume: string): string {
  const passages = new Set(findings.map((finding) => finding.path)).size;
  const notes =
    findings.length === passages ? "" : ` (${findings.length} notes)`;
  return `${passages} passages from "${volume}"${notes}: all line numbers of this text in the volume are an estimate, so the index confirms the scan page only roughly. Read each passage on its scan page, and make sure that it stands there; --json lists them one by one`;
}

/**
 * The findings as they are printed: those that hold for a whole volume as
 * one per file and volume, in the place of the first; all others unchanged.
 */
export function groupWholeVolumes<T extends Groupable>(
  findings: readonly T[],
): T[] {
  const groups = new Map<string, T[]>();
  const keyOf = (finding: T): string | null =>
    finding.wholeVolume === undefined
      ? null
      : `${finding.file}\n${finding.code}\n${finding.wholeVolume}`;
  for (const finding of findings) {
    const key = keyOf(finding);
    if (key === null) continue;
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }
  const out: T[] = [];
  for (const finding of findings) {
    const key = keyOf(finding);
    const group = key === null ? undefined : groups.get(key);
    // One alone is printed as it is, with its place.
    if (group === undefined || group.length === 1) {
      out.push(finding);
      continue;
    }
    if (group[0] !== finding) continue;
    const one = {
      ...finding,
      path: "",
      message: summary(group, finding.wholeVolume ?? ""),
    };
    delete one.line;
    delete one.passage;
    out.push(one);
  }
  return out;
}
