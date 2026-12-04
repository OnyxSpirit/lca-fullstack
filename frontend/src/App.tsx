import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { ROUTES, commercialQuotationsEnabled } from './navigation/routes';
import type { ModuleKey } from './navigation/routes';
import { canAccessAccounting,canAccessSettings,SECURITY_CENTER_PERMISSIONS } from './navigation/permissions';
import { AccessDeniedPage } from './modules/errors/AccessDeniedPage';
import { RouteErrorBoundary } from './components/layout/RouteErrorBoundary';
import { BusinessDialogHost } from './components/ui/BusinessDialog';

const DashboardPage=lazy(()=>import('./modules/dashboard/DashboardPage').then(module=>({default:module.DashboardPage})));
const ModulesPortalPage=lazy(()=>import('./modules/modules-portal/ModulesPortalPage').then(module=>({default:module.ModulesPortalPage})));
const CrmPage=lazy(()=>import('./modules/crm/CrmPage').then(module=>({default:module.CrmPage})));
const ShowroomPage=lazy(()=>import('./modules/showroom/ShowroomPage').then(module=>({default:module.ShowroomPage})));
const VehiclesListPage=lazy(()=>import('./modules/vehicles/VehiclesListPage').then(module=>({default:module.VehiclesListPage})));
const VehicleDetailPage=lazy(()=>import('./modules/vehicles/VehicleDetailPage').then(module=>({default:module.VehicleDetailPage})));
const SalesListPage=lazy(()=>import('./modules/sales/SalesListPage').then(module=>({default:module.SalesListPage})));
const QuotationsPage=lazy(()=>import('./modules/sales/QuotationsPage').then(module=>({default:module.QuotationsPage})));
const ProformasPage=lazy(()=>import('./modules/proformas/ProformasPage').then(module=>({default:module.ProformasPage})));
const SaleDetailPage=lazy(()=>import('./modules/sales/SaleDetailPage').then(module=>({default:module.SaleDetailPage})));
const DeliveriesPage=lazy(()=>import('./modules/deliveries/DeliveriesPage').then(module=>({default:module.DeliveriesPage})));
const DeliveryDetailPage=lazy(()=>import('./modules/deliveries/DeliveryDetailPage').then(module=>({default:module.DeliveryDetailPage})));
const VehicleReturnPage=lazy(()=>import('./modules/vehicle-returns/VehicleReturnPage').then(module=>({default:module.VehicleReturnPage})));
const CustomersListPage=lazy(()=>import('./modules/customers/CustomersListPage').then(module=>({default:module.CustomersListPage})));
const CustomerDetailPage=lazy(()=>import('./modules/customers/CustomerDetailPage').then(module=>({default:module.CustomerDetailPage})));
const ServiceDashboardPage=lazy(()=>import('./modules/service/ServiceDashboardPage').then(module=>({default:module.ServiceDashboardPage})));
const RepairOrderDetailPage=lazy(()=>import('./modules/service/RepairOrderDetailPage').then(module=>({default:module.RepairOrderDetailPage})));
const DiagnosticDetailPage=lazy(()=>import('./modules/service/DiagnosticDetailPage').then(module=>({default:module.DiagnosticDetailPage})));
// Conservé pour compatibilité et maintenance du module historique, sans réactiver sa route.
const WorkshopPlanningPage=lazy(()=>import('./modules/workshop/WorkshopPlanningPage').then(module=>({default:module.WorkshopPlanningPage})));
const SparePartsPage=lazy(()=>import('./modules/parts/SparePartsPage').then(module=>({default:module.SparePartsPage})));
const PartsTransitSection=lazy(()=>import('./modules/parts/PartsTransitSection').then(module=>({default:module.PartsTransitSection})));
const SavTransitSection=lazy(()=>import('./modules/service/SavBusinessSections').then(module=>({default:module.SavTransitSection})));
const SparePartDetailPage=lazy(()=>import('./modules/parts/SparePartDetailPage').then(module=>({default:module.SparePartDetailPage})));
const PartsWorkQueuePage=lazy(()=>import('./modules/parts/PartsWorkQueuePage').then(module=>({default:module.PartsWorkQueuePage})));
const BillingPage=lazy(()=>import('./modules/billing/BillingPage').then(module=>({default:module.BillingPage})));
const InvoiceDetailPage=lazy(()=>import('./modules/billing/InvoiceDetailPage').then(module=>({default:module.InvoiceDetailPage})));
const TreasuryPage=lazy(()=>import('./modules/treasury/TreasuryPage').then(module=>({default:module.TreasuryPage})));
const FinancialDashboardPage=lazy(()=>import('./modules/treasury/FinancialDashboardPage').then(module=>({default:module.FinancialDashboardPage})));
const TreasurySectionPage=lazy(()=>import('./modules/treasury/TreasurySectionPage').then(module=>({default:module.TreasurySectionPage})));
const TreasuryReconciliationPage=lazy(()=>import('./modules/treasury/TreasurySectionPage').then(module=>({default:module.TreasuryReconciliationPage})));
const AccountingPage=lazy(()=>import('./modules/treasury/AccountingPage').then(module=>({default:module.AccountingPage})));
const ReportsPage=lazy(()=>import('./modules/reports/ReportsPage').then(module=>({default:module.ReportsPage})));
const DocumentsGedPage=lazy(()=>import('./modules/documents/DocumentsGedPage').then(module=>({default:module.DocumentsGedPage})));
const HrAdministrationPage=lazy(()=>import('./modules/hr/HrAdministrationPage').then(module=>({default:module.HrAdministrationPage})));
const UsersManagementPage=lazy(()=>import('./modules/users/UsersManagementPage').then(module=>({default:module.UsersManagementPage})));
const SettingsPage=lazy(()=>import('./modules/settings/SettingsPage').then(module=>({default:module.SettingsPage})));
const MySignaturePage=lazy(()=>import('./modules/settings/MySignaturePage').then(module=>({default:module.MySignaturePage})));
const NotificationsPage=lazy(()=>import('./modules/notifications/NotificationsPage').then(module=>({default:module.NotificationsPage})));
const ActivityPage=lazy(()=>import('./modules/activity/ActivityPage').then(module=>({default:module.ActivityPage})));
const LoginPage=lazy(()=>import('./modules/auth/LoginPage').then(module=>({default:module.LoginPage})));
const NotFoundPage=lazy(()=>import('./modules/errors/NotFoundPage').then(module=>({default:module.NotFoundPage})));
const AppLayout=lazy(()=>import('./components/layout/AppLayout').then(module=>({default:module.AppLayout})));

