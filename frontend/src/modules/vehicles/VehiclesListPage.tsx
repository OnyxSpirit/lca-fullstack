import React, { useDeferredValue, useEffect, useState } from 'react';
import { useNavigate,useSearchParams } from 'react-router-dom';
import {
  Car,
  Plus,
  Search,
  Filter,
  Grid,
  List,
  AlertTriangle,
  Fuel,
  Gauge,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useVehicleFilterOptionsQuery, useVehicleListQuery, useVehicleLocationCountsQuery, useVehicleStatsQuery } from '../../api/erpHooks';
import { useAuthStore } from '../../stores/authStore';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VehicleStatus, FuelType } from '../../types';
import { formatCurrency } from '../../lib/utils';
import { NewVehicleModal } from './NewVehicleModal';
import { implicitVehicleAgencyFilter } from './vehicleScopePolicy';
import { openOfficialPdf } from '../../services/businessPdf';
import {CommercialCatalogPage} from './CommercialCatalogPage';
import {VehicleTransfersPanel} from './VehicleTransfersPanel';
import {ServerPagination} from '../../components/common/ServerPagination';

export const VehiclesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams,setSearchParams]=useSearchParams();
  const currentAgency=useAuthStore(state=>state.currentAgency),can=useAuthStore(state=>state.can),permissionScope=useAuthStore(state=>state.permissionScope),canCreate=can('vehicles.create'),canViewFinancials=can('vehicles.financials.view');

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [stockSection,setStockSection]=useState<'units'|'models'>(()=>searchParams.get('section')==='models'?'models':'units');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [inventoryView, setInventoryView] = useState<'active'|'sold'|'all'>('active');
  const [selectedFuel, setSelectedFuel] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [selectedModel, setSelectedModel] = useState<string>('ALL');
  const [onlyDormant, setOnlyDormant] = useState(false);
  const [locationType,setLocationType]=useState<''|'PARC'|'SHOWROOM'|'GARAGE'>('');
  const [assignment,setAssignment]=useState('');
  const [presence,setPresence]=useState<''|'physical'|'ordered'>('');
  const vehicleOrderId=searchParams.get('vehicleOrderId')??'';
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState(10);
  const [isNewVehicleOpen, setIsNewVehicleOpen] = useState(false);
  const [transfersOpen,setTransfersOpen]=useState(false);
  const deferredSearch=useDeferredValue(searchQuery);
  const statusToDb:Record<string,string>={COMMANDE:'ordered',EN_TRANSIT:'in_transit',RECEPTIONNE:'received',PREPARATION:'preparation',DISPONIBLE:'available',DEMONSTRATION:'demo',RESERVE:'reserved',VENDU:'sold',LIVRE:'delivered'};
  const implicitAgencyId=implicitVehicleAgencyFilter(permissionScope('vehicles.view'),currentAgency?.id);
  const vehicleFilters={agencyId:implicitAgencyId,view:inventoryView,search:deferredSearch,status:selectedStatus==='ALL'?'':statusToDb[selectedStatus],type:selectedType==='ALL'?'':selectedType,fuel:selectedFuel==='ALL'?'':selectedFuel,brandId:selectedBrand==='ALL'?'':selectedBrand,modelId:selectedModel==='ALL'?'':selectedModel,dormant:onlyDormant,locationType,assignment,presence,vehicleOrderId,page,pageSize};
  const vehiclesQuery=useVehicleListQuery(vehicleFilters);
  const filterOptionsQuery=useVehicleFilterOptionsQuery({agencyId:implicitAgencyId,view:inventoryView,brandId:selectedBrand==='ALL'?'':selectedBrand,locationType});
  const statsQuery=useVehicleStatsQuery(implicitAgencyId),stats=statsQuery.data;
  const locationCounts=useVehicleLocationCountsQuery(implicitAgencyId,inventoryView).data;
  const vehicles = vehiclesQuery.data?.items ?? [];
  const filteredTotal=vehiclesQuery.data?.total??0;
  const totalPages=Math.max(1,vehiclesQuery.data?.totalPages??1);
  const brands=filterOptionsQuery.data?.brands??[],models=filterOptionsQuery.data?.models??[],locations=filterOptionsQuery.data?.locations??[];
  useEffect(()=>setPage(1),[deferredSearch,selectedStatus,inventoryView,selectedFuel,selectedType,selectedBrand,selectedModel,onlyDormant,locationType,assignment,presence,vehicleOrderId,implicitAgencyId]);
  useEffect(()=>{if(!vehicleOrderId)return;setStockSection('units');setSearchQuery('');setInventoryView('all');setSelectedStatus('ALL');setSelectedFuel('ALL');setSelectedType('ALL');setSelectedBrand('ALL');setSelectedModel('ALL');setOnlyDormant(false);setLocationType('');setAssignment('');setPresence('')},[vehicleOrderId]);
  useEffect(()=>{if(vehiclesQuery.data&&page>Math.max(1,vehiclesQuery.data.totalPages))setPage(Math.max(1,vehiclesQuery.data.totalPages))},[vehiclesQuery.data,page]);

  const filteredVehicles = vehicles;

  const availableCount = stats?.availableForSale??stats?.available??0;
  const dormantCount = stats?.dormant??0;
  const totalStockValue = stats?.stockValue??0;
  const hasFilters=Boolean(searchQuery||inventoryView!=='active'||selectedStatus!=='ALL'||selectedFuel!=='ALL'||selectedType!=='ALL'||selectedBrand!=='ALL'||selectedModel!=='ALL'||onlyDormant||locationType||assignment||presence||vehicleOrderId);
  const resetFilters=()=>{setSearchQuery('');setInventoryView('active');setSelectedStatus('ALL');setSelectedFuel('ALL');setSelectedType('ALL');setSelectedBrand('ALL');setSelectedModel('ALL');setOnlyDormant(false);setLocationType('');setAssignment('');setPresence('');setSearchParams({});setPage(1)};
  const inventoryPdfParams=new URLSearchParams();Object.entries({...vehicleFilters,page:undefined,pageSize:undefined}).forEach(([key,value])=>{if(value!==undefined&&value!==''&&value!==false)inventoryPdfParams.set(key,String(value))});

  if(stockSection==='models')return <div className="space-y-5"><div className="flex rounded-xl border bg-white p-1"><button className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600" onClick={()=>{setStockSection('units');setSearchParams({})}}>Véhicules en stock</button><button className="rounded-lg bg-[#8f1722] px-4 py-2 text-sm font-semibold text-white">Modèles sur commande</button></div><CommercialCatalogPage embedded/></div>;

  return (
    <div className="space-y-6">
      {(can('vehicles.catalog.view')||can('vehicles.catalog.manage'))&&<div className="flex rounded-xl border bg-white p-1"><button className="rounded-lg bg-[#8f1722] px-4 py-2 text-sm font-semibold text-white">Véhicules en stock</button><button className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600" onClick={()=>{setStockSection('models');setSearchParams({section:'models'})}}>Modèles sur commande</button></div>}
      <PageHeader
        title="Parc & Stock Véhicules (VN / VO)"
        subtitle="Catalogue des véhicules neufs et d’occasion en stock concession."
        breadcrumbs={[{ label: 'Accueil', href: '/dashboard' }, { label: 'Commercial' }, { label: 'Stock Véhicules' }]}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Grille
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tableau
              </button>
            </div>

            <Button variant="outline" size="sm" onClick={()=>void openOfficialPdf(`/vehicles/inventory/pdf?${inventoryPdfParams}`,'inventaire-vehicules.pdf')}>Inventaire PDF</Button>
            {/* Point d'entrée temporairement masqué — backend et workflow de transfert préservés. */}
            {canCreate&&<Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setIsNewVehicleOpen(true)}
            >
              Entrer en stock
            </Button>}
          </div>
        }
      />
      <VehicleTransfersPanel open={transfersOpen} onClose={()=>setTransfersOpen(false)}/>

      {/* KPI Highlights */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <button type="button" onClick={()=>{resetFilters();setPresence('')}} className={`p-4 rounded-xl border text-left ${!presence&&!onlyDormant?'border-[#8f1722] bg-red-50':'bg-white border-slate-200'}`}><span className="text-xs text-slate-500 font-medium">Total véhicules</span><div className="mt-1 text-xl font-bold">{stats?.total??0}</div></button>
        <button type="button" onClick={()=>{resetFilters();setPresence('physical')}} className={`p-4 rounded-xl border text-left ${presence==='physical'?'border-[#8f1722] bg-red-50':'bg-white border-slate-200'}`}><span className="text-xs text-slate-500 font-medium">Stock physique</span><div className="mt-1 text-xl font-bold">{stats?.physical??0}</div></button>
        <button type="button" onClick={()=>{resetFilters();setPresence('ordered')}} className={`p-4 rounded-xl border text-left ${presence==='ordered'?'border-[#8f1722] bg-red-50':'bg-white border-slate-200'}`}><span className="text-xs text-slate-500 font-medium">En commande</span><div className="mt-1 text-xl font-bold">{stats?.ordered??0}</div></button>
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Disponibles à la vente</span>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {availableCount} <span className="text-xs text-slate-400 font-normal">véhicule{availableCount===1?'':'s'} disponible{availableCount===1?'':'s'}</span>
            </div>
          </div>
          <Badge variant="success" size="md">En stock</Badge>
        </div>

        {canViewFinancials&&<div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Valeur marchande du parc</span>
            <div className="text-xl font-bold text-blue-700 mt-0.5">
              {formatCurrency(totalStockValue,vehicles[0]?.currencyCode??'XAF')}
            </div>
          </div>
          <Badge variant="primary" size="md">Commercial</Badge>
        </div>}

        <div
          onClick={() => setOnlyDormant(!onlyDormant)}
          className={`p-4 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            onlyDormant
              ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400/20'
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div>
            <span className="text-xs text-amber-700 font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              Stock dormant (&gt; 60 jours)
            </span>
            <div className="text-xl font-bold text-rose-600 mt-0.5">
              {dormantCount} véhicules
            </div>
          </div>
          <Badge variant="danger" size="md">
            {onlyDormant ? 'Filtre actif' : 'Filtrer'}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{[
        ['',`Tous ${locationCounts?.total??0}`],['PARC',`Parc automobile ${locationCounts?.park??0}`],['SHOWROOM',`Showroom ${locationCounts?.showroom??0}`],['GARAGE',`Garage ${locationCounts?.garage??0}`],['UNASSIGNED',`Non affectés ${locationCounts?.unassigned??0}`],
      ].map(([key,label])=>{const active=key==='UNASSIGNED'?assignment==='unassigned':locationType===key&&!assignment;return <button key={key} type="button" onClick={()=>{if(key==='UNASSIGNED'){setLocationType('');setAssignment('unassigned')}else{setLocationType(key as ''|'PARC'|'SHOWROOM'|'GARAGE');setAssignment('')}}} className={`rounded-xl border p-3 text-xs font-bold ${active?'border-[#8f1722] bg-red-50 text-[#8f1722]':'bg-white text-slate-600'}`}>{label}</button>})}</div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par marque, modèle, VIN, immatriculation..."
            className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={inventoryView} onChange={(e)=>{setInventoryView(e.target.value as 'active'|'sold'|'all');setSelectedStatus('ALL')}} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium">
            <option value="active">Stock actif</option><option value="sold">Vendus / livrés</option><option value="all">Tous les véhicules</option>
          </select>
          <select value={selectedType} onChange={(e)=>setSelectedType(e.target.value)} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium">
            <option value="ALL">Tous types</option><option value="new">VN</option><option value="used">VO</option>
          </select>
          <select value={selectedBrand} onChange={(e)=>{setSelectedBrand(e.target.value);setSelectedModel('ALL')}} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium" aria-label="Marque">
            <option value="ALL">Toutes marques</option>{brands.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </select>
          <select value={selectedModel} onChange={(e)=>setSelectedModel(e.target.value)} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium" aria-label="Modèle">
            <option value="ALL">Tous modèles</option>{models.map(model=><option key={model.id} value={model.id}>{model.name}</option>)}
          </select>
          <select value={locationType} onChange={e=>{setLocationType(e.target.value as ''|'PARC'|'SHOWROOM'|'GARAGE');setAssignment('')}} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium" aria-label="Type d’affectation"><option value="">Tous les emplacements</option><option value="PARC">Parc automobile</option><option value="SHOWROOM">Showroom</option><option value="GARAGE">Garage</option></select>
          <select value={assignment} onChange={e=>setAssignment(e.target.value)} className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium" aria-label="Affectation précise"><option value="">Toutes les affectations</option><option value="unassigned">Non affecté</option>{locations.map(location=><option key={location.id} value={location.id}>{location.name} · {location.agencyName}</option>)}</select>
          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium focus:outline-none"
          >
            <option value="ALL">Tous statuts</option>
            <option value="COMMANDE">En commande</option>
            <option value="EN_TRANSIT">En transit</option>
            <option value="RECEPTIONNE">Réceptionné</option>
            <option value="PREPARATION">En préparation</option>
            <option value="DISPONIBLE">Disponible</option>
            <option value="DEMONSTRATION">Démonstration</option>
            <option value="RESERVE">Réservé</option>
            <option value="VENDU">Vendu</option>
            <option value="LIVRE">Livré</option>
          </select>

          {/* Fuel Filter */}
          <select
            value={selectedFuel}
            onChange={(e) => setSelectedFuel(e.target.value)}
            className="text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 font-medium focus:outline-none"
          >
            <option value="ALL">Toutes énergies</option>
            <option value="Hybride Rechargeable">Hybride Rechargeable</option>
            <option value="Électrique">Électrique</option>
            <option value="Hybride">Hybride</option>
            <option value="Essence">Essence</option>
            <option value="Diesel">Diesel</option>
          </select>
          {hasFilters&&<Button variant="outline" size="sm" onClick={resetFilters}>Réinitialiser</Button>}
        </div>
      </div>

      {!vehiclesQuery.isLoading&&!vehiclesQuery.isError&&<p className="text-sm font-medium text-slate-600" aria-live="polite">{filteredTotal} véhicule{filteredTotal>1?'s':''} trouvé{filteredTotal>1?'s':''}</p>}
      {vehicleOrderId&&<div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"><span>Commande d’origine #{vehicleOrderId}</span><Button size="xs" variant="outline" onClick={()=>setSearchParams({})}>Retirer ce filtre</Button></div>}

      {vehiclesQuery.isLoading&&<div className="p-8 text-center text-sm text-slate-500">Chargement du stock…</div>}
      {vehiclesQuery.isError&&<div className="p-5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"><strong>Stock indisponible.</strong> {vehiclesQuery.error instanceof Error?vehiclesQuery.error.message:'Erreur API'}</div>}
      {!vehiclesQuery.isLoading&&!vehiclesQuery.isError&&vehicles.length===0&&<div className="p-10 bg-white border border-dashed rounded-xl text-center"><Car className="w-10 h-10 mx-auto text-slate-300 mb-2"/><p className="font-semibold text-slate-700">{hasFilters?'Aucun véhicule ne correspond à vos critères':'Aucun véhicule'}</p><p className="text-xs text-slate-500">{hasFilters?'Modifiez ou réinitialisez les filtres.':'Ajoutez un véhicule avec sa photo principale pour démarrer le catalogue.'}</p></div>}

      {/* GRID VIEW */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredVehicles.map((v) => (
            <div
              key={v.id}
              onClick={() => navigate(`/vehicles/${v.id}`)}
              className="bg-white rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-lg hover:border-blue-400 transition-all cursor-pointer overflow-hidden flex flex-col justify-between group"
            >
              <div>
                {/* Photo & Status Overlay */}
                <div className="relative aspect-16/9 bg-slate-100 overflow-hidden">
                  <img
                    src={v.photos[0]||'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="450"%3E%3Crect width="100%25" height="100%25" fill="%23e2e8f0"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" fill="%2364748b" font-size="24"%3EAucune photo%3C/text%3E%3C/svg%3E'}
                    alt={`${v.brand} ${v.model}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="450"%3E%3Crect width="100%25" height="100%25" fill="%23e2e8f0"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" fill="%2364748b" font-size="24"%3EAucune photo%3C/text%3E%3C/svg%3E'}}
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <StatusBadge status={v.status} type="vehicle" />
                  </div>
                  <div className="absolute top-2.5 right-2.5">
                    <Badge variant={v.type === 'Neuf' ? 'primary' : 'default'} size="sm">
                      {v.type}
                    </Badge>
                  </div>
                  {v.stockDays > 60 && (
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-rose-600/90 text-white rounded text-[10px] font-bold flex items-center gap-1 shadow-xs">
                      <AlertTriangle className="w-3 h-3" />
                      {v.stockDays} jours en stock
                    </div>
                  )}
                </div>

                {/* Body Details */}
                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-blue-700 transition-colors">
                      {v.brand} {v.model}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-1">{v.version}</p>
                  </div>

                  {/* Badges Info */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                    <div className="flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{v.mileage.toLocaleString()} km</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Fuel className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{v.fuel}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{v.year} • {v.transmission}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
                      <span>{v.registrationNumber || 'Nouveau'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price & Margin Footer */}
              <div className="p-4 pt-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase font-medium">Prix de vente</span>
                  <span className="text-base font-bold text-blue-700">
                    {formatCurrency(v.sellingPriceTTC,v.currencyCode)}
                  </span>
                </div>

                {canViewFinancials&&<div className="text-right">
                  <span className="text-[10px] text-slate-400 block uppercase font-medium">Marge Cible HT</span>
                  <span className="text-xs font-bold text-emerald-600">
                    {v.targetMarginHT==null?'—':`+${formatCurrency(v.targetMarginHT,v.currencyCode)}`}
                  </span>
                </div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Véhicule</th>
                  <th className="py-3 px-4">VIN / Immat</th>
                  <th className="py-3 px-4">Énergie & Boîte</th>
                  <th className="py-3 px-4">Kilométrage</th>
                  <th className="py-3 px-4">Jours en Stock</th>
                  <th className="py-3 px-4">Prix de vente</th>
                  {canViewFinancials&&<th className="py-3 px-4">Marge Cible HT</th>}
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => navigate(`/vehicles/${v.id}`)}
                    className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={v.photos[0]||'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="120"%3E%3Crect width="100%25" height="100%25" fill="%23e2e8f0"/%3E%3C/svg%3E'}
                          alt={v.model}
                          className="w-12 h-9 object-cover rounded-md border border-slate-200 shrink-0"
                          onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="120"%3E%3Crect width="100%25" height="100%25" fill="%23e2e8f0"/%3E%3C/svg%3E'}}
                        />
                        <div>
                          <span className="font-bold text-slate-900">{v.brand} {v.model}</span>
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{v.version}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-slate-800">{v.vin}</div>
                      <div className="text-[10px] text-slate-400">{v.registrationNumber}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <div>{v.fuel}</div>
                      <div className="text-[11px] text-slate-400">{v.transmission}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">{v.mileage.toLocaleString()} km</td>
                    <td className="py-3 px-4">
                      <span className={v.stockDays > 60 ? 'font-bold text-rose-600' : 'text-slate-600'}>
                        {v.stockDays} j
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-blue-700">{formatCurrency(v.sellingPriceTTC,v.currencyCode)}</td>
                    {canViewFinancials&&<td className="py-3 px-4 font-bold text-emerald-600">{v.targetMarginHT==null?'—':`+${formatCurrency(v.targetMarginHT,v.currencyCode)}`}</td>}
                    <td className="py-3 px-4">
                      <StatusBadge status={v.status} type="vehicle" />
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <Button size="xs" variant="outline" onClick={() => navigate(`/vehicles/${v.id}`)}>
                        Détail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!vehiclesQuery.isLoading&&!vehiclesQuery.isError&&<ServerPagination page={page} pageSize={pageSize} total={filteredTotal} totalPages={totalPages} loading={vehiclesQuery.isFetching} label="véhicule(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/>}

      {/* New Vehicle Modal */}
      <NewVehicleModal
        isOpen={isNewVehicleOpen}
        onClose={() => setIsNewVehicleOpen(false)}
      />
    </div>
  );
};
