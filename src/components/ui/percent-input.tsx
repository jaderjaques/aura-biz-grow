import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";

// Campo de porcentagem que mantém exatamente o que foi digitado (o valor numérico sobe a cada tecla,
// sem reformatar). Antes o campo reescrevia "2,25" para "2.00" no meio da digitação e o desconto saía errado.
export function PercentInput({
  value, onChange, max, className, placeholder = "% desconto",
}: { value: number; onChange: (raw: string) => void; max?: number; className?: string; placeholder?: string }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => {
    // só reescreve o texto quando o valor mudou por fora (ex.: desconto informado em R$)
    if ((parseFloat(text.replace(",", ".")) || 0) !== (value || 0)) setText(value ? String(value) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Input
      type="number" step="0.01" min="0" max={max} inputMode="decimal" placeholder={placeholder}
      value={text} className={className}
      onChange={(e) => { setText(e.target.value); onChange(e.target.value); }}
    />
  );
}