function RouteLoadingFallback(){
  return <div className="min-h-[55vh] grid place-items-center" role="status" aria-live="polite"><div className="flex items-center gap-3 text-sm font-medium text-slate-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[#8f1722]" aria-hidden="true"/>Chargement du module…</div></div>;
}
const lazyPage=(element:React.ReactNode)=><Suspense fallback={<RouteLoadingFallback/>}>{element}</Suspense>;

function ProtectedLayout() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocation();
  return isAuthenticated ? lazyPage(<AppLayout />) : <Navigate to={ROUTES.login} state={{ from: location }} replace />;
}
function SessionBootstrap(){
  const logout=useAuthStore(state=>state.logout);
  useEffect(()=>{const expired=()=>logout();window.addEventListener('lca:session-expired',expired);return()=>window.removeEventListener('lca:session-expired',expired)},[logout]);
  return null;
}
const MODULE_PERMISSION: Record<ModuleKey, string> = { dashboard:'dashboard.view', modules:'dashboard.view', crm:'crm.prospect.view', showroom:'showroom.view', vehicles:'vehicles.view', sales:'sales.view', deliveries:'delivery.view', customers:'customers.view', service:'service.order.view', workshop:'workshop.view', parts:'parts.view', billing:'billing.view', treasury:'treasury.view', reports:'reporting.view', documents:'ged.view', hr:'hr.view', users:'users.view', settings:'settings.view', notifications:'notifications.view',activity:'activity.view' };
function ModuleGuard({module,children}:{module:ModuleKey;children:React.ReactNode}) {
  const allowed=useAuthStore(({can})=>module==='billing'
    ? can('billing.view')||can('billing.invoice.view')||can('billing.payment.view')||can('billing.payment.collect')
    : can(MODULE_PERMISSION[module]));
  return allowed?<>{children}</>:<AccessDeniedPage/>;
}
function TransitModuleGuard({module,transitPermission,children}:{module:'service'|'parts';transitPermission:string;children:React.ReactNode}){const allowed=useAuthStore(state=>state.can(MODULE_PERMISSION[module])||state.can(transitPermission));return allowed?<>{children}</>:<AccessDeniedPage/>}
function PermissionGuard({permission,children}:{permission:string;children:React.ReactNode}){const allowed=useAuthStore(state=>state.can(permission));return allowed?<>{children}</>:<AccessDeniedPage/>}
function SecurityCenterGuard({children}:{children:React.ReactNode}){const allowed=useAuthStore(state=>SECURITY_CENTER_PERMISSIONS.some(state.can));return allowed?<>{children}</>:<AccessDeniedPage/>}
function UsersRbacGuard({children}:{children:React.ReactNode}){const allowed=useAuthStore(({can})=>can('users.view')||can('roles.view')||SECURITY_CENTER_PERMISSIONS.some(can));return allowed?<>{children}</>:<AccessDeniedPage/>}
function SettingsGuard({children}:{children:React.ReactNode}){const permissions=useAuthStore(state=>state.currentUser?.permissions);return canAccessSettings(permissions)?<>{children}</>:<AccessDeniedPage/>}
function AccountingGuard({children}:{children:React.ReactNode}){const permissions=useAuthStore(state=>state.currentUser?.permissions);return canAccessAccounting(permissions)?<>{children}</>:<AccessDeniedPage/>}

