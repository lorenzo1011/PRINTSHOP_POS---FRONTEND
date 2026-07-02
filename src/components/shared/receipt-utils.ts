import type { Receipt, Sale, StoreSettings } from "../../types/domain";
import { money, numberValue } from "../../lib/utils";

export type ReceiptItem = {
  name: string;
  quantity: string | number;
  unitPrice?: string | number;
  total: string | number;
  details?: string[];
};

export function receiptNumber(receipt?: Receipt | null, sale?: Sale | null) {
  return receipt?.receipt_number || sale?.receipt_number || "Draft receipt";
}

type StoreSource = Partial<StoreSettings> | Record<string, string> | null | undefined;

function storeValue(receipt: Receipt | null | undefined, settings: StoreSource, ...keys: string[]) {
  const snapshotStore = receipt?.receipt_data_snapshot?.store;
  for (const key of keys) {
    const snapshotValue = snapshotStore?.[key];
    if (snapshotValue) return snapshotValue;
    const settingsValue = settings?.[key as keyof typeof settings];
    if (typeof settingsValue === "string" && settingsValue.trim()) return settingsValue;
  }
  return "";
}

export function storeName(receipt?: Receipt | null, settings?: StoreSource) {
  return storeValue(receipt, settings, "store_name", "business_name", "name") || "Printing Shop POS";
}

export function storeDetailLines(receipt?: Receipt | null, settings?: StoreSource) {
  const name = storeName(receipt, settings);
  const businessName = storeValue(receipt, settings, "business_name");
  const address = storeValue(receipt, settings, "address");
  const contact = storeValue(receipt, settings, "contact_number", "contact", "phone");
  const email = storeValue(receipt, settings, "email");
  const tin = storeValue(receipt, settings, "tin_number", "tin");
  return [
    businessName && businessName !== name ? businessName : "",
    address,
    contact ? `Contact: ${contact}` : "",
    email,
    tin ? `TIN: ${tin}` : "",
  ].filter(Boolean);
}

export function receiptFooter(receipt?: Receipt | null, settings?: StoreSource) {
  return storeValue(receipt, settings, "receipt_footer_message", "footer_message", "footer");
}

export function saleData(receipt?: Receipt | null, sale?: Sale | null) {
  return receipt?.receipt_data_snapshot?.sale ?? sale ?? {};
}

export function receiptDateText(receipt?: Receipt | null, sale?: Sale | null) {
  const dateValue = receipt?.created_at ?? sale?.created_at;
  return dateValue ? new Date(dateValue).toLocaleString() : "";
}

export function receiptItems(receipt?: Receipt | null, sale?: Sale | null): ReceiptItem[] {
  const snapshotItems = receipt?.receipt_data_snapshot?.items;
  if (snapshotItems?.length) {
    return snapshotItems.map((item) => ({
      name: String(item.service_name ?? item.service_name_snapshot ?? "Item"),
      quantity: (item.quantity as string | number | undefined) ?? 1,
      unitPrice: item.unit_price as string | number | undefined,
      total: (item.total_amount as string | number | undefined) ?? (item.total as string | number | undefined) ?? 0,
      details: optionDetails(item),
    }));
  }
  return (sale?.items ?? []).map((item) => ({
    name: item.service_name_snapshot,
    quantity: item.quantity,
    unitPrice: item.unit_price,
    total: item.total_amount,
    details: optionDetails(item),
  }));
}

export function openReceiptPrint(receipt?: Receipt | null, sale?: Sale | null, settings?: StoreSource) {
  const currentSale = saleData(receipt, sale);
  const items = receiptItems(receipt, sale);
  const storeLines = storeDetailLines(receipt, settings);
  const footer = receiptFooter(receipt, settings);
  const rows = items
    .map(
      (item) => `
        <tr>
          <td>${numberValue(item.quantity).toLocaleString("en-PH")}</td>
          <td>
            <strong>${escapeHtml(item.name)}</strong>
            ${item.details?.length ? item.details.map((detail) => `<div class="muted">${escapeHtml(detail)}</div>`).join("") : ""}
            ${item.unitPrice ? `<div class="muted">@ ${money(item.unitPrice)}</div>` : ""}
          </td>
          <td class="right">${money(item.total)}</td>
        </tr>
      `,
    )
    .join("");
  const html = `
    <!doctype html>
    <html>
      <head>
        <title>${escapeHtml(receiptNumber(receipt, sale))}</title>
        <style>
          @page { size: 80mm auto; margin: 6mm; }
          body { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #111827; background: #fff; }
          .receipt { width: 68mm; margin: 0 auto; font-size: 10.5px; line-height: 1.25; }
          .center { text-align: center; }
          .store { font-size: 14px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; }
          .muted { color: #64748b; font-size: 10px; }
          .rule { border-top: 1px dashed #475569; margin: 9px 0; }
          table { width: 100%; border-collapse: collapse; }
          th { color: #64748b; font-size: 10px; text-transform: uppercase; text-align: left; }
          td { padding: 2px 0; vertical-align: top; }
          th:first-child, td:first-child { width: 9mm; }
          th:last-child, td:last-child { width: 20mm; }
          .right { text-align: right; }
          .line { display: flex; justify-content: space-between; padding: 2px 0; }
          .total { font-size: 15px; font-weight: 900; }
        </style>
      </head>
      <body>
        <main class="receipt">
          <section class="center">
            <div class="store">${escapeHtml(storeName(receipt, settings))}</div>
            ${storeLines.map((line) => `<div class="muted">${escapeHtml(line)}</div>`).join("")}
            <div class="muted">Official Receipt</div>
          </section>
          <div class="rule"></div>
          <div class="line"><span>Receipt</span><span>${escapeHtml(receiptNumber(receipt, sale))}</span></div>
          <div class="line"><span>Date</span><span>${escapeHtml(receiptDateText(receipt, sale))}</span></div>
          <div class="rule"></div>
          <table>
            <thead><tr><th>Qty</th><th>Item</th><th class="right">Amount</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="rule"></div>
          <div class="line"><span>Subtotal</span><span>${money(currentSale.subtotal)}</span></div>
          <div class="line"><span>Discount</span><span>${money(currentSale.discount_amount)}</span></div>
          <div class="line"><span>VAT</span><span>${money(currentSale.vat_amount)}</span></div>
          <div class="rule"></div>
          <div class="line total"><span>TOTAL</span><span>${money(currentSale.total_amount)}</span></div>
          <div class="line"><span>Tendered</span><span>${money(currentSale.amount_tendered)}</span></div>
          <div class="line"><span>Change</span><span>${money(currentSale.change_amount)}</span></div>
          <div class="rule"></div>
          <section class="center muted">
            <div>${escapeHtml(footer || "Thank you for your business.")}</div>
            <div>Please come again.</div>
          </section>
        </main>
        <script>window.onload = () => { window.print(); };</script>
      </body>
    </html>
  `;
  const printWindow = window.open("", "_blank", "width=420,height=720");
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function optionDetails(item: unknown) {
  const labels = (item as { selected_option_labels?: unknown })?.selected_option_labels;
  if (!labels || typeof labels !== "object") return [];
  return Object.values(labels as Record<string, { name?: unknown; label?: unknown; value?: unknown }>)
    .map((entry) => `${String(entry.name ?? "Option")}: ${String(entry.label ?? entry.value ?? "")}`)
    .filter((line) => !line.endsWith(": "));
}
