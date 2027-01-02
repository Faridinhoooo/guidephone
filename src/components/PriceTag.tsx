import { IconCheck } from "@/components/Icons";
import { priceStatus } from "@/lib/price";
import { euros } from "@/lib/format";
import type { OfferLite } from "@/lib/engine";

type Offer = Pick<OfferLite, "price" | "mandatory_fees" | "shipping"> & { capacity_status?: string };

/** Montant + mention de frais, identiques sur toutes les pages. */
export function PriceTag({ offer, budget, size = "md", note = true, stacked = false }: { offer: Offer; budget?: number | null; size?: "sm" | "md" | "lg" | "xl"; note?: boolean; stacked?: boolean }) {
  const p = priceStatus(offer, budget);
  return (
    <div className="leading-tight">
      <p>
        <span className={`gp-price-amount gp-price-${size} tabular-nums`}>{euros(p.amount)}</span>{stacked ? null : " "}
        <span className={`${stacked ? "block mt-1 " : ""}text-sm font-semibold ${p.kind === "total" ? "text-ok" : "text-warn"}`}>{p.kind === "total" ? <><IconCheck /> </> : ""}{p.label}</span>
      </p>
      {note && p.budgetNote && <p className="text-xs text-muted mt-1">{p.budgetNote}</p>}
    </div>
  );
}
