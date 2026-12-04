import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentProfile } from "@/lib/tenant-utils";
import { upsertServiceContract } from "@/lib/contracts";
import { useToast } from "@/hooks/use-toast";
import { Deal, DealWithDetails, SelectedProduct, getDealTotal } from "@/types/products";

const DEALS_KEY = ["deals"];

// ── query helper ──────────────────────────────────────────────────────────────

async function fetchDealsQuery(customerId?: string): Promise<DealWithDetails[]> {
  let query = supabase
    .from("deals")
    .select(`
      *,
      assigned_user:profiles!deals_assigned_to_fkey(id, full_name, avatar_url),
      deal_products(*, product:products(*))
    `)
    .order("created_at", { ascending: false });

  if (customerId) query = query.eq("customer_id", customerId);

  const { data, error } = await query;
  if (error) throw error;

  const dealsData = data || [];

  // Fetch leads
  const leadIds = [...new Set(dealsData.map(d => d.lead_id).filter(Boolean))] as string[];
  let leadsMap: Record<string, any> = {};
  if (leadIds.length > 0) {
    const { data: leadsData } = await supabase
      .from("leads")
      .select("id, company_name, trading_name, cnpj, segment, contact_name, position, phone, email")
      .in("id", leadIds);
    if (leadsData) leadsMap = Object.fromEntries(leadsData.map(l => [l.id, l]));
  }

  // Fetch customers
  const customerIds = [...new Set(dealsData.map((d: any) => d.customer_id).filter(Boolean))] as string[];
  let customersMap: Record<string, any> = {};
  if (customerIds.length > 0) {
    const { data: customersData } = await supabase
      .from("customers")
      .select("id, company_name, trading_name, cnpj, email, phone")
      .in("id", customerIds);
    if (customersData) customersMap = Object.fromEntries(customersData.map(c => [c.id, c]));
  }

  return dealsData.map((deal: any) => ({
    ...deal,
    lead: deal.lead_id ? leadsMap[deal.lead_id] || null : null,
    customer: deal.customer_id ? customersMap[deal.customer_id] || null : null,
  })) as DealWithDetails[];
}

// ── hook ──────────────────────────────────────────────────────────────────────

