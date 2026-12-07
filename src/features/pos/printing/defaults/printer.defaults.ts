import type { PrinterConnection } from "../printers";
import type { TicketPaper } from "../ticket-style";

export interface PrinterFormValues {
  editingId: string | null;
  name: string;
  connection: PrinterConnection;
  address: string;
  paper: TicketPaper;
}

export const printerFormDefaults: PrinterFormValues = {
  editingId: null,
  name: "",
  connection: "network",
  address: "",
  paper: "80mm",
};
