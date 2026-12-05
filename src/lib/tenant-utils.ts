import { supabase } from "@/integrations/supabase/client";

/**
 * Returns the current user's tenant_id and id from the profiles table.
 * Use this before any INSERT that requires tenant_id for RLS.
 */
// Guarda o perfil por usuário: antes cada gravação fazia getUser (rede) + select em profiles.
let cached: { uid: string; value: { id: string; tenant_id: string } } | null = null;

export async function getCurrentProfile(): Promise<{ id: string; tenant_id: string }> {
  // getSession lê a sessão local, sem ida ao servidor
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error("Usuário não autenticado.");
  if (cached?.uid === user.id) return cached.value;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, tenant_id")
    .eq("id", user.id)
    .single();

  if (error || !data?.tenant_id) throw new Error("Perfil não encontrado ou sem tenant.");
  cached = { uid: user.id, value: { id: data.id, tenant_id: data.tenant_id } };
  return cached.value;
}
