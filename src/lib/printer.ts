let printCharacteristic: any = null;

export async function connectPrinter(): Promise<string> {
  const nav = navigator as any;
  if (!nav.bluetooth) {
    throw new Error("Web Bluetooth tidak didukung di peramban ini (Gunakan Chrome Android/PC).");
  }

  // Cari perangkat bluetooth
  let device;
  try {
    device = await nav.bluetooth.requestDevice({
      filters: [{ services: ['000018f0-0000-1000-8000-00805f9b34fb'] }],
      optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2']
    });
  } catch (e) {
    // Fallback jika tidak punya service UUID di atas
    device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2']
    });
  }

  if (!device) throw new Error("Tidak ada perangkat yang dipilih.");

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  
  // Cari characteristic yang bisa di-write (biasanya ini port printernya)
  for (const service of services) {
    const characteristics = await service.getCharacteristics();
    for (const char of characteristics) {
      if (char.properties.write || char.properties.writeWithoutResponse) {
        printCharacteristic = char;
        return device.name || "Printer Thermal";
      }
    }
  }
  throw new Error("Gagal menemukan port penulisan pada printer.");
}

export function isPrinterConnected() {
  return printCharacteristic !== null;
}

// Fungsi pembantu pemformatan ESC/POS
export class EscPosBuilder {
  private buffer: number[] = [];

  init() {
    this.buffer.push(0x1B, 0x40);
    return this;
  }

  alignCenter() {
    this.buffer.push(0x1B, 0x61, 0x01);
    return this;
  }

  alignLeft() {
    this.buffer.push(0x1B, 0x61, 0x00);
    return this;
  }

  alignRight() {
    this.buffer.push(0x1B, 0x61, 0x02);
    return this;
  }

  bold(on: boolean) {
    this.buffer.push(0x1B, 0x45, on ? 0x01 : 0x00);
    return this;
  }

  text(str: string) {
    for (let i = 0; i < str.length; i++) {
      this.buffer.push(str.charCodeAt(i));
    }
    return this;
  }

  textLine(str: string) {
    this.text(str);
    this.buffer.push(0x0A);
    return this;
  }

  newline(count = 1) {
    for (let i = 0; i < count; i++) this.buffer.push(0x0A);
    return this;
  }

  // Karakter separator -------
  separator(char = "-", length = 32) {
    this.textLine(char.repeat(length));
    return this;
  }

  cut() {
    this.buffer.push(0x1D, 0x56, 0x41, 0x10);
    return this;
  }

  async image(base64: string) {
    if (!base64 || !base64.startsWith("data:image")) return this;
    
    const img = new Image();
    img.src = base64;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return this;

    // Maksimal lebar printer thermal 58mm biasanya 384 dot
    const MAX_WIDTH = 384;
    let width = img.width;
    let height = img.height;

    if (width > MAX_WIDTH) {
      height = Math.round((height * MAX_WIDTH) / width);
      width = MAX_WIDTH;
    }
    // Pastikan lebar kelipatan 8
    width = Math.floor(width / 8) * 8;

    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const pixels = imgData.data;

    const bytesWidth = width / 8;
    const xL = bytesWidth & 0xff;
    const xH = (bytesWidth >> 8) & 0xff;
    const yL = height & 0xff;
    const yH = (height >> 8) & 0xff;

    // Command GS v 0 (Print raster bit image)
    this.buffer.push(0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x += 8) {
        let byte = 0;
        for (let b = 0; b < 8; b++) {
          const idx = (y * width + (x + b)) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b_color = pixels[idx + 2];
          const a = pixels[idx + 3];

          const luminance = r * 0.299 + g * 0.587 + b_color * 0.114;
          // Hitam jika gelap & tidak transparan
          if (luminance < 128 && a > 128) {
            byte |= 1 << (7 - b);
          }
        }
        this.buffer.push(byte);
      }
    }
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.buffer);
  }
}

export async function sendPrintData(data: Uint8Array) {
  if (!printCharacteristic) throw new Error("Printer belum terhubung.");
  
  // Karena Web Bluetooth punya limit data per write (misal 512 byte), 
  // kita pecah datanya menjadi beberapa chunk jika terlalu besar.
  const CHUNK_SIZE = 300;
  for (let i = 0; i < data.length; i += CHUNK_SIZE) {
    const chunk = data.slice(i, i + CHUNK_SIZE);
    await printCharacteristic.writeValue(chunk);
  }
}

export async function printReceipt(order: any, settings: any, cashGiven: number = 0) {
  if (!settings || !isPrinterConnected()) {
    throw new Error("Printer belum terhubung. Silakan hubungkan di menu Pengaturan > Struk.");
  }
  
  const builder = new EscPosBuilder();
  builder.init().alignCenter();
  
  if (settings.showLogoOnReceipt && settings.logo) {
    await builder.image(settings.logo);
  }
  
  if (settings.receiptHeader) {
    settings.receiptHeader.split("\n").forEach((line: string) => builder.textLine(line));
  }
  if (settings.address) settings.address.split("\n").forEach((line: string) => builder.textLine(line));
  if (settings.phone) builder.textLine(settings.phone);
  
  builder.separator().alignLeft();
  
  order.items.forEach((i: any) => {
    builder.textLine(`${i.qty}x ${i.name}`);
    const currency = settings.currencySymbol ?? "Rp";
    const lineTotal = currency + " " + (i.qty * i.price).toLocaleString("id-ID");
    const spaces = 32 - lineTotal.length;
    builder.textLine(" ".repeat(Math.max(0, spaces)) + lineTotal);
  });
  
  builder.separator();
  const formatRupiah = (n: number) => (settings.currencySymbol ?? "Rp") + " " + Math.round(n).toLocaleString("id-ID");
  builder.textLine(`Subtotal:              ${formatRupiah(order.subtotal)}`);
  if (order.discount > 0) {
    builder.textLine(`Diskon:               -${formatRupiah(order.discount)}`);
  }
  if (order.tax > 0) {
    builder.textLine(`Pajak:                 ${formatRupiah(order.tax)}`);
  }
  builder.textLine(`Total:                 ${formatRupiah(order.total)}`);
  
  const isCash = order.payments[0]?.method === "cash";
  const cash = isCash && cashGiven > 0 ? cashGiven : order.total;
  builder.textLine(`Tunai/Bayar:           ${formatRupiah(cash)}`);
  
  const change = cash - order.total;
  if (isCash && change > 0) {
    builder.textLine(`Kembali:               ${formatRupiah(change)}`);
  }
  
  builder.separator().alignCenter();
  if (settings.receiptFooter) {
    settings.receiptFooter.split("\n").forEach((line: string) => builder.textLine(line));
  }
  
  builder.newline(3).cut();
  await sendPrintData(builder.build());
}
