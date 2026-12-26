import {documentFieldLabel,documentPresentationValue} from '../../shared/business-labels.js';
import {TECHNICAL_PROFILE_FIELDS} from '../vehicles/vehicle-technical-profile.js';

const labels:Record<string,string> = {
  body_type:'Carrosserie', color:'Couleur extérieure', real_power:'Puissance réelle',
  fiscal_power:'Puissance fiscale', equipment:'Équipements', co2_emissions:'Émissions de CO2',
  first_registration_date:'Première immatriculation',
};

const units:Record<string,string> = {
  mileage:'km', real_power:'ch', fiscal_power:'CV', co2_emissions:'g/km', displacement_cc:'cm³', combined_power_kw:'kW', maximum_torque_nm:'Nm',
  power_ch:'ch', acceleration_0_100_seconds:'s', maximum_speed_kmh:'km/h',
  electric_range_km:'km', combined_range_km:'km', fuel_tank_capacity_l:'l',
  fuel_consumption_l_100km:'l/100 km', length_mm:'mm', width_mm:'mm', height_mm:'mm',
  warranty_duration_months:'mois', warranty_mileage_limit_km:'km',
};

const technicalKeys = new Set<string>([
  ...TECHNICAL_PROFILE_FIELDS,'fuel_type','engine','transmission','mileage','year','interior_color',
  ...Object.keys(labels),
]);
const hidden = new Set(['catalog_price','currency_code','is_commercially_available']);
const booleanFields = new Set(['ventilated_front_discs','ventilated_rear_discs','remote_app_control']);

export function documentNumber(value:number){
  return new Intl.NumberFormat('fr-CG',{maximumFractionDigits:20}).format(value).replace(/[\u00a0\u202f]/g,' ');
}

export function documentDate(value:unknown):string{
  if(value instanceof Date){
    const local=new Intl.DateTimeFormat('fr-CG',{timeZone:'Africa/Brazzaville',dateStyle:'short',timeStyle:'medium'}).formatToParts(value);
    const get=(type:string)=>local.find(part=>part.type===type)?.value;
    return `${get('day')}/${get('month')}/${get('year')} à ${get('hour')}:${get('minute')}:${get('second')}`;
  }
  const raw=String(value??'').trim();
  const match=/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/.exec(raw);
  return match?`${match[3]}/${match[2]}/${match[1]}${match[4]?` à ${match[4]}`:''}`:raw;
}

function display(value:unknown):string{
  if(value==null)return '';
  if(typeof value==='boolean')return value?'Oui':'Non';
  if(typeof value==='number')return Number.isFinite(value)?documentNumber(value):'';
  if(typeof value==='string'){
    const text=value.trim().replace(/[\u00a0\u202f]/g,' ');
    if(['null','undefined'].includes(text.toLowerCase()))return '';
    if(text.startsWith('[')||text.startsWith('{')){
      try{return display(JSON.parse(text))}catch{return ''}
    }
    return text;
  }
  if(Array.isArray(value))return value.map(display).filter(Boolean).join(' • ');
  if(typeof value==='object'&&'name' in value)return display(value.name);
  return '';
}

export function vehicleDocumentSpecs(specs:unknown):Array<[string,string]>{
  if(!specs||typeof specs!=='object'||Array.isArray(specs))return [];
  const rows:Array<[string,string]>=[];
  for(const [field,value] of Object.entries(specs)){
    const key=field.replace(/[A-Z]/g,char=>'_'+char.toLowerCase());
    if(key==='additional_specs'&&Array.isArray(value)){
      for(const extra of value){
        const label=display(extra?.label),shown=display(extra?.value);
        if(label&&shown)rows.push([label,[shown,display(extra?.unit)].filter(Boolean).join(' ')]);
      }
      continue;
    }
    if(!technicalKeys.has(key)||hidden.has(key))continue;
    let shown=key==='first_registration_date'?documentDate(value):key==='year'||key==='model_year'?Number.isInteger(Number(value))?String(Number(value)):display(value):display(value);
    if(!shown)continue;
    if(booleanFields.has(key)&&['0','1'].includes(shown))shown=shown==='1'?'Oui':'Non';
    const unit=units[key];
    if(unit&&/^-?\d+(?:\.\d+)?$/.test(String(value)))shown=`${documentNumber(Number(value))} ${unit}`;
    if(key==='vehicle_type')shown=({new:'Véhicule neuf',used:'Véhicule d’occasion',demo:'Véhicule de démonstration',courtesy:'Véhicule de courtoisie'} as Record<string,string>)[shown.toLowerCase()]??String(documentPresentationValue('Type',value));
    const label=labels[key]??documentFieldLabel(key);
    rows.push([unit?label.replace(/ \([^()]+\)$/,''):label,shown]);
  }
  return rows;
}
