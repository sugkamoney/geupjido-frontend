type ReportIconName =
  | 'basis'
  | 'sparkle'
  | 'earlier'
  | 'arrow-muted'
  | 'grade-one'
  | 'grade-light'
  | 'grade-dark'
  | 'grade-collecting';

export function ReportIcon({ name }: { name: ReportIconName }) {
  return <img src={`/assets/weekly-report/${name}.svg`} alt="" />;
}
