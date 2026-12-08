import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import {
  useCreateVehicle,
  useCommercialModelsQuery,
  useCommercialModelImpact,
  useVehicleCreateAgenciesQuery,
  useVehicleReferencesQuery,
  useEligibleVehicleWarrantyProviders,
} from "../../api/erpHooks";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { numberOrUndefined } from "../../lib/numericInput";
import { formatCurrency } from "../../lib/utils";
import { hasVinStandardExcludedLetters, normalizeVin, normalizeVinInput, VIN_CONFORMITY_WARNING, VIN_PATTERN } from "./vehicleVin";
import {
  clearVehicleFinancialValues,
  vehiclePayloadForAgency,
} from "./vehicleScopePolicy";
import { receptionPricing } from "./vehicleReceptionPricing";
import {confirmAction}from'../../components/ui/BusinessDialog';
import {TechnicalCharacteristicsForm,technicalOverrides,technicalProfileValues,type TechnicalValues,type VehicleWarrantyDraft}from'./TechnicalCharacteristicsForm';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}
interface CatalogImage {
  dataUrl: string;
  name: string;
  primary: boolean;
}
const initial = {
  agencyId: "",
  vin: "",
  registrationNumber: "",
  brand: "",
  model: "",
  version: "",
  versionId: "",
  vehicleType: "used",
  bodyType: "SUV",
  year: String(new Date().getFullYear()),
  firstRegistrationDate: "",
  mileage: "",
  color: "",
  interiorColor: "",
  fuelType: "Essence",
  engine: "",
  transmission: "Automatique",
  fiscalPower: "",
  realPower: "",
  co2Emissions: "",
  status: "received",
  locationId: "",
  supplierId: "",
  purchasePrice: "",
  refurbishmentCost: "",
  transportCost: "",
  administrativeCost: "",
  additionalCosts: "",
  catalogPrice: "",
  salePrice: "",
  minimumPrice: "",
  hasReceptionDefect: false,
  receptionDefectDescription: "",
  receptionDefectDiscount: "0",
  receptionDefectDiscountReason: "",
  features: "",
  notes: "",
};
const numericFields = [
  "year",
  "mileage",
  "fiscalPower",
  "realPower",
  "co2Emissions",
  "purchasePrice",
  "refurbishmentCost",
  "transportCost",
  "administrativeCost",
  "additionalCosts",
  "catalogPrice",
  "salePrice",
  "minimumPrice",
  "receptionDefectDiscount",
] as const;

export async function optimizeImage(file: File): Promise<CatalogImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error(`${file.name}: format non accepté`);
  if (file.size > 8 * 1024 * 1024)
    throw new Error(`${file.name}: taille supérieure à 8 Mo`);
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / bitmap.width, 1200 / bitmap.height),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Optimisation de la photo impossible");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/webp", 0.84),
      name: file.name,
      primary: false,
    };
  } finally {
    bitmap.close();
  }
}

