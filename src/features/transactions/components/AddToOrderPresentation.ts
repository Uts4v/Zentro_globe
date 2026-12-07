import { type MenuItem } from "@/shared/types/api.types";
import type { MenuSelection } from "@/shared/types/api.types";

export interface CartLine {
  key: string;
  item: MenuItem;
  qty: number;
  selections: MenuSelection[];
  specialInstructions: string;
  unitPrice: number;
}
