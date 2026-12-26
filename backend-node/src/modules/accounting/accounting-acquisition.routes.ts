import {Router} from 'express';
import {asyncHandler} from '../../middleware/error-handler.js';
import {requireAgencyPermission as permit} from '../rbac/agency-authorization.js';
import * as service from './accounting-acquisition.service.js';
import * as depreciation from './accounting-depreciation.service.js';
import * as inventory from './accounting-asset-inventory.service.js';

export const accountingAcquisitionRouter=Router();
accountingAcquisitionRouter.patch('/accounting/acquisitions/:id/treatment',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.json(await service.classifyAcquisition(r,String(r.params.id),r.body?.treatment))));
accountingAcquisitionRouter.get('/accounting/acquisitions/:id/entries',permit('accounting.entry.view'),asyncHandler(async(r,res)=>res.json(await service.availableAcquisitionEntries(r,String(r.params.id)))));
accountingAcquisitionRouter.post('/accounting/acquisitions/:id/entry',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.json(await service.linkAcquisitionEntry(r,String(r.params.id),r.body?.entryId))));
accountingAcquisitionRouter.get('/accounting/acquisitions/:id/assets',permit('accounting.entry.view'),asyncHandler(async(r,res)=>res.json(await service.acquisitionAssets(r,String(r.params.id)))));
accountingAcquisitionRouter.post('/accounting/acquisitions/:id/assets',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.status(201).json(await service.createFixedAsset(r,String(r.params.id),r.body))));
accountingAcquisitionRouter.get('/accounting/assets/:id/depreciation',permit('accounting.entry.view'),asyncHandler(async(r,res)=>res.json(await depreciation.schedule(r,String(r.params.id)))));
accountingAcquisitionRouter.post('/accounting/assets/:id/depreciation',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.status(201).json(await depreciation.generateSchedule(r,String(r.params.id),r.body?.startConvention))));
accountingAcquisitionRouter.get('/accounting/assets/:id/inventories',permit('accounting.entry.view'),asyncHandler(async(r,res)=>res.json(await inventory.assetInventories(r,r.params.id))));
accountingAcquisitionRouter.post('/accounting/assets/:id/inventories',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.status(201).json(await inventory.recordAssetInventory(r,r.params.id,r.body))));
accountingAcquisitionRouter.post('/accounting/depreciation-installments/:id/prepare',permit('accounting.entry.create'),asyncHandler(async(r,res)=>res.status(201).json(await depreciation.prepareInstallment(r,String(r.params.id),r.body))));
