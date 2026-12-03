import { addMonths, differenceInCalendarMonths, format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentProfile } from "@/lib/tenant-utils";
import { parseDateOnly } from "@/lib/date-utils";

const db = supabase as any;

// Duração do contrato em meses; 0 = prazo indeterminado.
export const DURATION_OPTIONS = [
  { value: "0", label: "Prazo indeterminado" },
  { value: "3", label: "3 meses" },
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
  { value: "24", label: "24 meses" },
  { value: "36", label: "36 meses" },
  { value: "custom", label: "Outro prazo..." },
];

const iso = (d: Date) => d.toLocaleDateString("sv-SE");

export function endDateFor(start: string, months: number): string | null {
  const s = parseDateOnly(start);
  return s && months > 0 ? iso(addMonths(s, months)) : null;
}

// Quantos meses tem o contrato (null = indeterminado).
export function monthsOf(start?: string | null, end?: string | null): number | null {
  const s = parseDateOnly(start), e = parseDateOnly(end);
  return s && e ? Math.max(1, differenceInCalendarMonths(e, s)) : null;
}

export function formatDay(value?: string | null): string {
  const d = parseDateOnly(value);
  return d ? format(d, "dd/MM/yyyy") : "";
}

// "6 meses, 28/10/2026 a 28/04/2027" ou "Prazo indeterminado, desde 15/05/2023"
export function termLabel(c: { start_date?: string | null; end_date?: string | null; auto_renew?: boolean | null }): string {
  const months = monthsOf(c.start_date, c.end_date);
  if (months === null) return `Prazo indeterminado${c.start_date ? `, desde ${formatDay(c.start_date)}` : ""}`;
  return `${months} ${months === 1 ? "mês" : "meses"}, ${formatDay(c.start_date)} a ${formatDay(c.end_date)}${c.auto_renew ? ", renova sozinho" : ""}`;
}

export interface ServiceContractInput {
  customerId: string;
  customerName: string;
  dealId: string;
  start: string;          // AAAA-MM-DD
  months: number;         // 0 = indeterminado
  autoRenew: boolean;
  paymentDay?: number | null;
  paymentTerms?: string | null;
  setup: number;
  recurring: number;
}

// Todo serviço tem um contrato (início, duração, renovação). Cria ou atualiza o contrato ligado ao serviço.
export async function upsertServiceContract(p: ServiceContractInput) {
  const profile = await getCurrentProfile();
  const end = endDateFor(p.start, p.months);
  const row = {
    customer_id: p.customerId, deal_id: p.dealId, status: "active",
    start_date: p.start, end_date: end,
    billing_cycle: p.recurring > 0 ? "monthly" : null,
    setup_value: p.setup, recurring_value: p.recurring, total_value: p.setup + p.recurring,
    payment_method: p.paymentTerms && ["boleto", "pix", "card", "transfer", "installments"].includes(p.paymentTerms) ? p.paymentTerms : null,
    payment_day: p.paymentDay || null,
    auto_renew: p.autoRenew && !!end,
    next_renewal_date: p.autoRenew && end ? end : null,
  };
  const { data: existing, error: findErr } = await db.from("contracts").select("id").eq("deal_id", p.dealId).limit(1).maybeSingle();
  if (findErr) throw findErr;
  const res = existing
    ? await db.from("contracts").update(row).eq("id", existing.id)
    : await db.from("contracts").insert({ ...row, title: `Contrato - ${p.customerName}`, tenant_id: profile.tenant_id, created_by: profile.id });
  if (res.error) throw res.error;
  // "Cliente desde" nunca fica vazio: vale o início do primeiro contrato
  await db.from("customers").update({ customer_since: p.start }).eq("id", p.customerId).is("customer_since", null);
}
