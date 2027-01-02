export function IconBtn({
  onClick,
  danger,
  label,
  children,
}: {
  onClick: () => void;
  danger?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors ${
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-mist"
      }`}
    >
      {children}
    </button>
  );
}
