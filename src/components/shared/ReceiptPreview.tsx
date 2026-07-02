import { useQuery } from "@tanstack/react-query";
import type { Receipt, Sale } from "../../types/domain";
import { settingsApi } from "../../lib/resources";
import { money, numberValue } from "../../lib/utils";
import { receiptDateText, receiptFooter, receiptItems, receiptNumber, saleData, storeDetailLines, storeName } from "./receipt-utils";

export function ReceiptPreview({ receipt, sale }: { receipt?: Receipt | null; sale?: Sale | null }) {
  const settings = useQuery({ queryKey: ["store-settings"], queryFn: settingsApi.get, staleTime: 5 * 60 * 1000 });
  const currentSale = saleData(receipt, sale);
  const items = receiptItems(receipt, sale);
  const storeLines = storeDetailLines(receipt, settings.data);
  const footer = receiptFooter(receipt, settings.data);
  return (
    <div className="mx-auto w-[302px] max-w-full bg-[#fffef8] px-4 py-5 font-mono text-[11px] leading-tight text-slate-950 ring-1 ring-slate-200">
      <div className="text-center">
        <p className="text-[15px] font-black uppercase tracking-wide">{storeName(receipt, settings.data)}</p>
        <div className="mt-1 space-y-0.5 text-slate-600">
          {storeLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="mt-2 font-bold uppercase">Official Receipt</p>
      </div>

      <Rule />
      <div className="space-y-1 text-slate-700">
        <MetaLine label="Receipt" value={receiptNumber(receipt, sale)} />
        {receiptDateText(receipt, sale) ? <MetaLine label="Date" value={receiptDateText(receipt, sale)} /> : null}
      </div>
      <Rule />

      <div className="grid grid-cols-[34px_1fr_78px] gap-1 font-bold uppercase text-slate-600">
        <span>Qty</span>
        <span>Item</span>
        <span className="text-right">Amount</span>
      </div>
      <div className="mt-2 space-y-2">
        {items.map((item, index) => (
          <div key={index}>
            <div className="grid grid-cols-[34px_1fr_78px] gap-1">
              <span>{numberValue(item.quantity).toLocaleString("en-PH")}</span>
              <span className="font-bold uppercase">{item.name}</span>
              <span className="text-right font-bold">{money(item.total)}</span>
            </div>
            {item.details?.map((detail) => (
              <p key={detail} className="ml-[38px] text-slate-600">{detail}</p>
            ))}
            {item.unitPrice ? <p className="ml-[38px] text-slate-600">@ {money(item.unitPrice)}</p> : null}
          </div>
        ))}
      </div>

      <Rule />

      <ReceiptLine label="Subtotal" value={money(currentSale.subtotal)} />
      <ReceiptLine label="Discount" value={money(currentSale.discount_amount)} />
      <ReceiptLine label="VAT" value={money(currentSale.vat_amount)} />
      <Rule />
      <div className="flex justify-between text-[15px] font-black">
        <span>TOTAL</span>
        <span>{money(currentSale.total_amount)}</span>
      </div>
      <div className="mt-2 space-y-1">
        <ReceiptLine label="Tendered" value={money(currentSale.amount_tendered)} />
        <ReceiptLine label="Change" value={money(currentSale.change_amount)} />
      </div>

      <Rule />
      <div className="text-center text-slate-600">
        <p>{footer || "Thank you for your business."}</p>
        <p>Please come again.</p>
      </div>
    </div>
  );
}

function Rule() {
  return <div className="my-3 border-t border-dashed border-slate-500" />;
}

function MetaLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="uppercase">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function ReceiptLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
