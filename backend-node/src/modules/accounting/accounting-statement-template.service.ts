import type {Request} from 'express';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {assertCommonAccountingPermission} from './accounting-common-authorization.js';
import {validateCashFormulaLines,type CashFormulaLine} from './accounting-syscohada-cash-flow.js';
import {validateNoteTableColumns,validateNoteSubtables,type NoteTableColumn,type NoteSubtable} from './accounting-note-tables.js';

const identifier=(raw:unknown)=>{const value=String(raw??'');if(!/^[1-9]\d*$/.test(value))throw new HttpError(400,'Identifiant invalide');return value};
const text=(raw:unknown,max:number)=>typeof raw==='string'&&raw.trim().length>0&&raw.trim().length<=max?raw.trim():null;
const code=(raw:unknown,max=60)=>{const value=text(raw,max);return value&&/^[A-Za-z0-9_-]+$/.test(value)?value:null};
const order=(raw:unknown)=>Number.isInteger(Number(raw))&&Number(raw)>=0&&Number(raw)<=10000?Number(raw):null;
const types=new Set(['BALANCE_SHEET','INCOME_STATEMENT','CASH_FLOW','NOTES']);

export async function statementTemplateConfiguration(r:Request,raw:unknown){
 await assertCommonAccountingPermission(r,'accounting.statement.manage');
 const templateId=identifier(raw),templates=await query<RowDataPacket[]>('SELECT id,code,name,statement_type statementType,reference_source referenceSource,validation_status validationStatus,is_active isActive FROM accounting_statement_templates WHERE id=?',[templateId]);
 if(!templates[0])throw new HttpError(404,'Modèle introuvable');
 const[mappings,sections,formulaLines,subtables]=await Promise.all([
  query<RowDataPacket[]>('SELECT id,line_code code,line_label label,account_prefix accountPrefix,balance_side balanceSide,display_order displayOrder,presentation_side presentationSide,asset_component assetComponent,note_reference noteReference,cash_flow_category cashFlowCategory FROM accounting_statement_mappings WHERE template_id=? ORDER BY display_order,id',[templateId]),
  query<RowDataPacket[]>('SELECT s.id,s.code,s.label,s.source_kind sourceKind,s.is_required isRequired,s.reference_source referenceSource,s.display_order displayOrder,t.columns tableColumns FROM accounting_statement_note_sections s LEFT JOIN accounting_statement_note_tables t ON t.section_id=s.id WHERE s.template_id=? ORDER BY s.display_order,s.id',[templateId]),
  query<RowDataPacket[]>('SELECT line_code code,note_reference noteReference,terms FROM accounting_statement_formula_lines WHERE template_id=? ORDER BY id',[templateId]),
  query<RowDataPacket[]>('SELECT st.section_id sectionId,st.code,st.label,st.display_order displayOrder,st.columns FROM accounting_statement_note_subtables st JOIN accounting_statement_note_sections s ON s.id=st.section_id WHERE s.template_id=? ORDER BY st.display_order,st.id',[templateId]),
 ]);
 return{...templates[0],mappings,sections:sections.map(section=>({...section,subtables:subtables.filter(table=>String(table.sectionId)===String(section.id)).map(({sectionId,...table})=>table)})),formulaLines};
}

export async function createStatementTemplateDraft(r:Request,input:any){
 const templateCode=code(input?.code),name=text(input?.name,160),type=String(input?.statementType??''),reference=text(input?.referenceSource,500);
 if(!templateCode||!name||!types.has(type)||!reference)throw new HttpError(422,'Code, nom, type et source du modèle requis');
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.statement.manage',c);
  const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_statement_templates WHERE code=?',[templateCode]);if(existing.length)throw new HttpError(409,'Code de modèle déjà utilisé');
  const[created]=await c.execute<ResultSetHeader>("INSERT INTO accounting_statement_templates(code,name,statement_type,reference_source,validation_status,created_by) VALUES(?,?,?,?,'DRAFT',?)",[templateCode,name,type,reference,r.user!.sub]);
  return{id:String(created.insertId),code:templateCode,name,statementType:type,referenceSource:reference,validationStatus:'DRAFT'};
 });
}

