interface Candidate {
  version: string;
  baseline: string;
  head: string;
  expectedCommit: string;
  sha256: string;
  expectedDigest: string;
  dirty: boolean;
}

function stable(version: string) {
  if (!/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version))
    throw new Error("Expected a stable MAJOR.MINOR.PATCH version");
  return version.split(".").map(BigInt);
}

export function checkCandidate(input: Candidate) {
  if (
    input.dirty ||
    !/^[a-f0-9]{40}$/.test(input.expectedCommit) ||
    input.head !== input.expectedCommit
  )
    throw new Error("Expected a clean checkout at the validated commit");
  if (
    !/^[a-f0-9]{64}$/.test(input.expectedDigest) ||
    input.sha256 !== input.expectedDigest
  )
    throw new Error(
      "Production ZIP digest differs from the approved candidate",
    );
  const next = stable(input.version);
  if (input.baseline === "first") return;
  const previous = stable(input.baseline);
  const difference = next.findIndex(
    (value, index) => value !== previous[index],
  );
  if (difference < 0 || (next[difference] ?? 0n) < (previous[difference] ?? 0n))
    throw new Error("Version must exceed the published stable baseline");
}
