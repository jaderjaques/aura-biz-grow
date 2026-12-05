import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Users = lazy(() => import("./pages/Users"));
const Leads = lazy(() => import("./pages/Leads"));
const Deals = lazy(() => import("./pages/Deals"));
const PropostasRouter = lazy(() => import("./pages/PropostasRouter"));
const Products = lazy(() => import("./pages/Products"));
const Customers = lazy(() => import("./pages/Customers"));
const FinancialDashboard = lazy(() => import("./pages/FinancialDashboard"));
const Invoices = lazy(() => import("./pages/Invoices"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Tickets = lazy(() => import("./pages/Tickets"));
const Integrations = lazy(() => import("./pages/Integrations"));
const Reports = lazy(() => import("./pages/Reports"));
const Roles = lazy(() => import("./pages/Roles"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"));
const Inbox = lazy(() => import("./pages/Inbox"));
const Agenda = lazy(() => import("./pages/Agenda"));
const WhatsAppConfig = lazy(() => import("./pages/WhatsAppConfig"));
const IntegracoesPage = lazy(() => import("./pages/Integracoes"));
const GoogleCallbackPage = lazy(() => import("./pages/GoogleCallback"));
const PipelineConfig = lazy(() => import("./pages/PipelineConfig"));
const Patients = lazy(() => import("./pages/Patients"));
const AgendaRouter = lazy(() => import("./pages/AgendaRouter"));
const Profissionais = lazy(() => import("./pages/Profissionais"));
const Consultorios = lazy(() => import("./pages/Consultorios"));
const EmpresaConfig = lazy(() => import("./pages/EmpresaConfig"));
const PricingSettings = lazy(() => import("./components/settings/PricingSettings"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminTenants = lazy(() => import("./pages/admin/AdminTenants"));
const AdminTenantDetail = lazy(() => import("./pages/admin/AdminTenantDetail"));
import { SuperAdminRoute } from "./components/admin/SuperAdminRoute";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // 30s: navegar entre telas não refaz toda consulta (mutações invalidam o que mudou)
      refetchOnWindowFocus: true, // rebusca ao focar a aba, só se já passou do staleTime
      refetchOnMount: true,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/aceitar-convite" element={<AcceptInvite />} />
            
            {/* Protected routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/leads"
              element={
                <ProtectedRoute>
                  <Leads />
                </ProtectedRoute>
              }
            />
            <Route
              path="/perfil"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes"
              element={
                <ProtectedRoute requireAdmin>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/roles"
              element={
                <ProtectedRoute requireAdmin>
                  <Roles />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/auditoria"
              element={
                <ProtectedRoute requireAdmin>
                  <AuditLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/usuarios"
              element={
                <ProtectedRoute requireAdmin>
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route
              path="/produtos"
              element={
                <ProtectedRoute>
                  <Products />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/pipeline"
              element={
                <ProtectedRoute requireAdmin>
                  <PipelineConfig />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/empresa"
              element={
                <ProtectedRoute requireAdmin>
                  <EmpresaConfig />
                </ProtectedRoute>
              }
            />
            <Route
              path="/propostas"
              element={
                <ProtectedRoute>
                  <PropostasRouter />
                </ProtectedRoute>
              }
            />
            <Route
              path="/clientes"
              element={
                <ProtectedRoute>
                  <Customers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/financeiro"
              element={
                <ProtectedRoute>
                  <FinancialDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/faturas"
              element={
                <ProtectedRoute>
                  <Invoices />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tarefas"
              element={
                <ProtectedRoute>
                  <Tasks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/suporte"
              element={
                <ProtectedRoute>
                  <Tickets />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inbox"
              element={
                <ProtectedRoute>
                  <Inbox />
                </ProtectedRoute>
              }
            />
            <Route
              path="/agenda"
              element={
                <ProtectedRoute>
                  <AgendaRouter />
                </ProtectedRoute>
              }
            />
            <Route
              path="/relatorios"
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/whatsapp"
              element={
                <ProtectedRoute requireAdmin>
                  <WhatsAppConfig />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/integracoes"
              element={
                <ProtectedRoute requireAdmin>
                  <Integrations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes/precificacao"
              element={
                <ProtectedRoute requireAdmin>
                  <PricingSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/google-calendar"
              element={
                <ProtectedRoute>
                  <IntegracoesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/google-calendar/callback"
              element={<GoogleCallbackPage />}
            />
            
            <Route
              path="/profissionais"
              element={
                <ProtectedRoute>
                  <Profissionais />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pacientes"
              element={
                <ProtectedRoute>
                  <Patients />
                </ProtectedRoute>
              }
            />
            <Route
              path="/consultorios"
              element={
                <ProtectedRoute>
                  <Consultorios />
                </ProtectedRoute>
              }
            />

            {/* Admin routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <SuperAdminRoute>
                    <AdminDashboard />
                  </SuperAdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/empresas"
              element={
                <ProtectedRoute>
                  <SuperAdminRoute>
                    <AdminTenants />
                  </SuperAdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/empresas/:id"
              element={
                <ProtectedRoute>
                  <SuperAdminRoute>
                    <AdminTenantDetail />
                  </SuperAdminRoute>
                </ProtectedRoute>
              }
            />

            {/* Redirect root to dashboard */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            
            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