export function useDeals(customerId?: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const queryKey = customerId ? [...DEALS_KEY, customerId] : DEALS_KEY;

  const { data: deals = [], isLoading: loading } = useQuery<DealWithDetails[]>({
    queryKey,
    queryFn: () => fetchDealsQuery(customerId),
    staleTime: 3 * 60_000,
  });

  // proposta ganha/excluída mexe em cliente, contrato e MRR: atualiza tudo junto (senão Clientes fica com a lista velha por minutos)
  const invalidate  = () => ["deals", "customers", "contracts"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  const fetchDeals  = () => invalidate();


  // ── Criar ────────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: async ({ dealData, products }: { dealData: Partial<Deal>; products: SelectedProduct[]; silent?: boolean }) => {
      const profile = await getCurrentProfile();

      let setupValue = 0, recurringValue = 0, discountTotal = 0;
      products.forEach((p) => {
        const lineTotal   = p.quantity * p.unit_price;
        const lineDiscount = p.discount_amount || (lineTotal * (p.discount_percent || 0)) / 100;
        discountTotal += lineDiscount;
        if (p.product.type === "setup" || !p.product.is_recurring) setupValue    += lineTotal - lineDiscount;
        else                                                         recurringValue += lineTotal - lineDiscount;
      });

      const { data: deal, error: dealError } = await supabase
        .from("deals")
        .insert({
          stage: "proposta", status: "open", ...dealData,
          total_value: setupValue + recurringValue,
          setup_value: setupValue, recurring_value: recurringValue,
          discount_total: discountTotal,
          created_by: profile.id, assigned_to: dealData.assigned_to || profile.id,
          tenant_id: profile.tenant_id,
          customer_id: (dealData as any).customer_id || null,
        } as any)
        .select().single();
      if (dealError) throw dealError;

      if (products.length > 0) {
        await supabase.from("deal_products").insert(
          products.map(p => ({
            deal_id: deal.id, product_id: p.product.id,
            quantity: p.quantity, unit_price: p.unit_price,
            discount_percent: p.discount_percent, discount_amount: p.discount_amount,
            tenant_id: profile.tenant_id,
          })) as any
        );
      }
      return deal;
    },
    onSuccess: (deal, vars) => {
      if (!vars.silent) toast({ title: "Proposta criada!", description: `${deal.deal_number} foi criada com sucesso` });
      invalidate();
    },
    onError: (error: any) => {
      toast({ title: "Erro ao criar proposta", description: error.message, variant: "destructive" });
    },
  });

  const createDeal = (dealData: Partial<Deal>, products: SelectedProduct[], silent = false) =>
    createMutation.mutateAsync({ dealData, products, silent });

  // ── Atualizar ────────────────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Deal> }) => {
      const { data: updated, error } = await supabase.from("deals").update(data).eq("id", id).select().single();
      if (error) throw error;
      return updated;
    },
    onSuccess: () => {
      toast({ title: "Proposta atualizada!" });
      invalidate();
    },
    onError: (error: any) => {
      toast({ title: "Erro ao atualizar proposta", description: error.message, variant: "destructive" });
    },
  });

  const updateDeal = (id: string, data: Partial<Deal>) =>
    updateMutation.mutateAsync({ id, data });

  // ── Ganhar / Perder / Deletar ─────────────────────────────────────────────
  const markAsWon = async (id: string) => {
    const won = await updateDeal(id, { status: "won", stage: "ganho", actual_close_date: new Date().toLocaleDateString("sv-SE"), closed_at: new Date().toISOString(), probability: 100 });
    // proposta ganha vira serviço do cliente com contrato (mesma regra do cadastro de serviço); sem contrato a aba Contratos fica vazia
    if (won?.customer_id) {
      try {
        const { data: c } = await supabase.from("customers").select("company_name").eq("id", won.customer_id).maybeSingle();
        await upsertServiceContract({
          customerId: won.customer_id, customerName: c?.company_name || won.title || "", dealId: id,
          start: new Date().toLocaleDateString("sv-SE"), months: 0, autoRenew: false,
          setup: Number(won.setup_value) || 0, recurring: Number(won.recurring_value) || 0,
        });
        invalidate();
      } catch (e) {
        toast({ title: "Proposta ganha, mas o contrato não foi criado", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
      }
    }
    toast({ title: "🎉 Proposta ganha!", description: "A proposta foi marcada como ganha" });
  };

  const markAsLost = async (id: string, reason?: string) => {
    await updateDeal(id, { status: "lost", stage: "perdido", actual_close_date: new Date().toLocaleDateString("sv-SE"), closed_at: new Date().toISOString(), probability: 0, lost_reason: reason });
    toast({ title: "Proposta perdida", description: "A proposta foi marcada como perdida" });
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("deals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Proposta excluída!" });
      invalidate();
    },
    onError: (error: any) => {
      toast({ title: "Erro ao excluir proposta", description: error.message, variant: "destructive" });
    },
  });

  const deleteDeal = (id: string) => deleteMutation.mutateAsync(id);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getDealsByStage   = (stage: string) => deals.filter((d) => d.stage === stage);
  const getOpenDeals      = () => deals.filter((d) => d.status === "open");
  const getWonDeals       = () => deals.filter((d) => d.status === "won");
  const getLostDeals      = () => deals.filter((d) => d.status === "lost");
  const getTotalValue     = () => deals.filter((d) => d.status === "open").reduce((s, d) => s + getDealTotal(d), 0);
  const getWonThisMonth   = () => {
    const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    return deals.filter((d) => d.status === "won" && new Date(d.closed_at || "") >= firstDay).length;
  };
  const getConversionRate = () => {
    const closed = deals.filter((d) => d.status !== "open");
    if (!closed.length) return 0;
    return Math.round((closed.filter((d) => d.status === "won").length / closed.length) * 100);
  };

  return {
    deals, loading, fetchDeals,
    createDeal, updateDeal, markAsWon, markAsLost, deleteDeal,
    getDealsByStage, getOpenDeals, getWonDeals, getLostDeals,
    getTotalValue, getWonThisMonth, getConversionRate,
  };
}
