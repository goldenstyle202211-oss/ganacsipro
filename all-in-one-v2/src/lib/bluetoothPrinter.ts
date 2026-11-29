import { BusinessProfile, Sale } from '@/src/types/store';

// Standard BLE printer GATT service UUIDs (Thermal 58mm/80mm ESC/POS printers)
const PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

interface ConnectedPrinter {
  deviceName: string;
  characteristic: {
    writeValue: (data: BufferSource) => Promise<void>;
    writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
    properties?: { write?: boolean; writeWithoutResponse?: boolean };
  };
  disconnect: () => void;
}

let activePrinter: ConnectedPrinter | null = null;

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function getConnectedPrinterName(): string | null {
  return activePrinter?.deviceName || null;
}

export function disconnectBluetoothPrinter(): void {
  try {
    activePrinter?.disconnect();
  } catch {
    // ignore
  }
  activePrinter = null;
}

export async function connectBluetoothPrinter(): Promise<{ ok: boolean; deviceName?: string; error?: string }> {
  if (!isWebBluetoothSupported()) {
    return {
      ok: false,
      error: 'Web Bluetooth is not supported in this browser. Use Chrome/Edge on Android or Desktop, or use Print / PDF.',
    };
  }

  try {
    const bt = (navigator as unknown as {
      bluetooth: {
        requestDevice: (opts: {
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<{
          name?: string;
          gatt?: {
            connected: boolean;
            connect: () => Promise<{
              getPrimaryServices: () => Promise<
                Array<{
                  getCharacteristics: () => Promise<
                    Array<{
                      writeValue: (data: BufferSource) => Promise<void>;
                      writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
                      properties: { write?: boolean; writeWithoutResponse?: boolean };
                    }>
                  >;
                }>
              >;
            }>;
            disconnect: () => void;
          };
          addEventListener?: (ev: string, cb: () => void) => void;
        }>;
      };
    }).bluetooth;

    const device = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_SERVICES,
    });

    if (!device.gatt) {
      return { ok: false, error: 'Selected Bluetooth device does not support GATT printing.' };
    }

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();

    let writableChar: ConnectedPrinter['characteristic'] | null = null;
    for (const service of services) {
      try {
        const chars = await service.getCharacteristics();
        for (const ch of chars) {
          if (ch.properties.writeWithoutResponse || ch.properties.write) {
            writableChar = ch;
            break;
          }
        }
        if (writableChar) break;
      } catch {
        // skip restricted service
      }
    }

    if (!writableChar) {
      device.gatt.disconnect();
      return { ok: false, error: 'No writable ESC/POS characteristic found on this printer.' };
    }

    const deviceName = device.name || 'Thermal Printer';
    device.addEventListener?.('gattserverdisconnected', () => {
      activePrinter = null;
    });

    activePrinter = {
      deviceName,
      characteristic: writableChar,
      disconnect: () => device.gatt?.disconnect(),
    };

    return { ok: true, deviceName };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Bluetooth pairing cancelled';
    return { ok: false, error: msg };
  }
}

function encodeAscii(str: string): number[] {
  const safe = str
    .replace(/→/g, '->')
    .replace(/·/g, '-')
    .replace(/—|–/g, '-')
    .replace(/[^\x20-\x7E\n]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < safe.length; i++) {
    bytes.push(safe.charCodeAt(i) & 0x7f);
  }
  return bytes;
}

function padColumns(left: string, right: string, width: number): string {
  const cleanLeft = left.slice(0, Math.max(4, width - right.length - 1));
  const spaces = Math.max(1, width - cleanLeft.length - right.length);
  return `${cleanLeft}${' '.repeat(spaces)}${right}`;
}

