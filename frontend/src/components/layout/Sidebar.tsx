import React,{useEffect,useState} from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid,
  Users,
  Car,
  BadgePercent,
  Compass,
  Wrench,
  Calendar,
  Package,
  Truck,
  Receipt,
  BarChart3,
  FileText,
  Bell,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Landmark,
  X,
  History,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationsQuery } from '../../api/notificationHooks';
import { useUiStore } from '../../stores/uiStore';
import { cn } from '../../lib/utils';
import { ROUTES } from '../../navigation/routes';
import { canAccessAccounting,canAccessSecurityCenter,canAccessSettings, canNavigateWithPermissions } from '../../navigation/permissions';

export const Sidebar: React.FC = () => {
  const { currentUser, can } = useAuthStore();
  const location = useLocation();
  const notifications = useNotificationsQuery({page:1,pageSize:1},can('notifications.view')).data;
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
  } = useUiStore();

  const unreadNotifs = notifications?.unreadCount??0;
  const [openSections,setOpenSections]=useState<Record<string,boolean>>({});

  interface NavItem {
    to?: string;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    badgeVariant?: 'default' | 'danger' | 'warning' | 'primary' | 'success';
    module: string;
    visible?: boolean;
    active?: boolean;
  }

  interface NavSection {
    title: string;
    items: NavItem[];
  }

  const sections: NavSection[] = [
    {
      title: 'Centre de contrôle',
      items: [
        {
          to: ROUTES.dashboard,
          label: 'Tableau de bord général',
          icon: <LayoutDashboard className="w-4 h-4" />,
          module: 'dashboard',
        },
        {
          to: ROUTES.modules,
          label: 'Portail des Modules',
          icon: <Grid className="w-4 h-4" />,
          module: 'modules',
        },
      ],
    },
    {
      title: 'Commercial & Ventes',
      items: [
        {
          to: ROUTES.crm,
          label: 'CRM & Prospects',
          icon: <Users className="w-4 h-4" />,
          module: 'crm',
        },
        {
          to: ROUTES.customers,
          label: 'Fiches Clients 360°',
          icon: <Users className="w-4 h-4" />,
          module: 'customers',
        },
        {
          to: ROUTES.vehicles,
          label: 'Stock Véhicules (VN/VO)',
          icon: <Car className="w-4 h-4" />,
          module: 'vehicles',
        },
        {
          to: ROUTES.sales,
          label: 'Ventes & Devis',
          icon: <BadgePercent className="w-4 h-4" />,
          module: 'sales',
        },
        {
          to: '/proformas',
          label: 'Factures pro forma',
          icon: <FileText className="w-4 h-4" />,
          module: 'crm',
          visible: can('proformas.view'),
        },
        {
          to: ROUTES.showroom,
          label: 'Showroom & Réception',
          icon: <Compass className="w-4 h-4" />,
          module: 'showroom',
        },
        {
          to: ROUTES.deliveries,
          label: 'Livraisons Véhicules',
          icon: <Truck className="w-4 h-4" />,
          module: 'deliveries',
        },
      ],
    },
    {
      title: 'Après-Vente & Atelier',
      items: [
        {
          to: ROUTES.service,
          label: 'SAV & Ordres de Rép. (OR)',
          icon: <Wrench className="w-4 h-4" />,
          module: 'service',
        },
        {
          to: ROUTES.parts,
          label: 'Pièces de Rechange (PR)',
          icon: <Package className="w-4 h-4" />,
          module: 'parts',
        },
        {
          to: '/service/transit',
          label: 'Caisse de transit SAV',
          icon: <Wrench className="w-4 h-4" />,
          module: 'service',
          visible: can('service.transit.view'),
        },
        {
          to: '/parts/transit',
          label: 'Caisse de transit Magasin',
          icon: <Package className="w-4 h-4" />,
          module: 'parts',
          visible: can('parts.transit.view'),
        },
      ],
    },
    {
      title: 'Finance & Pilotage',
      items: [
        {
          to: ROUTES.billing,
          label: 'Facturation & Règl.',
          icon: <Receipt className="w-4 h-4" />,
          module: 'billing',
        },
        {
          to: can('treasury.view')?ROUTES.treasury:'/treasury/accounting',
          label: 'Comptabilité & Trésorerie',
          icon: <Landmark className="w-4 h-4" />,
          module: 'treasury',
          visible: can('treasury.view')||canAccessAccounting(currentUser.permissions),
        },
        {
          to: ROUTES.reports,
          label: 'Rapports et indicateurs',
          icon: <BarChart3 className="w-4 h-4" />,
          module: 'reports',
        },
        {
          to: ROUTES.documents,
          label: 'Documents & GED',
          icon: <FileText className="w-4 h-4" />,
          module: 'documents',
        },
        {
          to: ROUTES.hr,
          label: 'RH & Administration',
          icon: <Users className="w-4 h-4" />,
          module: 'hr',
        },
      ],
    },
    {
      title: 'Système & Concession',
      items: [
        {
          to: ROUTES.notifications,
          label: 'Centre de Notifications',
          icon: <Bell className="w-4 h-4" />,
          badge: unreadNotifs > 0 ? unreadNotifs : undefined,
          badgeVariant: 'danger',
          module: 'notifications',
        },
        {
          to: ROUTES.activity,
          label: 'Activité utilisateurs',
          icon: <History className="w-4 h-4" />,
          module: 'activity',
        },
        {
          to: ROUTES.users,
          label: 'Utilisateurs et habilitations',
          icon: <ShieldCheck className="w-4 h-4" />,
          module: 'users',
          visible: can('users.view')||can('roles.view')||canAccessSecurityCenter(currentUser.permissions),
          active: location.pathname===ROUTES.users||location.pathname==='/security/2fa',
        },
        {
          to: ROUTES.settings,
          label: 'Paramètres Concession',
          icon: <Settings className="w-4 h-4" />,
          module: 'settings',
          visible: canAccessSettings(currentUser.permissions),
        },
      ],
    },
  ];

  const isVisible=(item:NavItem)=>item.visible??Boolean(item.to&&canNavigateWithPermissions(currentUser.permissions,item.to));
  useEffect(()=>{const active=sections.find(section=>section.items.some(item=>item.active||(item.to&&location.pathname===item.to.split('?')[0])));if(active)setOpenSections(current=>({...current,[active.title]:true}))},[location.pathname,location.search]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-slate-600 select-none">
      {/* Brand Header */}
      <div className="h-20 px-5 flex items-center align-middle justify-center border-b border-white/10">
        <NavLink
          to={ROUTES.dashboard}
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 group"
        >
         
         
          {sidebarCollapsed ? <div><div className="w-[100%]"><img alt='LCA Logo' src='/images/logo-lca2.png'/></div></div> :<div className="w-[80%] p-5"><img alt='LCA Logo' src='/images/logo-lca2.png'/></div>}
        </NavLink>

        {/* Mobile close button */}
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="p-1.5 text-slate-400 hover:text-red rounded-lg lg:hidden"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation items scrollable area */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4 text-[13px] scrollbar-thin scrollbar-thumb-zinc-700">
        {sections.map((section, sIdx) => {
          // Filter items by RBAC permissions
          const visibleItems = section.items.filter(isVisible);
          if (visibleItems.length === 0) return null;

          return (
            <div key={sIdx} className={sIdx > 0 ? 'pt-3 border-t border-slate-100' : ''}>
              {!sidebarCollapsed && (
                <button type="button" aria-label={`${openSections[section.title]===false?'Déplier':'Replier'} ${section.title}`} onClick={()=>setOpenSections(current=>({...current,[section.title]:current[section.title]===false}))} className="mb-2 flex w-full items-center justify-between px-3 text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500"><span>{section.title}</span><ChevronDown className={`h-3 w-3 transition-transform ${openSections[section.title]===false?'-rotate-90':''}`}/></button>
              )}
              <div className={`${!sidebarCollapsed&&openSections[section.title]===false?'hidden':''} space-y-1`}>
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to!}
                    to={item.to!}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center gap-3 px-3 py-2 rounded-sm transition-colors cursor-pointer',
                        (item.active??isActive)
                          ? 'bg-[#8f1722] text-white font-semibold before:absolute before:-left-3 before:top-1 before:bottom-1 before:w-[3px] before:bg-grey-800'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-[#8f1722]',
                        sidebarCollapsed && 'justify-center px-2'
                      )
                    }
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {!sidebarCollapsed && (
                      <span className="flex-1 truncate">{item.label}</span>
                    )}
                    {!sidebarCollapsed && item.badge !== undefined && (
                      <span
                        className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0',
                          item.badgeVariant === 'danger' && 'bg-red-500 text-white',
                          item.badgeVariant === 'warning' && 'bg-amber-500 text-white',
                          item.badgeVariant === 'success' && 'bg-emerald-500 text-white',
                          item.badgeVariant === 'primary' && 'bg-blue-500 text-white',
                          (!item.badgeVariant || item.badgeVariant === 'default') && 'bg-slate-800 text-slate-300'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User Footer Profile & Collapse Toggle */}
      <div className="border-t border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-[#8f1722]/20 border border-[#8f1722]/60 flex items-center justify-center text-[#d2767e] shrink-0 font-bold text-xs">
            {currentUser.name.charAt(0)}
          </div>
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900">{currentUser.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{currentUser.roleTitle}</div>
            </div>
          )}
          <button
            onClick={toggleSidebar}
            className="ml-auto hidden shrink-0 cursor-pointer rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800 lg:flex"
            title={sidebarCollapsed ? 'Déplier le menu' : 'Replier le menu'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={cn(
          'hidden lg:block bg-white shrink-0 transition-all duration-200 ease-in-out border-r border-slate-200 z-20',
          sidebarCollapsed ? 'w-18' : 'w-64'
        )}
      >
        <div className="fixed inset-y-0 left-0 z-20 flex flex-col transition-all duration-200 ease-in-out" style={{ width: sidebarCollapsed ? '4.5rem' : '16rem' }}>
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-full z-10 shadow-2xl animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