export default function App() {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
      <SessionBootstrap />
      <Routes>
        <Route path={ROUTES.login} element={lazyPage(<LoginPage />)} />
        <Route path="/" element={<ProtectedLayout />}>
          <Route index element={<Navigate to={ROUTES.dashboard} replace />} />
          <Route path="dashboard" element={lazyPage(<DashboardPage />)} />
          <Route path="modules" element={lazyPage(<ModulesPortalPage />)} />
          <Route path="crm" element={<ModuleGuard module="crm">{lazyPage(<CrmPage />)}</ModuleGuard>} />
          <Route path="showroom" element={<ModuleGuard module="showroom">{lazyPage(<ShowroomPage />)}</ModuleGuard>} />
          <Route path="vehicles" element={<ModuleGuard module="vehicles">{lazyPage(<VehiclesListPage />)}</ModuleGuard>} />
          <Route path="vehicles/catalog" element={<Navigate to="/vehicles?section=models" replace />} />
          <Route path="vehicles/:id" element={<ModuleGuard module="vehicles">{lazyPage(<VehicleDetailPage />)}</ModuleGuard>} />
          <Route path="sales" element={<ModuleGuard module="sales">{lazyPage(<SalesListPage />)}</ModuleGuard>} />
          <Route path="sales/quotations" element={<PermissionGuard permission="quotations.view">{commercialQuotationsEnabled ? lazyPage(<QuotationsPage />) : <Navigate to={ROUTES.sales} replace />}</PermissionGuard>} />
          <Route path="proformas" element={<PermissionGuard permission="proformas.view">{lazyPage(<ProformasPage />)}</PermissionGuard>} />
          <Route path="sales/:id" element={<ModuleGuard module="sales">{lazyPage(<SaleDetailPage />)}</ModuleGuard>} />
          <Route path="deliveries" element={<ModuleGuard module="deliveries">{lazyPage(<DeliveriesPage />)}</ModuleGuard>} />
          <Route path="deliveries/:id" element={<ModuleGuard module="deliveries">{lazyPage(<DeliveryDetailPage />)}</ModuleGuard>} />
          <Route path="vehicle-returns/:id" element={<ModuleGuard module="deliveries">{lazyPage(<VehicleReturnPage />)}</ModuleGuard>} />
          <Route path="customers" element={<ModuleGuard module="customers">{lazyPage(<CustomersListPage />)}</ModuleGuard>} />
          <Route path="customers/:id" element={<ModuleGuard module="customers">{lazyPage(<CustomerDetailPage />)}</ModuleGuard>} />
          <Route path="service" element={<TransitModuleGuard module="service" transitPermission="service.transit.view">{lazyPage(<ServiceDashboardPage />)}</TransitModuleGuard>} />
          <Route path="service/transit" element={<PermissionGuard permission="service.transit.view">{lazyPage(<SavTransitSection />)}</PermissionGuard>} />
          <Route path="service/repair-orders/:id" element={<ModuleGuard module="service">{lazyPage(<RepairOrderDetailPage />)}</ModuleGuard>} />
          <Route path="service/diagnostics/:id" element={<ModuleGuard module="service">{lazyPage(<DiagnosticDetailPage />)}</ModuleGuard>} />
          <Route path="workshop" element={<Navigate to="/service" replace />} />
          <Route path="parts" element={<TransitModuleGuard module="parts" transitPermission="parts.transit.view">{lazyPage(<SparePartsPage />)}</TransitModuleGuard>} />
          <Route path="parts/transit" element={<PermissionGuard permission="parts.transit.view">{lazyPage(<PartsTransitSection />)}</PermissionGuard>} />
          <Route path="parts/repair-orders" element={<ModuleGuard module="parts">{lazyPage(<PartsWorkQueuePage />)}</ModuleGuard>} />
          <Route path="parts/repair-orders/:id" element={<ModuleGuard module="parts">{lazyPage(<PartsWorkQueuePage />)}</ModuleGuard>} />
          <Route path="parts/:id" element={<ModuleGuard module="parts">{lazyPage(<SparePartDetailPage />)}</ModuleGuard>} />
          <Route path="notifications" element={<ModuleGuard module="notifications">{lazyPage(<NotificationsPage />)}</ModuleGuard>} />
          <Route path="billing" element={<ModuleGuard module="billing">{lazyPage(<BillingPage />)}</ModuleGuard>} />
          <Route path="billing/:id" element={<ModuleGuard module="billing">{lazyPage(<InvoiceDetailPage />)}</ModuleGuard>} />
          <Route path="treasury" element={<ModuleGuard module="treasury"><PermissionGuard permission="reporting.view">{lazyPage(<FinancialDashboardPage />)}</PermissionGuard></ModuleGuard>} />
          <Route path="treasury/parts-transit" element={<PermissionGuard permission="parts.transit.view"><Navigate to="/parts/transit" replace /></PermissionGuard>} />
          <Route path="treasury/operations" element={<ModuleGuard module="treasury">{lazyPage(<TreasurySectionPage section="operations" />)}</ModuleGuard>} />
          <Route path="treasury/commitments" element={<PermissionGuard permission="treasury.coverage.view">{lazyPage(<TreasurySectionPage section="commitments" />)}</PermissionGuard>} />
          <Route path="treasury/reconciliation" element={<PermissionGuard permission="treasury.reconciliation.view">{lazyPage(<TreasuryReconciliationPage />)}</PermissionGuard>} />
          <Route path="treasury/settings" element={<ModuleGuard module="treasury">{lazyPage(<TreasurySectionPage section="settings" />)}</ModuleGuard>} />
          <Route path="treasury/accounting" element={<AccountingGuard>{lazyPage(<AccountingPage />)}</AccountingGuard>} />
          <Route path="reports" element={<ModuleGuard module="reports">{lazyPage(<ReportsPage />)}</ModuleGuard>} />
          <Route path="documents" element={<ModuleGuard module="documents">{lazyPage(<DocumentsGedPage />)}</ModuleGuard>} />
          <Route path="hr" element={<ModuleGuard module="hr">{lazyPage(<HrAdministrationPage />)}</ModuleGuard>} />
          <Route path="users" element={<UsersRbacGuard>{lazyPage(<UsersManagementPage />)}</UsersRbacGuard>} />
          <Route path="settings" element={<SettingsGuard>{lazyPage(<SettingsPage />)}</SettingsGuard>} />
          <Route path="profile/signature" element={<PermissionGuard permission="signature.view.self">{lazyPage(<MySignaturePage />)}</PermissionGuard>} />
          <Route path="activity" element={<ModuleGuard module="activity">{lazyPage(<ActivityPage />)}</ModuleGuard>} />
          <Route path="security/2fa" element={<SecurityCenterGuard>{lazyPage(<UsersManagementPage />)}</SecurityCenterGuard>} />
          <Route path="security/devices/me" element={<Navigate to="/security/2fa?section=mine" replace />} />
          <Route path="security/devices" element={<Navigate to="/security/2fa?section=devices" replace />} />
          <Route path="*" element={lazyPage(<NotFoundPage />)} />
        </Route>
        <Route path="*" element={<Navigate to={ROUTES.login} replace />} />
      </Routes>
      <BusinessDialogHost />
      </RouteErrorBoundary>
    </BrowserRouter>
  );
}