export const NewVehicleModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const createVehicle = useCreateVehicle(),
    agenciesQuery = useVehicleCreateAgenciesQuery(isOpen),
    currentAgency = useAuthStore((s) => s.currentAgency),
    addToast = useUiStore((s) => s.addToast);
  const canViewProfiles=useAuthStore(s=>s.can('vehicles.catalog.view')||s.can('vehicles.catalog.manage'));
  const canManageProfile=useAuthStore(s=>s.can('vehicles.catalog.manage'));
  const [form, setForm] = useState(initial),
    [images, setImages] = useState<CatalogImage[]>([]),
    [isProcessingImages, setIsProcessingImages] = useState(false),
    [vinError, setVinError] = useState("");
  const[technicalValues,setTechnicalValues]=useState<TechnicalValues>({}),[technicalScope,setTechnicalScope]=useState<'vehicle'|'profile'>('vehicle');
  const[warranty,setWarranty]=useState<VehicleWarrantyDraft>({hasWarranty:null,providerId:''});
  const agencies = agenciesQuery.data ?? [],
    selectedAgencyId =
      form.agencyId || agencies[0]?.id || currentAgency?.id || "",
    selectedAgency = agencies.find((agency) => agency.id === selectedAgencyId),
    currencyCode = selectedAgency?.currencyCode ?? "XAF",
    financialAllowed = Boolean(selectedAgency?.financialAllowed),
    references = useVehicleReferencesQuery(selectedAgencyId);
  const warrantyProviders=useEligibleVehicleWarrantyProviders(isOpen);
  const profiles=useCommercialModelsQuery(isOpen&&canViewProfiles,false);
  const selectedProfile=profiles.data?.find(profile=>profile.versionId===form.versionId);
  const impact=useCommercialModelImpact(form.versionId,isOpen&&technicalScope==='profile'&&canManageProfile);
  const receptionPrice=receptionPricing(form);
  const vinRef = useRef<HTMLInputElement>(null),
    normalizedVin = normalizeVin(form.vin),
    vinValid = VIN_PATTERN.test(normalizedVin),
    vinConformityWarning = hasVinStandardExcludedLetters(normalizedVin);
  useEffect(() => {
    if (isOpen && agencies.length)
      setForm((current) => ({
        ...current,
        agencyId: current.agencyId || agencies[0]!.id,
      }));
  }, [isOpen, agencies]);
  useEffect(() => { if (isOpen) setForm((current) => ({...current,locationId:""})) }, [isOpen, selectedAgencyId]);
  const field =
    (name: keyof typeof initial) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => {
      const value = event.target.value;
      setForm((current) => ({
        ...current,
        [name]: name === "vin" ? normalizeVinInput(value) : value,
      }));
      if (name === "vin") setVinError("");
    };
  const selectImages = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setIsProcessingImages(true);
    try {
      const files = Array.from(event.target.files ?? []);
      if (images.length + files.length > 8)
        throw new Error("Maximum 8 photos par véhicule");
      const next = await Promise.all(files.map(optimizeImage));
      setImages((current) =>
        [...current, ...next].map((image, index) => ({
          ...image,
          primary: index === 0,
        })),
      );
    } catch (error) {
      addToast({
        type: "error",
        title: "Préparation de la photo impossible",
        description: error instanceof Error ? error.message : "Image invalide",
      });
    } finally {
      setIsProcessingImages(false);
      event.target.value = "";
    }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!vinValid) {
      setVinError("Le VIN doit comporter exactement 17 caractères valides.");
      vinRef.current?.focus();
      return;
    }
    if(technicalScope==='profile'){
      const changed=Object.keys(technicalOverrides(technicalValues,selectedProfile));
      if(changed.length&&!await confirmAction('Modifier le profil commun de cette version',`${impact.data?.versionLabel??`${form.brand} ${form.model} — ${form.version}`} : ${impact.data?.affectedVehicles??0} véhicule(s) encore en stock peuvent utiliser ces valeurs. Champs modifiés : ${changed.join(', ')}. Les exceptions individuelles seront conservées.`))return;
    }
    const numbers = Object.fromEntries(
      numericFields.map((name) => [name, numberOrUndefined(form[name])]),
    );
    const payload = vehiclePayloadForAgency(
      {
        ...form,
        ...numbers,
        receptionInitialSalePrice:numbers.salePrice,
        salePrice:receptionPrice.final,
        agencyId: selectedAgencyId,
        vin: normalizedVin,
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        features: form.features
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        images: images.map(({ dataUrl, name }) => ({ dataUrl, name })),
        technicalScope,
        technicalValues:technicalScope==='profile'?technicalValues:technicalOverrides(technicalValues,selectedProfile),
        profileRevision:selectedProfile?.revision,
        confirmSharedProfile:technicalScope==='profile',
        ...(warranty.hasWarranty==null?{}:{warrantyAssignment:warranty}),
      },
      financialAllowed,
    );
    try {
      await createVehicle.mutateAsync(payload);
      addToast({
        type: "success",
        title: "Véhicule ajouté",
        description: `${form.brand} ${form.model} a été enregistré avec le statut sélectionné.`,
      });
      setForm(initial);
      setImages([]);
      setTechnicalValues({});setTechnicalScope('vehicle');setWarranty({hasWarranty:null,providerId:''});
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur API";
      if (/VIN/i.test(message)) {
        setVinError(message);
        vinRef.current?.focus();
      }
      addToast({
        type: "error",
        title: "Entrée en stock impossible",
        description: message,
      });
    }
  };
  const disabled =
    isProcessingImages ||
    createVehicle.isPending ||
    !vinValid ||
    !form.brand.trim() ||
    !form.model.trim() ||
    (financialAllowed&&Boolean(receptionPrice.error));
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Enregistrer un véhicule VN / VO"
      description="Entrée progressive : unité physique, version commune, informations commerciales et photographies facultatives."
      maxWidth="2xl"
    >
      <form onSubmit={submit} className="space-y-5">
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3"><h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">A — Identification et rattachement</h3><p className="text-xs text-slate-500">Commencez par l’unité physique et sa version normalisée. Les champs avancés restent facultatifs.</p></div>
          {agencies.length > 1 && (
            <label className="text-xs font-semibold">
              Agence de rattachement
              <select
                value={selectedAgencyId}
                onChange={(event) =>
                  setForm((current) =>
                    clearVehicleFinancialValues({
                      ...current,
                      agencyId: event.target.value,
                      locationId: "",
                    }),
                  )
                }
                className="mt-1 w-full p-2.5 border rounded-lg"
              >
                {agencies.map((agency) => (
                  <option key={agency.id} value={agency.id}>
                    {agency.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs font-semibold">
            Type
            <select
              value={form.vehicleType}
              onChange={field("vehicleType")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            >
              <option value="new">Véhicule neuf (VN)</option>
              <option value="used">Véhicule d’occasion (VO)</option>
            </select>
          </label>
          <label className="text-xs font-semibold">Statut initial<select value={form.status} onChange={field("status")} className="mt-1 w-full p-2.5 border rounded-lg"><option value="ordered">En commande</option><option value="in_transit">En transit</option><option value="received">Réceptionné</option><option value="preparation">En préparation</option><option value="available">Disponible</option></select></label>
          <label className="text-xs font-semibold">
            Marque *
            <input
              required
              value={form.brand}
              onChange={field("brand")}
              list="vehicle-brands"
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
            <datalist id="vehicle-brands">
              {references.data?.brands?.map(
                (item: { id: string; name: string }) => (
                  <option key={item.id} value={item.name} />
                ),
              )}
            </datalist>
          </label>
          <label className="text-xs font-semibold">
            Modèle *
            <input
              required
              value={form.model}
              onChange={field("model")}
              list="vehicle-models"
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
            <datalist id="vehicle-models">{references.data?.models?.filter((item:any)=>!form.brand||String(item.brand_id)===String(references.data?.brands?.find((brand:any)=>brand.name===form.brand)?.id)).map((item:any)=><option key={item.id} value={item.name}/>)}</datalist>
          </label>
          <label className="text-xs font-semibold">
            Version / finition
            <input
              value={form.version}
              onChange={field("version")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold sm:col-span-3">Version normalisée et profil commun
            <select value={form.versionId} onChange={event=>{const versionId=event.target.value,version=references.data?.versions?.find((item:any)=>String(item.id)===versionId),model=version&&references.data?.models?.find((item:any)=>String(item.id)===String(version.model_id)),brand=model&&references.data?.brands?.find((item:any)=>String(item.id)===String(model.brand_id)),profile=profiles.data?.find(item=>item.versionId===versionId);setTechnicalValues(technicalProfileValues(profile));setTechnicalScope('vehicle');setForm(current=>({...current,versionId,version:version?.name??current.version,model:model?.name??current.model,brand:brand?.name??current.brand,engine:profile?.engine_power??version?.engine??current.engine,fuelType:version?.fuel_type??current.fuelType,transmission:version?.transmission??current.transmission,realPower:String(profile?.power_ch??version?.power??current.realPower),catalogPrice:String(profile?.catalogPrice??current.catalogPrice)}))}} className="mt-1 w-full rounded-lg border p-2.5"><option value="">Saisie libre / version à créer</option>{references.data?.versions?.filter((version:any)=>!form.model||String(version.model_id)===String(references.data?.models?.find((model:any)=>model.name===form.model)?.id)).map((version:any)=><option key={version.id} value={version.id}>{references.data?.brands?.find((brand:any)=>String(brand.id)===String(references.data?.models?.find((model:any)=>String(model.id)===String(version.model_id))?.brand_id))?.name} · {references.data?.models?.find((model:any)=>String(model.id)===String(version.model_id))?.name} · {version.name}</option>)}</select>
            {selectedProfile?<span className="mt-1 block rounded bg-emerald-50 p-2 font-normal text-emerald-800">Profil technique commun trouvé : les valeurs connues sont proposées automatiquement. Sa modification reste séparée et gouvernée.</span>:form.versionId?<span className="mt-1 block font-normal text-amber-700">Aucun profil commun : l’entrée en stock reste autorisée.</span>:null}
          </label>
          <label className="text-xs font-semibold">
            VIN (17 caractères) *
            <input
              ref={vinRef}
              required
              maxLength={17}
              value={form.vin}
              onChange={field("vin")}
              onBlur={() =>
                setVinError(
                  vinValid
                    ? ""
                    : "Le VIN doit comporter exactement 17 caractères valides.",
                )
              }
              aria-invalid={Boolean(vinError)}
              className={`mt-1 w-full p-2.5 border rounded-lg uppercase font-mono ${vinError ? "border-red-500" : ""}`}
            />
            {vinError && (
              <span className="mt-1 block text-[11px] text-red-700">
                {vinError}
              </span>
            )}
            {vinConformityWarning && (
              <span role="status" className="mt-1 block rounded border border-amber-300 bg-amber-50 p-2 text-[11px] font-normal text-amber-900">
                {VIN_CONFORMITY_WARNING}
              </span>
            )}
          </label>
          <label className="text-xs font-semibold">
            Immatriculation
            <input
              value={form.registrationNumber}
              onChange={field("registrationNumber")}
              className="mt-1 w-full p-2.5 border rounded-lg uppercase"
            />
          </label>
          <label className="text-xs font-semibold">
            Carrosserie
            <input
              value={form.bodyType}
              onChange={field("bodyType")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            Année
            <input
              type="number"
              min="1900"
              value={form.year}
              onChange={field("year")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            1ère mise en circulation
            <FrenchNativeDateField
              value={form.firstRegistrationDate}
              onChange={field("firstRegistrationDate")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            Kilométrage
            <input
              type="number"
              min="0"
              step="1"
              value={form.mileage}
              onChange={field("mileage")}
              placeholder="Saisir le kilométrage"
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            Énergie
            <select
              value={form.fuelType}
              onChange={field("fuelType")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            >
              <option>Essence</option>
              <option>Diesel</option>
              <option>Hybride</option>
              <option>Hybride Rechargeable</option>
              <option>Électrique</option>
            </select>
          </label>
          <label className="text-xs font-semibold">
            Transmission
            <select
              value={form.transmission}
              onChange={field("transmission")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            >
              <option>Automatique</option>
              <option>Manuelle</option>
              <option>Double Débrayage</option>
            </select>
          </label>
          <label className="text-xs font-semibold">Moteur<input value={form.engine} onChange={field("engine")} className="mt-1 w-full rounded-lg border p-2.5"/></label>
          <label className="text-xs font-semibold">Puissance fiscale (CV)<input type="number" min="0" value={form.fiscalPower} onChange={field("fiscalPower")} className="mt-1 w-full rounded-lg border p-2.5"/></label>
          <label className="text-xs font-semibold">Puissance réelle (ch)<input type="number" min="0" value={form.realPower} onChange={field("realPower")} className="mt-1 w-full rounded-lg border p-2.5"/></label>
          <label className="text-xs font-semibold">Émissions CO₂ (g/km)<input type="number" min="0" value={form.co2Emissions} onChange={field("co2Emissions")} className="mt-1 w-full rounded-lg border p-2.5"/></label>
          <label className="text-xs font-semibold">
            Couleur extérieure
            <input
              value={form.color}
              onChange={field("color")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            Couleur intérieure
            <input
              value={form.interiorColor}
              onChange={field("interiorColor")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            />
          </label>
          <label className="text-xs font-semibold">
            Emplacement
            <select
              value={form.locationId}
              onChange={field("locationId")}
              className="mt-1 w-full p-2.5 border rounded-lg"
            >
              <option value="">Non affecté</option>
              {references.data?.locations?.map(
                (item: { id: string; name: string }) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="text-xs font-semibold">Fournisseur véhicule<select value={form.supplierId} onChange={field("supplierId")} className="mt-1 w-full p-2.5 border rounded-lg"><option value="">Non renseigné</option>{references.data?.suppliers?.map((item:{id:string;name:string;code:string})=><option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}</select></label>
        </section>
        <TechnicalCharacteristicsForm values={technicalValues} onChange={setTechnicalValues} profile={selectedProfile} scope={technicalScope} onScope={setTechnicalScope} canManageProfile={canManageProfile} versionLabel={form.versionId?`${form.brand} ${form.model} — ${form.version}`:undefined} warranty={warranty} onWarrantyChange={setWarranty} warrantyProviders={warrantyProviders.data??[]}/>
        {financialAllowed && (
          <section className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border">
            <div className="col-span-2 sm:col-span-3"><h3 className="text-sm font-bold uppercase tracking-wide">G — Informations commerciales et financières</h3><p className="text-xs text-slate-500">Visible uniquement selon les permissions financières de l’agence.</p></div>
            {(
              [
                [
                  "purchasePrice",
                  "Prix achat HT",
                  "Saisir le prix d\u2019achat",
                ],
                [
                  "refurbishmentCost",
                  "Remise en état HT",
                  "Saisir le coût de remise en état",
                ],
                ["transportCost", "Transport HT", "Saisir les frais de transport"],
                ["administrativeCost", "Frais administratifs HT", "Saisir les frais administratifs"],
                ["additionalCosts", "Autres frais HT", "Saisir les autres frais"],
                ["catalogPrice", "Prix catalogue HT", "Saisir le prix catalogue"],
                ["salePrice", "Prix de vente HT", "Saisir le prix de vente"],
                ["minimumPrice", "Prix minimum HT", "Saisir le prix minimum"],
              ] as const
            ).map(([name, label, placeholder]) => (
              <label key={name} className="text-xs font-semibold">
                {label} ({currencyCode === 'XAF' ? 'FCFA' : currencyCode})
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form[name]}
                  onChange={field(name)}
                  placeholder={placeholder}
                  className="mt-1 w-full p-2 border rounded-lg"
                />
              </label>
            ))}
          </section>
        )}
        {financialAllowed&&<section className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div><h4 className="text-sm font-bold uppercase tracking-wide">État du véhicule à la réception</h4><p className="text-xs text-slate-500">Déclarez uniquement le constat réalisé lors de cette entrée en stock.</p></div>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
            <label className="flex items-center gap-2 text-xs font-semibold"><input type="radio" name="reception-defect" checked={!form.hasReceptionDefect} onChange={()=>setForm(current=>({...current,hasReceptionDefect:false,receptionDefectDescription:'',receptionDefectDiscount:'0',receptionDefectDiscountReason:''}))}/> Aucun défaut constaté</label>
            <label className="flex items-center gap-2 text-xs font-semibold"><input type="radio" name="reception-defect" checked={form.hasReceptionDefect} onChange={()=>setForm(current=>({...current,hasReceptionDefect:true}))}/> Défaut constaté</label>
          </div>
          {form.hasReceptionDefect&&<div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold sm:col-span-2">Description du défaut *<textarea required maxLength={2000} value={form.receptionDefectDescription} onChange={field('receptionDefectDescription')} placeholder="Ex. Phare avant droit cassé" className="mt-1 min-h-20 w-full rounded-lg border p-2.5"/></label>
            <label className="text-xs font-semibold">Réduction liée au défaut ({currencyCode === 'XAF' ? 'FCFA' : currencyCode})<input type="number" min="0" step="0.01" value={form.receptionDefectDiscount} onChange={field('receptionDefectDiscount')} className="mt-1 w-full rounded-lg border p-2.5"/></label>
            <label className="text-xs font-semibold">Motif de la réduction {receptionPrice.discount>0?'*':''}<textarea required={receptionPrice.discount>0} maxLength={2000} value={form.receptionDefectDiscountReason} onChange={field('receptionDefectDiscountReason')} placeholder="Justification commerciale" className="mt-1 min-h-20 w-full rounded-lg border p-2.5"/></label>
          </div>}
          <div className="grid gap-2 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3"><div>Prix avant réduction<br/><b>{formatCurrency(receptionPrice.initial,currencyCode)}</b></div><div>Réduction liée au défaut<br/><b className="text-red-700">- {formatCurrency(receptionPrice.discount,currencyCode)}</b></div><div>Prix après réduction<br/><b className="text-emerald-700">{formatCurrency(receptionPrice.final,currencyCode)}</b></div></div>
          {receptionPrice.error&&<p role="alert" className="text-xs text-red-700">{receptionPrice.error}</p>}
        </section>}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold">H — Photographies individuelles du véhicule</h4>
              <p className="text-xs text-slate-500">
                Jusqu’à 8 images JPEG, PNG ou WebP. Elles peuvent être ajoutées ultérieurement.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {isProcessingImages ? "Préparation…" : "Ajouter"}
              <input
                disabled={isProcessingImages}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={selectImages}
                className="hidden"
              />
            </label>
          </div>
          {isProcessingImages && (
            <p className="text-xs text-amber-700">Préparation de la photo…</p>
          )}
          {images.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {images.map((image, index) => (
                <div
                  key={`${image.name}-${index}`}
                  className="relative aspect-4/3 rounded-lg overflow-hidden border"
                >
                  <img
                    src={image.dataUrl}
                    alt={image.name}
                    className="w-full h-full object-cover"
                  />
                  {index === 0 && (
                    <span className="absolute top-1 left-1 bg-red-800 text-white text-[10px] px-2 py-1 rounded flex gap-1">
                      <Star className="w-3 h-3" />
                      Principale
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Supprimer ${image.name}`}
                    onClick={() =>
                      setImages((current) =>
                        current
                          .filter((_, i) => i !== index)
                          .map((item, i) => ({ ...item, primary: i === 0 })),
                      )
                    }
                    className="absolute top-1 right-1 bg-white/90 p-1 rounded"
                  >
                    <Trash2 className="w-4 h-4 text-red-700" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center border-2 border-dashed rounded-xl text-xs text-slate-500">
              Aucune photographie. Vous pourrez en ajouter après l’enregistrement.
            </div>
          )}
        </section>
        <label className="text-xs font-semibold block">
          Équipements (séparés par des virgules)
          <input
            value={form.features}
            onChange={field("features")}
            className="mt-1 w-full p-2.5 border rounded-lg"
            placeholder="Climatisation, caméra de recul, GPS"
          />
        </label>
        <label className="text-xs font-semibold block">
          Notes internes
          <textarea
            value={form.notes}
            onChange={field("notes")}
            className="mt-1 w-full p-2.5 border rounded-lg"
          />
        </label>
        <div className="flex justify-end gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={disabled}>
            {isProcessingImages
              ? "Préparation de la photo…"
              : createVehicle.isPending
                ? "Enregistrement…"
                : "Enregistrer dans le stock"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
