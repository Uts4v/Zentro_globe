// Editorial storefront drawing, not a venue or product preview.
export function CafeIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 350"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M26 67V36h31m366 0h31v31m0 216v31h-31m-366 0H26v-31" opacity=".42" />
      <circle cx="240" cy="172" r="128" opacity=".22" />
      <circle cx="377" cy="70" r="24" className="fill-[var(--brass,var(--gold))] stroke-none" />
      <path d="M76 104h20m-10-10v20m312 96h14m-7-7v14M98 61h8m-4-4v8" opacity=".65" />

      <path d="M117 133v-30h246v30M112 102h256m-236 0v-9h216v9" />
      <path d="M140 133v-17H340v17" opacity=".5" />
      <path d="M228 124h24m-12-5v10" />
      <path d="m116 135-29 47h306l-29-47H116Z" className="fill-current/12" />
      <path
        d="m143 135-23 47h29l19-47zm46 0-9 47h30l5-47zm44 0-1 47h29l-4-47zm44 0 9 47h29l-14-47zm46 0 19 47h28l-23-47z"
        className="fill-[var(--brass,var(--gold))] stroke-none"
      />
      <path d="M87 182c0 18 31 18 31 0 0 18 30 18 30 0 0 18 31 18 31 0 0 18 30 18 30 0 0 18 31 18 31 0 0 18 31 18 31 0 0 18 30 18 30 0 0 18 31 18 31 0 0 18 30 18 30 0 0 18 31 18 31 0" />
      <path d="M106 196v89m268-89v89M78 285h324M102 295h276m-226 10h176" />
      <path d="M128 212h75v48h-75zM277 212h75v48h-75zM221 285v-73h38v73m-30-51v-15h22v42h-22v-20" />
      <path d="M165.5 212v48m149-48v48m-186.5-24h75m74 0h75M125 265h81m68 0h81" />
      <path d="M139 228l11-11m24 33 9-9m108-13 11-11m23 33 9-9" opacity=".55" />
      <path d="M211 285h58m-64 5h70m-80 5h90M248 269h3" />

      <path d="M61 283h21l5-27H56l5 27Zm10-27v-16m0 9c-8 0-13-5-14-12 7 0 12 5 14 12Zm0 0c2-8 8-12 15-13-1 9-7 13-15 13Z" />
      <path d="M389 248h37m-19 0v37m-10 0h20m-22-41h10c3 0 5-3 5-7v-3h-17v3c0 4 2 7 5 7m12-8h4c2 0 2 4-2 4h-2" />
    </svg>
  );
}
