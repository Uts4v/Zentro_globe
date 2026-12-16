import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { posCreateCustomer, posSearchCustomers, type PosCustomer } from "../api";
import { MerchantModal } from "@/shared/components/MerchantModal";
import { Button } from "@/shared/components/ui/button";
import { DialogClose } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";

interface CustomerLookupProps {
  onSelect: (customer: PosCustomer) => void;
  onDismiss?: () => void;
  inline?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function CustomerLookup({
  onSelect,
  onDismiss,
  inline,
  disabled,
  autoFocus,
}: CustomerLookupProps) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ term: string; customers: PosCustomer[] | null }>();
  const [adding, setAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const term = query.trim();
  const customers = result?.term === term ? result.customers : undefined;
  const showResults = term.length >= 2 && !disabled && !adding;

  useEffect(() => {
    if (disabled || term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      posSearchCustomers(term, controller.signal).then(
        (customers) => {
          if (!controller.signal.aborted) setResult({ term, customers });
        },
        () => {
          if (!controller.signal.aborted) setResult({ term, customers: null });
        },
      );
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [disabled, term]);

  function dismiss() {
    setQuery("");
    setResult(undefined);
    onDismiss?.();
  }

  const addButton = (
    <Button type="button" variant="outline" aria-haspopup="dialog" onClick={() => setAdding(true)}>
      Add customer
    </Button>
  );

  return (
    <>
      <div
        className={inline ? "relative min-w-0 flex-1" : "space-y-2"}
        onBlur={(event) => {
          if (inline && !adding && !event.currentTarget.contains(event.relatedTarget)) dismiss();
        }}
        onKeyDown={(event) => {
          if (inline && event.key === "Escape") {
            event.stopPropagation();
            input.current?.focus();
            dismiss();
          }
        }}
      >
        <Input
          ref={input}
          autoFocus={autoFocus}
          aria-label="Search customer"
          aria-controls={showResults ? resultsId : undefined}
          autoComplete="off"
          disabled={disabled}
          placeholder={disabled ? "Customer search offline" : "Search customer"}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {showResults && (
          <div
            id={resultsId}
            role="region"
            aria-label="Customer search results"
            className={`max-h-[40dvh] overflow-y-auto rounded-lg border border-border bg-popover p-1 ${inline ? "absolute inset-x-0 top-full z-30 mt-1 shadow-md" : ""}`}
            onMouseDown={(event) => {
              // Keep the search focused until a pointer click selects a result.
              if (inline && event.target instanceof Element && event.target.closest("button")) {
                event.preventDefault();
              }
            }}
          >
            {customers === undefined ? (
              <p role="status" className="p-2 text-sm text-muted-foreground">
                Searching…
              </p>
            ) : customers === null ? (
              <p role="alert" className="p-2 text-sm text-destructive">
                Customer search failed.
              </p>
            ) : customers.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 p-1.5">
                <p role="status" className="text-sm text-muted-foreground">
                  No customers found
                </p>
                {inline && addButton}
              </div>
            ) : (
              customers.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => onSelect(customer)}
                  className="block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent"
                >
                  <span className="block truncate font-medium">
                    {customer.full_name || customer.email || customer.phone}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[customer.phone || customer.email, customer.membership_number]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {!inline && (
                    <span className="block text-xs text-muted-foreground">
                      {customer.loyalty_points} pts · {customer.total_orders} orders
                      {customer.tier ? ` · ${customer.tier}` : ""}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        )}
        {!inline && addButton}
      </div>
      {adding && (
        <AddCustomerDialog
          term={term}
          disabled={disabled}
          onSelect={onSelect}
          onClose={() => setAdding(false)}
          restoreFocus={() => input.current?.focus({ preventScroll: true })}
        />
      )}
    </>
  );
}

function AddCustomerDialog({
  term,
  disabled,
  onSelect,
  onClose,
  restoreFocus,
}: {
  term: string;
  disabled?: boolean;
  onSelect: (customer: PosCustomer) => void;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const emailSearch = term.includes("@");
  const nameDefault = emailSearch || /^[+\d\s().-]+$/.test(term) ? "" : term;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || disabled) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const full_name = String(fields.get("name") ?? "").trim();
    const contact = String(fields.get("contact") ?? "").trim();
    if (!full_name || !contact) {
      setError("Enter a name and a phone number or email.");
      return;
    }
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      const customer = await posCreateCustomer({
        full_name,
        ...(contact.includes("@") ? { email: contact } : { phone: contact }),
      });
      if (form.isConnected) onSelect(customer);
    } catch (error) {
      if (form.isConnected)
        setError(error instanceof Error ? error.message : "Could not add customer.");
    } finally {
      pending.current = false;
      if (form.isConnected) setSaving(false);
    }
  }

  return (
    <MerchantModal
      isOpen
      title="Add customer"
      size="max-w-sm"
      dismissible={!saving}
      onClose={() => {
        if (!pending.current) onClose();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus();
      }}
    >
      <form className="space-y-3" onSubmit={submit}>
        <label className="block space-y-1 text-sm">
          <span>Full name</span>
          <Input
            name="name"
            autoComplete="name"
            defaultValue={nameDefault}
            required
            readOnly={saving}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Phone or email</span>
          <Input name="contact" defaultValue={emailSearch ? term : ""} required readOnly={saving} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={saving}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={disabled || saving}>
            {saving ? "Adding…" : "Add & link"}
          </Button>
        </div>
      </form>
    </MerchantModal>
  );
}

export default function CustomerSearchModal({
  onSelect,
  onClose,
}: {
  onSelect: (customer: PosCustomer) => void;
  onClose: () => void;
}) {
  return (
    <MerchantModal isOpen title="Select Customer" size="max-w-md" onClose={onClose}>
      <CustomerLookup onSelect={onSelect} />
    </MerchantModal>
  );
}
