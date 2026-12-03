import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DURATION_OPTIONS, endDateFor, formatDay, monthsOf } from "@/lib/contracts";

// Campos do contrato que acompanham todo serviço (novo ou em edição).
export interface ContractForm { duration: string; custom_months: string; auto_renew: boolean; payment_day: string }

export const emptyContractForm = (): ContractForm => ({ duration: "0", custom_months: "", auto_renew: false, payment_day: "" });

export const contractMonths = (f: ContractForm): number =>
  f.duration === "custom" ? Math.max(0, parseInt(f.custom_months) || 0) : parseInt(f.duration) || 0;

export function contractFormFrom(c?: { start_date?: string | null; end_date?: string | null; auto_renew?: boolean | null; payment_day?: number | null } | null): ContractForm {
  if (!c) return emptyContractForm();
  const months = monthsOf(c.start_date, c.end_date);
  const known = months !== null && DURATION_OPTIONS.some((o) => o.value === String(months));
  return {
    duration: months === null ? "0" : known ? String(months) : "custom",
    custom_months: months !== null && !known ? String(months) : "",
    auto_renew: !!c.auto_renew,
    payment_day: c.payment_day ? String(c.payment_day) : "",
  };
}

export function ContractFields({ value, onChange, start }: { value: ContractForm; onChange: (v: ContractForm) => void; start: string }) {
  const months = contractMonths(value);
  const end = start ? endDateFor(start, months) : null;
  const set = (patch: Partial<ContractForm>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <p className="text-sm font-medium">Contrato</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Duração do contrato</Label>
          <Select value={value.duration} onValueChange={(v) => set({ duration: v, ...(v !== "custom" ? { custom_months: "" } : {}) })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {DURATION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {value.duration === "custom" && (
            <Input type="number" min="1" max="120" inputMode="numeric" placeholder="Quantos meses?" value={value.custom_months}
              onChange={(e) => set({ custom_months: e.target.value })} />
          )}
        </div>
        <div className="space-y-1">
          <Label>Dia de vencimento (opcional)</Label>
          <Input type="number" min="1" max="31" inputMode="numeric" placeholder="Ex.: 23" value={value.payment_day}
            onChange={(e) => set({ payment_day: e.target.value })} />
        </div>
      </div>
      {months > 0 && (
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Checkbox checked={value.auto_renew} onCheckedChange={(c) => set({ auto_renew: c === true })} />
          Renovar automaticamente ao fim do prazo
        </label>
      )}
      <p className="text-xs text-muted-foreground">
        {months > 0 && end
          ? `Vigência: ${formatDay(start)} a ${formatDay(end)} (${months} ${months === 1 ? "mês" : "meses"}).`
          : `Prazo indeterminado${start ? `, a partir de ${formatDay(start)}` : ""}.`}
      </p>
    </div>
  );
}
