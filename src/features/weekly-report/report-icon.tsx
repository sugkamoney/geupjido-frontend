type ReportIconName =
  | 'basis'
  | 'sparkle'
  | 'earlier'
  | 'arrow-muted'
  | 'grade-dark'
  | 'grade-collecting'
  | 'report'
  | 'info';

export function ReportIcon({ name }: { name: ReportIconName }) {
  return <img src={`/assets/weekly-report/${name}.svg`} alt="" />;
}
