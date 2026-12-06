import assert from 'node:assert/strict';
import test from 'node:test';
import{positionedOcrText}from'../src/modules/treasury/bank-file-extraction.service.js';

test('coordonnées OCR : reconstruction stable des lignes et colonnes',()=>{
 const header='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext';
 const words=[['5','1','1','1','2','2','250','90','40','15','95','Crédit'],['5','1','1','1','2','1','30','90','40','15','95','Débit'],['5','1','1','1','1','2','250','40','40','15','95','Libellé'],['5','1','1','1','1','1','30','40','40','15','95','Date']];
 assert.equal(positionedOcrText([header,...words.map(row=>row.join('\t'))].join('\n')),'Date Libellé\nDébit Crédit');
});