export function buildEscPosReceiptBytes(
  sale: Sale,
  business: BusinessProfile,
  formatMoneyFn: (n: number) => string,
  paperWidth: '58mm' | '80mm' = '80mm'
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 42;
  const sep = '-'.repeat(cols);
  const bytes: number[] = [];

  const pushText = (txt: string) => bytes.push(...encodeAscii(txt));
  const pushLine = (txt = '') => {
    pushText(txt);
    bytes.push(0x0a);
  };

  // ESC @ (Initialize printer)
  bytes.push(0x1b, 0x40);
  // Center align + Bold + Double height for store name
  bytes.push(0x1b, 0x61, 0x01); // center
  bytes.push(0x1b, 0x45, 0x01); // bold on
  bytes.push(0x1d, 0x21, 0x01); // double height
  pushLine(business.name || 'GANACSIPRO');
  bytes.push(0x1d, 0x21, 0x00); // normal size
  bytes.push(0x1b, 0x45, 0x00); // bold off
  if (business.address || business.city) pushLine([business.address, business.city].filter(Boolean).join(', '));
  if (business.phone) pushLine(`Tel: ${business.phone}`);
  pushLine(sep);

  // Left align receipt metadata
  bytes.push(0x1b, 0x61, 0x00);
  pushLine(padColumns(`Receipt: ${sale.number}`, (sale.date || '').slice(0, 10), cols));
  pushLine(`Customer: ${sale.customerName}`);
  if (sale.employee) pushLine(`Cashier: ${sale.employee}`);
  pushLine(sep);

  // Items
  sale.items.forEach((it) => {
    pushLine(it.name.slice(0, cols));
    const qtyText = `  ${it.qty}${it.unitShort ? it.unitShort : ''} x ${formatMoneyFn(it.price)}`;
    pushLine(padColumns(qtyText, formatMoneyFn(it.total), cols));
  });

  pushLine(sep);
  pushLine(padColumns('Subtotal', formatMoneyFn(sale.subtotal), cols));
  if (sale.discount > 0) {
    pushLine(padColumns('Discount', `-${formatMoneyFn(sale.discount)}`, cols));
  }
  if (sale.tax > 0) {
    pushLine(padColumns(business.taxName || 'Tax', formatMoneyFn(sale.tax), cols));
  }

  // Bold Total
  bytes.push(0x1b, 0x45, 0x01);
  pushLine(padColumns('TOTAL', formatMoneyFn(sale.total), cols));
  bytes.push(0x1b, 0x45, 0x00);

  pushLine(padColumns('Paid', formatMoneyFn(sale.paid), cols));
  const due = Math.max(0, +(sale.total - sale.paid).toFixed(2));
  if (due > 0.01) {
    pushLine(padColumns('Balance Due', formatMoneyFn(due), cols));
  }
  if (sale.payments.length > 0) {
    pushLine(`Method: ${sale.payments.map((p) => p.method.toUpperCase()).join(', ')}`);
  }

  pushLine(sep);
  bytes.push(0x1b, 0x61, 0x01); // center
  pushLine(business.receiptFooter || 'Thank you for your business!');
  pushLine('');
  pushLine('');

  // GS V 66 3 (Partial cut with feed)
  bytes.push(0x1d, 0x56, 0x42, 0x03);

  return new Uint8Array(bytes);
}

async function writeBleChunks(data: Uint8Array): Promise<void> {
  if (!activePrinter) throw new Error('No Bluetooth printer connected');
  const chunkSize = 80;
  for (let offset = 0; offset < data.length; offset += chunkSize) {
    const chunk = data.slice(offset, offset + chunkSize);
    if (activePrinter.characteristic.properties?.writeWithoutResponse && activePrinter.characteristic.writeValueWithoutResponse) {
      await activePrinter.characteristic.writeValueWithoutResponse(chunk);
    } else {
      await activePrinter.characteristic.writeValue(chunk);
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

export async function printReceiptViaBluetooth(
  sale: Sale,
  business: BusinessProfile,
  formatMoneyFn: (n: number) => string,
  paperWidth: '58mm' | '80mm' = '80mm'
): Promise<{ ok: boolean; deviceName?: string; error?: string }> {
  if (!activePrinter) {
    const conn = await connectBluetoothPrinter();
    if (!conn.ok) return conn;
  }
  try {
    const payload = buildEscPosReceiptBytes(sale, business, formatMoneyFn, paperWidth);
    await writeBleChunks(payload);
    return { ok: true, deviceName: activePrinter?.deviceName };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Bluetooth print failed' };
  }
}

export async function kickCashDrawerViaBluetooth(): Promise<{ ok: boolean; error?: string }> {
  if (!activePrinter) {
    const conn = await connectBluetoothPrinter();
    if (!conn.ok) return conn;
  }
  try {
    // ESC p 0 25 250 -> open RJ11 cash drawer connected to ESC/POS printer
    await writeBleChunks(new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Cash drawer signal failed' };
  }
}
