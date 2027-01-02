import type { UseQueryResult } from "@tanstack/react-query";
import type { OfferArea } from "../api/offers";
import { ChevronDown, Loader2, LocateFixed, MapPin } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { Dispatch, SetStateAction, RefObject } from "react";
import { chip, chipOn, chipOff, type Place } from "./OffersPresentation";

type OfferAreaFilterProps = {
  place: Place;
  setPlace: Dispatch<SetStateAction<Place>>;
  locate: () => void;
  locating: boolean;
  radius: number;
  areaSelect: RefObject<HTMLSelectElement | null>;
  areaValue: string;
  setLocationError: Dispatch<SetStateAction<string | null>>;
  areas: UseQueryResult<NoInfer<OfferArea[]>, Error>;
};

export function OfferAreaFilter({
  place,
  setPlace,
  locate,
  locating,
  radius,
  areaSelect,
  areaValue,
  setLocationError,
  areas,
}: OfferAreaFilterProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={place.kind === "near" ? () => setPlace({ kind: "any" }) : locate}
        disabled={locating}
        aria-pressed={place.kind === "near"}
        className={cn(chip, place.kind === "near" ? chipOn : chipOff)}
      >
        {locating ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
        )}
        {place.kind === "near" ? `Near me · ${radius} km` : "Near me"}
      </button>
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <select
          ref={areaSelect}
          aria-label="Choose an area"
          value={areaValue}
          onChange={(e) => {
            setLocationError(null);
            if (!e.target.value) return setPlace({ kind: "any" });
            const [city, area] = e.target.value.split("|");
            setPlace({ kind: "area", city, area });
          }}
          className={cn(
            chip,
            "appearance-none pl-9 pr-9",
            place.kind === "area" ? chipOn : chipOff,
          )}
        >
          <option value="">Any area</option>
          {(areas.data ?? []).map((c) => (
            <optgroup key={c.city} label={c.city}>
              <option value={`${c.city}|`}>All of {c.city}</option>
              {c.areas.map((a) => (
                <option key={a} value={`${c.city}|${a}`}>
                  {a}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown
          className={cn(
            "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2",
            place.kind === "area" ? "text-primary-foreground" : "text-muted-foreground",
          )}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
