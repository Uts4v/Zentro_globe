export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: any;
}) {
  return (
    <div className="glass-strong rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="numeric font-display mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function StatRow({
  label,
  value,
  hint,
  bold,
}: {
  label: string;
  value: string;
  hint?: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-mist px-4 py-2.5">
      <div>
        <p className={`text-sm ${bold ? "font-medium" : ""} text-foreground`}>{label}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      <p className={`numeric text-sm ${bold ? "font-bold" : "font-medium"} text-foreground`}>
        {value}
      </p>
    </div>
  );
}
