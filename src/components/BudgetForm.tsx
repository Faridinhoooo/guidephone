"use client";

import { useState } from "react";
import { budgetInput, parseBudget } from "@/lib/money";
import { euros } from "@/lib/format";

const QUICK = [200, 300, 400, 600, 800];

// Formulaire GET : reste utilisable sans JavaScript. Les raccourcis ne soumettent pas le formulaire.
export function BudgetForm({ defaultValue, id = "budget" }: { defaultValue?: number; id?: string }) {
  const [value, setValue] = useState(defaultValue ? budgetInput(defaultValue) : "");
  const parsed = parseBudget(value);
  return (
    <form action="/trouver" method="get" className="gp-harmony-budget-form">
      <p className="gp-harmony-budget-kicker">C’est parti</p>
      <h2 className="display">Quel est ton budget ?</h2>
      <p className="gp-harmony-description">Le prix maximal que tu veux dépenser.</p>
      <label htmlFor={id}>Budget maximum</label>
      <div className="gp-harmony-budget-field">
        <input id={id} name="budget" type="text" inputMode="decimal" autoComplete="off" required
          pattern="\s*\d[\d\s]*([.,]\d{1,2})?\s*" title="Un montant en euros, par exemple 327,50"
          value={value} onChange={(e) => setValue(e.target.value)} placeholder="400"
          aria-describedby={id + "-aide"} />
        <span aria-hidden>€</span>
      </div>
      <div className="gp-harmony-presets" role="group" aria-label="Budgets rapides">
        {QUICK.map((b) => <button key={b} type="button" aria-pressed={parsed.ok && parsed.value === b} onClick={() => setValue(budgetInput(b))}>{euros(b)}</button>)}
      </div>
      <button type="submit" className="btn btn-primary">Trouver mon smartphone</button>
      <p id={id + "-aide"} className="gp-harmony-budget-help">Frais connus inclus. La livraison peut s’ajouter.</p>
    </form>
  );
}
