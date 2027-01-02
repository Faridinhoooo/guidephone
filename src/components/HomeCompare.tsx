"use client";

import { useEffect, useRef, useState } from "react";
import { ComparePicker } from "./ComparePicker";
import type { ComparePickerModel } from "@/lib/comparePicker";

type Side = "first" | "second";
type Model = Pick<ComparePickerModel, "id" | "name">;

export function HomeCompare() {
  const [picked, setPicked] = useState<Record<Side, Model | null>>({ first: null, second: null });
  const [open, setOpen] = useState<Side | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const firstTrigger = useRef<HTMLButtonElement>(null);
  const secondTrigger = useRef<HTMLButtonElement>(null);
  const ready = !!picked.first && !!picked.second && picked.first.id !== picked.second.id;
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  function close(side: Side) {
    setOpen(null);
    requestAnimationFrame(() => (side === "first" ? firstTrigger : secondTrigger).current?.focus({ preventScroll: true }));
  }
  function select(side: Side, model: Model) {
    setPicked(cur => ({ ...cur, [side]: model }));
    close(side);
  }
  return (
    <form className="gp-home-compare" action="/comparer" method="get" aria-label="Comparer deux smartphones">
      {(["first", "second"] as const).map(side => {
        const label = side === "first" ? "Ton téléphone actuel" : "Le modèle qui t’intéresse";
        const other = picked[side === "first" ? "second" : "first"];
        const selected = picked[side];
        return (
          <div className="gp-home-compare-field" key={side}>
            <span id={"gp-home-compare-label-" + side} className="gp-home-compare-label">{label}</span>
            <button type="button" ref={side === "first" ? firstTrigger : secondTrigger}
              className="gp-home-compare-trigger" aria-expanded={open === side}
              aria-labelledby={"gp-home-compare-label-" + side + " gp-home-compare-value-" + side}
              aria-controls={open === side ? "gp-home-compare-panel-" + side : undefined}
              onClick={() => open === side ? close(side) : setOpen(side)}>
              <span id={"gp-home-compare-value-" + side} className={selected ? "gp-home-compare-selected" : "gp-home-compare-placeholder"}>{selected?.name ?? "Rechercher un modèle"}</span>
              <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4" /></svg>
            </button>
            {open === side && <div id={"gp-home-compare-panel-" + side} className="gp-home-compare-panel">
              <ComparePicker key={side} ids={other ? [other.id] : []} input={input}
                onSelect={model => select(side, { id: model.id, name: model.name })}
                onClose={() => close(side)} searchLabel={"Rechercher : " + label.toLocaleLowerCase("fr")} showVisual={false} />
            </div>}
          </div>
        );
      })}
      <input type="hidden" name="current" value={picked.first?.id ?? ""} />
      <input type="hidden" name="ids" value={[picked.first?.id, picked.second?.id].filter(Boolean).join(",")} />
      <button type="submit" className="btn btn-primary gp-home-compare-submit" disabled={!ready}>Comparer deux modèles</button>
      {!ready && <p className="gp-home-compare-hint">Choisis deux modèles pour lancer la comparaison.</p>}
      <noscript><a href="/comparer">Ouvrir le comparateur</a></noscript>
    </form>
  );
}
