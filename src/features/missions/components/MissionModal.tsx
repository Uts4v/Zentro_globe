import React, { useState } from "react";
import { Mission, MenuItem } from "@/shared/types/api.types";
import { FL, inputCls } from "@/shared/components/LoyaltyShared";
import { MerchantModal } from "@/shared/components/MerchantModal";
import {
  MISSION_TYPE_OPTIONS,
  formatMissionGoal,
  getMissionTargetFieldLabel,
  getMissionTypeLabel,
} from "@/features/missions/lib/missionPresentation";
import { useAuth } from "@/shared/lib/auth";

export function MissionModal({
  initial,
  menuItems,
  saving,
  onSave,
  onClose,
}: {
  initial: Mission | null;
  menuItems: MenuItem[];
  saving: boolean;
  onSave: (d: Omit<Mission, "id" | "merchant_id" | "created_at" | "linked_menu_item_name">) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDesc] = useState(initial?.description ?? "");
  const [target, setTarget] = useState(String(initial?.target_count ?? 5));
  const [reward, setReward] = useState(String(initial?.reward_points ?? 100));
  const [type, setType] = useState(initial?.mission_type ?? "order_count");
  const [restart, setRestart] = useState(initial?.restart_interval ?? "never");
  const [linkedItem, setLinkedItem] = useState(String(initial?.linked_menu_item ?? ""));
  const { merchantProfile } = useAuth();
  const currencySymbol = merchantProfile?.currency_symbol || "Rs";
  const typeIsPreset = MISSION_TYPE_OPTIONS.some((option) => option.value === type);
  const typeHint = MISSION_TYPE_OPTIONS.find((option) => option.value === type)?.hint;
  return (
    <MerchantModal
      isOpen
      title={initial ? "Edit mission" : "New mission"}
      size="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-3">
        <FL label="Title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. First 5 orders"
            className={inputCls}
          />
        </FL>
        <FL label="Description">
          <input
            value={description}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Shown to customers"
            className={inputCls}
          />
        </FL>
        <FL label="Type">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            className={inputCls}
          >
            {!typeIsPreset && <option value={type}>{getMissionTypeLabel(type)}</option>}
            {MISSION_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {typeHint && <p className="text-[11px] text-muted-foreground">{typeHint}</p>}
        </FL>
        <FL label="Link to product (optional)">
          <select
            value={linkedItem}
            onChange={(e) => setLinkedItem(e.target.value)}
            className={inputCls}
          >
            <option value="">None</option>
            {menuItems.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.name}
              </option>
            ))}
          </select>
        </FL>
        <FL label="Restart after completion">
          <select
            value={restart}
            onChange={(e) => setRestart(e.target.value as typeof restart)}
            className={inputCls}
          >
            <option value="never">Never</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </FL>
        <div className="grid grid-cols-2 gap-3">
          <FL label={getMissionTargetFieldLabel(type, currencySymbol)}>
            <input
              type="number"
              min={1}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className={inputCls}
            />
          </FL>
          <FL label="Points reward">
            <input
              type="number"
              min={1}
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              className={inputCls}
            />
          </FL>
        </div>
        <p className="rounded-xl bg-mist px-3 py-2 text-[11px] text-muted-foreground">
          Customer sees:{" "}
          <span className="font-semibold text-foreground">
            {getMissionTypeLabel(type)} ·{" "}
            {formatMissionGoal({
              mission_type: type,
              target_count: Number(target) || 0,
              currency_symbol: currencySymbol,
            })}
          </span>
        </p>
        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            className="h-10 flex-1 rounded-2xl border border-border text-sm text-muted-foreground"
          >
            Cancel
          </button>
          <button
            onClick={() =>
              onSave({
                title,
                description,
                icon: "🎯",
                target_count: Number(target),
                reward_points: Number(reward),
                mission_type: type,
                is_active: initial?.is_active ?? true,
                restart_interval: restart,
                linked_menu_item: linkedItem ? Number(linkedItem) : null,
              })
            }
            disabled={saving || !title.trim()}
            className="h-10 flex-1 rounded-2xl bg-ink-contrast text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {saving ? "Saving…" : initial ? "Save changes" : "Create"}
          </button>
        </div>
      </div>
    </MerchantModal>
  );
}
