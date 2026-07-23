interface ResizeOptions {
  maxSize?: number; // sisi terpanjang maksimum (px)
  quality?: number; // 0..1 untuk JPEG
}

/**
 * Baca file gambar, resize agar sisi terpanjang <= maxSize (crop tengah ke persegi),
 * lalu kembalikan sebagai data URL JPEG terkompresi.
 */
export function resizeImageFile(
  file: File,
  { maxSize = 400, quality = 0.8 }: ResizeOptions = {}
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Gagal memuat gambar."));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const target = Math.min(maxSize, side);

        const canvas = document.createElement("canvas");
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas tidak didukung."));
        ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
