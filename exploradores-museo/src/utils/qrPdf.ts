import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import QRCode from 'qrcode';

// Genera un PDF imprimible con un QR grande por objeto (nombre + código) y lo
// abre en el menú de compartir/descargar del teléfono.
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

export async function generarYCompartirPdfQRs(items: ItemQR[], tituloCamino: string): Promise<void> {
    if (items.length === 0) {
        throw new Error('Este camino no tiene QRs para imprimir');
    }
    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Compartir no está disponible en este dispositivo');
    }

    const bloques: string[] = [];
    for (const item of items) {
        const svg = await QRCode.toString(item.codigoQr, {
            type: 'svg',
            margin: 1,
            width: 420,
            color: { dark: '#0F1F3D', light: '#ffffff' },
        });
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

    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `QRs de ${tituloCamino}`,
        UTI: 'com.adobe.pdf',
    });
}
