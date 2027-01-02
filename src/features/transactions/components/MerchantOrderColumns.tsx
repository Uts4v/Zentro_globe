export function Column({
  title,
  count,
  accent,
  children,
}: {
  title: string;
  count: number;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-muted/55 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-3 px-2 py-1.5">
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        <span
          className={`grid h-6 min-w-6 place-items-center rounded-full px-2 text-[11px] font-medium ${
            accent ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
          }`}
        >
          {count}
        </span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">{children}</div>
    </section>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="col-span-full rounded-lg border border-dashed border-border bg-card/70 px-3 py-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
