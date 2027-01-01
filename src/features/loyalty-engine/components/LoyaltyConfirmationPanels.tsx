import { Check, AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";
import { loyaltyApi } from "@/features/loyalty-engine/api/rewards";
import { punchCardApi } from "@/features/punch-cards/api/punch-cards";
import type { RewardConfirmation } from "@/features/loyalty-engine/api/rewards";

export function ConfirmRewardSection() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RewardConfirmation | null>(null);
  const [error, setError] = useState("");

  async function handleConfirm() {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length < 4) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await loyaltyApi.confirmRedemption(trimmed);
      setResult(data);
      setCode("");
    } catch (e: unknown) {
      setError((e as Error).message || "Couldn't confirm that code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-strong rounded-3xl p-6">
      <h2 className="font-display text-2xl text-foreground">Confirm reward redemption</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Enter the code from the customer's app to hand over the reward they paid points for.
      </p>

      <div className="mt-4 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
          placeholder="AB12CD"
          maxLength={12}
          aria-label="Reward redemption code"
          className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg uppercase tracking-[0.25em] text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
        />
        <button
          onClick={handleConfirm}
          disabled={loading || code.trim().length < 4}
          className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink-contrast px-5 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Confirm
        </button>
      </div>

      {result && (
        <div className="mt-4 rounded-2xl bg-emerald-50 p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">🎁</span>
            <div>
              <p className="font-medium text-emerald-700">Reward confirmed!</p>
              <p className="mt-0.5 text-sm text-emerald-600">
                {result.customer_name} receives:{" "}
                <span className="font-medium">{result.reward_name}</span>
              </p>
              <p className="mt-1 text-xs text-emerald-600">
                {result.points_spent} points spent · code {result.code} is now used.
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-rose-50 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
          <p className="text-sm text-rose-600">{error}</p>
        </div>
      )}
    </div>
  );
}

export function ConfirmPunchCardSection() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    customer_name?: string;
    reward_text?: string;
    message?: string;
  } | null>(null);

  async function handleConfirm() {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length < 4) return;
    setLoading(true);
    setResult(null);
    try {
      const data = await punchCardApi.confirmProof(trimmed);
      setResult({
        success: true,
        customer_name: data.customer_name,
        reward_text: data.reward_text,
      });
      setCode("");
    } catch (e: any) {
      setResult({ success: false, message: e.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-strong rounded-3xl p-6">
      <h2 className="font-display text-2xl text-foreground">Confirm punch card reward</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Enter the 6-character code the customer shows you to confirm their free reward.
      </p>

      <div className="mt-4 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
          placeholder="ABC123"
          maxLength={6}
          className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-xl uppercase tracking-[0.3em] text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ink/20"
        />
        <button
          onClick={handleConfirm}
          disabled={loading || code.trim().length < 4}
          className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink-contrast px-5 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Confirm
        </button>
      </div>

      {result && (
        <div className={`mt-4 rounded-2xl p-4 ${result.success ? "bg-emerald-50" : "bg-rose-50"}`}>
          {result.success ? (
            <div className="flex items-start gap-3">
              <span className="text-2xl">🎉</span>
              <div>
                <p className="font-medium text-emerald-700">Reward confirmed!</p>
                <p className="mt-0.5 text-sm text-emerald-600">
                  {result.customer_name} receives:{" "}
                  <span className="font-medium">{result.reward_text}</span>
                </p>
                <p className="mt-1 text-xs text-emerald-600">
                  Their new stamp card has started automatically.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
              <p className="text-sm text-rose-600">{result.message}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