export async function configureStatementTemplateDraft(r:Request,raw:unknown,input:any){
 const templateId=identifier(raw),mappings=input?.mappings,sections=input?.sections,formulaLines=input?.formulaLines??[];
 if(!Array.isArray(mappings)||mappings.length>500||!Array.isArray(sections)||sections.length>100||!Array.isArray(formulaLines)||formulaLines.length>17)throw new HttpError(422,'Correspondances, sections ou formules invalides');
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.statement.manage',c);
  const[templates]=await c.execute<RowDataPacket[]>('SELECT id,statement_type,validation_status FROM accounting_statement_templates WHERE id=? FOR UPDATE',[templateId]),template=templates[0];
  if(!template)throw new HttpError(404,'Modèle introuvable');
  const[runs]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_statement_runs WHERE template_id=? LIMIT 1',[templateId]);
  if(template.validation_status!=='DRAFT'||runs.length)throw new HttpError(409,'Seul un modèle brouillon sans état généré peut être modifié');
  const type=String(template.statement_type),cleanMappings:{code:string;label:string;prefix:string;side:string;displayOrder:number;presentationSide:string|null;assetComponent:string|null;noteReference:string|null;cashFlowCategory:string|null}[]=[];
  for(const item of mappings){const lineCode=code(item?.code),label=text(item?.label,255),prefix=typeof item?.accountPrefix==='string'&&/^\d{1,20}$/.test(item.accountPrefix)?item.accountPrefix:null,displayOrder=order(item?.displayOrder),side=String(item?.balanceSide??'NET'),presentationSide=item?.presentationSide==null?null:String(item.presentationSide),assetComponent=item?.assetComponent==null?null:String(item.assetComponent),noteReference=item?.noteReference==null||item.noteReference===''?null:text(item.noteReference,60),cashFlowCategory=item?.cashFlowCategory==null||item.cashFlowCategory===''?null:String(item.cashFlowCategory);
   if(!lineCode||!label||!prefix||displayOrder==null||!['NET','DEBIT','CREDIT'].includes(side)||noteReference===null&&item?.noteReference!=null&&item.noteReference!==''||presentationSide!=null&&!['ASSET','LIABILITY'].includes(presentationSide)||assetComponent!=null&&!['GROSS','AMORTIZATION','IMPAIRMENT'].includes(assetComponent))throw new HttpError(422,'Correspondance invalide');
   if(type==='BALANCE_SHEET'&&(presentationSide==='ASSET'&&!assetComponent||presentationSide==='LIABILITY'&&assetComponent||!presentationSide)||type!=='BALANCE_SHEET'&&(presentationSide||assetComponent)||type==='CASH_FLOW'&&(side!=='NET'||!['OPERATING','INVESTING','FINANCING'].includes(String(cashFlowCategory)))||type!=='CASH_FLOW'&&cashFlowCategory)throw new HttpError(422,'Catégorie, côté, composante ou signe incompatible avec le type d’état');
   cleanMappings.push({code:lineCode,label,prefix,side,displayOrder,presentationSide,assetComponent,noteReference,cashFlowCategory});
  }
  for(let i=0;i<cleanMappings.length;i++)for(let j=0;j<i;j++){const a=cleanMappings[i]!,b=cleanMappings[j]!;if(a.prefix.startsWith(b.prefix)||b.prefix.startsWith(a.prefix))throw new HttpError(422,'Préfixes de comptes recouvrants');if(a.code===b.code&&(a.label!==b.label||a.displayOrder!==b.displayOrder||a.presentationSide!==b.presentationSide||a.noteReference!==b.noteReference||a.cashFlowCategory!==b.cashFlowCategory))throw new HttpError(422,'Rubrique incohérente')}
  const cleanSections:{code:string;label:string;sourceKind:string;required:boolean;referenceSource:string|null;displayOrder:number;tableColumns:NoteTableColumn[]|null;subtables:NoteSubtable[]}[]=[];
  for(const item of sections){const sectionCode=code(item?.code),label=text(item?.label,255),sourceKind=String(item?.sourceKind??''),displayOrder=order(item?.displayOrder),referenceSource=item?.referenceSource==null||item.referenceSource===''?null:text(item.referenceSource,500);
   if(!sectionCode||!label||!['ACCOUNT_BALANCE','MANUAL'].includes(sourceKind)||displayOrder==null||referenceSource===null&&item?.referenceSource!=null&&item.referenceSource!==''||typeof item?.isRequired!=='boolean'||cleanSections.some(existing=>existing.code===sectionCode))throw new HttpError(422,'Section de note invalide');
   const tableColumns=item?.tableColumns==null||Array.isArray(item.tableColumns)&&item.tableColumns.length===0?null:validateNoteTableColumns(item.tableColumns);
   const subtables=item?.subtables==null||Array.isArray(item.subtables)&&item.subtables.length===0?[]:validateNoteSubtables(item.subtables);
   if(tableColumns&&subtables.length)throw new HttpError(422,'Une note ne peut combiner ancien tableau et grilles multiples');
   if(subtables.some(table=>table.columns.some(column=>column.reconcileToSection||column.reconcileToComparative)))throw new HttpError(422,'Les grilles multiples exigent un rapprochement détaillé propre à chaque grille');
   cleanSections.push({code:sectionCode,label,sourceKind,required:item.isRequired,referenceSource,displayOrder,tableColumns,subtables});
  }
  if(type!=='NOTES'&&cleanSections.length||cleanSections.some(section=>section.sourceKind==='ACCOUNT_BALANCE'&&!cleanMappings.some(mapping=>mapping.code===section.code)))throw new HttpError(422,'Sections incompatibles avec les correspondances');
  if(cleanSections.some(section=>section.sourceKind!=='ACCOUNT_BALANCE'&&(section.tableColumns?.some(column=>column.reconcileToSection||column.reconcileToComparative)||section.subtables.some(table=>table.columns.some(column=>column.reconcileToSection||column.reconcileToComparative)))))throw new HttpError(422,'Un rapprochement de note exige une source comptable');
  const cleanFormulaLines:CashFormulaLine[]=formulaLines.map((item:any)=>({line_code:String(item?.code??''),note_reference:item?.noteReference==null||item.noteReference===''?null:text(item.noteReference,60),terms:item?.terms}));
  if(type!=='CASH_FLOW'&&cleanFormulaLines.length||cleanFormulaLines.some((line,index)=>line.note_reference===null&&formulaLines[index]?.noteReference!=null&&formulaLines[index]?.noteReference!==''))throw new HttpError(422,'Formules incompatibles avec le modèle');
  if(cleanFormulaLines.length)validateCashFormulaLines(cleanFormulaLines,new Set(cleanMappings.map(mapping=>mapping.code)));
  if(cleanFormulaLines.length&&cleanMappings.some(mapping=>/^F[A-Q]$|^Z[A-H]$/.test(mapping.code)))throw new HttpError(422,'Réserver les codes FA à FQ et ZA à ZH aux postes réglementaires');
  await c.execute('DELETE st FROM accounting_statement_note_subtables st JOIN accounting_statement_note_sections s ON s.id=st.section_id WHERE s.template_id=?',[templateId]);
  await c.execute('DELETE t FROM accounting_statement_note_tables t JOIN accounting_statement_note_sections s ON s.id=t.section_id WHERE s.template_id=?',[templateId]);
  await c.execute('DELETE FROM accounting_statement_note_sections WHERE template_id=?',[templateId]);
  await c.execute('DELETE FROM accounting_statement_formula_lines WHERE template_id=?',[templateId]);
  await c.execute('DELETE FROM accounting_statement_mappings WHERE template_id=?',[templateId]);
  for(const mapping of cleanMappings)await c.execute('INSERT INTO accounting_statement_mappings(template_id,line_code,line_label,account_prefix,balance_side,display_order,presentation_side,asset_component,note_reference,cash_flow_category) VALUES(?,?,?,?,?,?,?,?,?,?)',[templateId,mapping.code,mapping.label,mapping.prefix,mapping.side,mapping.displayOrder,mapping.presentationSide,mapping.assetComponent,mapping.noteReference,mapping.cashFlowCategory]);
  for(const section of cleanSections){const[created]=await c.execute<ResultSetHeader>('INSERT INTO accounting_statement_note_sections(template_id,code,label,source_kind,is_required,reference_source,display_order) VALUES(?,?,?,?,?,?,?)',[templateId,section.code,section.label,section.sourceKind,section.required,section.referenceSource,section.displayOrder]);if(section.tableColumns)await c.execute('INSERT INTO accounting_statement_note_tables(section_id,columns) VALUES(?,?)',[created.insertId,JSON.stringify(section.tableColumns)]);for(const table of section.subtables)await c.execute('INSERT INTO accounting_statement_note_subtables(section_id,code,label,display_order,columns) VALUES(?,?,?,?,?)',[created.insertId,table.code,table.label,table.displayOrder,JSON.stringify(table.columns)])}
  for(const formula of cleanFormulaLines)await c.execute('INSERT INTO accounting_statement_formula_lines(template_id,line_code,note_reference,terms) VALUES(?,?,?,?)',[templateId,formula.line_code,formula.note_reference,JSON.stringify(formula.terms)]);
  return{templateId,mappingCount:cleanMappings.length,sectionCount:cleanSections.length,formulaCount:cleanFormulaLines.length,validationStatus:'DRAFT'};
 });
}

