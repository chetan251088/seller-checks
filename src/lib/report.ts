export function plainReport(title: string, sections: Array<{ heading?: string; lines: string[] }>): string {
  const out = [title, ""];
  for (const section of sections) {
    if (section.heading) out.push(section.heading, "");
    out.push(...section.lines, "");
  }
  return `${out.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
