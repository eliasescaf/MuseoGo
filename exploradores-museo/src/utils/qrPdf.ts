import * as Print from 'expo-print';
import qrcode from 'qrcode-generator';

// Abre el diálogo de impresión del sistema con un QR grande por objeto
// (nombre + código), listo para imprimir o guardar como PDF desde el teléfono.
// (printAsync, sin archivo intermedio: en Android/Expo Go el PDF de
// printToFileAsync queda en una ruta que ni copyAsync ni Sharing pueden leer.)
export interface ItemQR {
    nombre: string;
    codigoQr: string;
    misionTitulo?: string;
}

const escaparHtml = (texto: string): string =>
    texto
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

export async function imprimirPdfQRs(items: ItemQR[], tituloCamino: string): Promise<void> {
    if (items.length === 0) {
        throw new Error('Este camino no tiene QRs para imprimir');
    }

    const bloques: string[] = [];
    for (const item of items) {
        // qrcode-generator: JS puro, el mismo motor que usa react-native-qrcode-svg en la app
        const qr = qrcode(0, 'M');
        qr.addData(item.codigoQr);
        qr.make();
        const svg = qr.createSvgTag({ cellSize: 10, margin: 8, scalable: true });
        bloques.push(
            `<div class="qr"><h2>${escaparHtml(item.nombre)}</h2>` +
            (item.misionTitulo ? `<p class="mision">${escaparHtml(item.misionTitulo)}</p>` : '') +
            `${svg}<p class="codigo">${escaparHtml(item.codigoQr)}</p></div>`
        );
    }

    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        body{font-family:sans-serif;color:#0F1F3D}
        h1{text-align:center;font-size:26px;margin-bottom:4px}
        .qr{page-break-inside:avoid;text-align:center;border:2px solid #dbe3ee;border-radius:16px;padding:24px;margin:24px auto;max-width:430px}
        .qr svg{width:260px;height:260px}
        .qr h2{margin:0 0 4px;font-size:20px}
        .mision{color:#64748b;margin:0 0 12px}
        .codigo{color:#94a3b8;font-size:12px;letter-spacing:2px;margin:12px 0 0}
    </style></head><body><h1>QRs — ${escaparHtml(tituloCamino)}</h1>${bloques.join('')}</body></html>`;

    await Print.printAsync({ html });
}