export async function validateStatementTemplateDraft(r:Request,raw:unknown){
 const templateId=identifier(raw);
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.statement.manage',c);
  const[templates]=await c.execute<RowDataPacket[]>('SELECT id,statement_type,validation_status,reference_source FROM accounting_statement_templates WHERE id=? FOR UPDATE',[templateId]),template=templates[0];
  if(!template)throw new HttpError(404,'Modèle introuvable');
  if(template.validation_status!=='DRAFT'||!String(template.reference_source??'').trim())throw new HttpError(409,'Modèle brouillon sourcé requis');
  const[mappings]=await c.execute<RowDataPacket[]>('SELECT line_code,account_prefix FROM accounting_statement_mappings WHERE template_id=?',[templateId]);
  const[sections]=await c.execute<RowDataPacket[]>('SELECT code,source_kind FROM accounting_statement_note_sections WHERE template_id=?',[templateId]);
  const[formulaRows]=await c.execute<RowDataPacket[]>('SELECT line_code,note_reference,terms FROM accounting_statement_formula_lines WHERE template_id=?',[templateId]);
  if(formulaRows.length){if(template.statement_type!=='CASH_FLOW')throw new HttpError(409,'Formules incompatibles avec le modèle');validateCashFormulaLines(formulaRows as CashFormulaLine[],new Set(mappings.map(mapping=>String(mapping.line_code))))}
  if(!mappings.length&&!(template.statement_type==='NOTES'&&sections.length)||template.statement_type==='NOTES'&&!sections.length)throw new HttpError(409,'Correspondances ou sections de notes insuffisantes');
  await c.execute("UPDATE accounting_statement_templates SET validation_status='VALIDATED',validated_by=? WHERE id=?",[r.user!.sub,templateId]);
  return{templateId,validationStatus:'VALIDATED'};
 });
}
