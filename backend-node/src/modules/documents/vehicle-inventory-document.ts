import { documentBuffer, documentStyle, documentText, drawDocumentFooter, drawDocumentHeader } from './document-layout.js';
import { prepareVehicleDocumentImage } from './vehicle-document-image.js';
import { readDocumentFile } from './document-storage.js';
import type { getBusinessIdentity } from '../settings/setting-resolver.js';

type InventoryVehicle = {
  label: unknown;
  status: string;
  vin: unknown;
  stockNumber: unknown;
  year: unknown;
  engine: unknown;
  location: unknown;
  photo: string | null;
  illustration: string | null;
};

async function loadImage(path: string | null) {
  if (!path) return null;
  try {
    return await prepareVehicleDocumentImage(await readDocumentFile(path), 450, 240);
  } catch {
    return null;
  }
}

export async function renderVehicleInventory(
  identity: Awaited<ReturnType<typeof getBusinessIdentity>>,
  vehicles: InventoryVehicle[],
) {
  const pictures: Array<{ buffer: Buffer | null; label: string }> = [];
  for (const vehicle of vehicles) {
    const photo = await loadImage(vehicle.photo);
    const illustration = photo ? null : await loadImage(vehicle.illustration);
    pictures.push({ buffer: photo ?? illustration, label: photo ? 'Photographie du véhicule' : 'Illustration du modèle' });
  }
  const { colors, title } = documentStyle;
  const date = new Intl.DateTimeFormat('fr-CG', { dateStyle: 'short', timeZone: identity.timezone }).format(new Date());
  return documentBuffer(doc => {
    const header = () => drawDocumentHeader(doc, identity, 'INVENTAIRE DES VÉHICULES', `${vehicles.length} véhicule(s)`, `Édité le ${date}`);
    header();
    let y: number = title.contentY;
    if (!vehicles.length) {
      doc.fillColor(colors.muted).font('Helvetica').fontSize(9)
        .text('Aucun véhicule ne correspond aux filtres actifs.', 42, y, { width: 511 });
    }
    for (const [index, vehicle] of vehicles.entries()) {
      const image = pictures[index]!;
      const label = documentText(vehicle.label) || 'Véhicule';
      const values = [
        `Statut : ${vehicle.status}`,
        `VIN : ${documentText(vehicle.vin) || 'Non renseigné'}`,
        `Référence interne : ${documentText(vehicle.stockNumber) || 'Non renseignée'}`,
        documentText(vehicle.year) && `Année : ${documentText(vehicle.year)}`,
        documentText(vehicle.engine) && `Motorisation : ${documentText(vehicle.engine)}`,
        documentText(vehicle.location) && `Emplacement : ${documentText(vehicle.location)}`,
      ].filter(Boolean).join('\n');
      const width = 332;
      const titleHeight = doc.font('Helvetica-Bold').fontSize(10).heightOfString(label, { width });
      const bodyHeight = doc.font('Helvetica').fontSize(8.5).heightOfString(values, { width, lineGap: 2 });
      const height = Math.max(112, titleHeight + bodyHeight + 28);
      if (y + height > 724) {
        doc.addPage();
        header();
        y = title.contentY;
      }
      doc.roundedRect(42, y, 511, height, 4).strokeColor(colors.border).lineWidth(0.5).stroke();
      doc.roundedRect(54, y + 11, 138, 73, 3).fill(colors.surface);
      let caption = 'Aucune photographie disponible';
      if (image.buffer) {
        try {
          doc.image(image.buffer, 54, y + 11, { fit: [138, 73], align: 'center', valign: 'center' });
          caption = image.label;
        } catch {
          caption = 'Image indisponible';
        }
      }
      doc.fillColor(colors.muted).font('Helvetica').fontSize(7).text(caption, 54, y + 90, { width: 138, align: 'center' });
      doc.fillColor(colors.text).font('Helvetica-Bold').fontSize(10).text(label, 208, y + 11, { width });
      doc.font('Helvetica').fontSize(8.5).text(values, 208, y + titleHeight + 17, { width, lineGap: 2 });
      y += height + 8;
    }
    drawDocumentFooter(doc, identity);
  });
}
