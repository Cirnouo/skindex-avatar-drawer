function parseReport(output: string | null) {
  try {
    return JSON.parse(output ?? "");
  } catch {
    return null;
  }
}

export function assessLint(status: number | null, output: string | null) {
  const failure = status || 1;
  const { summary, diagnostics } = parseReport(output) ?? {};
  if (!summary || !Array.isArray(diagnostics))
    return { code: failure, text: "Missing or invalid Biome JSON report." };

  const lines = diagnostics.map((diagnostic) => {
    const { location, severity, category, message } = diagnostic ?? {};
    const { path, start } = location ?? {};
    const where = start ? `${path}:${start.line}:${start.column}` : path;
    return [where, severity, category, message].filter(Boolean).join(" ");
  });
  const { unchanged, errors, warnings, infos } = summary;
  const complete =
    [unchanged, errors, warnings, infos].every(
      (count) => Number.isSafeInteger(count) && count >= 0,
    ) &&
    unchanged > 0 &&
    summary.changed === 0 &&
    summary.skipped === 0 &&
    summary.diagnosticsNotPrinted === 0 &&
    diagnostics.length === errors + warnings + infos;
  if (complete)
    lines.push(
      `Checked files=${unchanged} errors=${errors} warnings=${warnings} infos=${infos}`,
    );
  else lines.push("Incomplete Biome scan or report.");
  if (status !== 0) lines.push(`Biome failed (exit ${status ?? "unknown"}).`);
  const clean = status === 0 && complete && diagnostics.length === 0;
  return { code: clean ? 0 : failure, text: lines.join("\n") };
}
