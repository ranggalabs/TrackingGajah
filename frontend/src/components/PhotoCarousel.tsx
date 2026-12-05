import React, { useEffect, useState } from 'react';
import foto1 from '../assets/login/foto_gajah_1.jpg';
import foto2 from '../assets/login/foto_gajah_2.jpg';
import foto3 from '../assets/login/foto_gajah_3.jpg';

// position: titik potong saat panel lebih sempit daripada foto
const PHOTOS = [
  { src: foto1, alt: 'Tiga ekor gajah bersama pawang di padang rumput', position: 'object-center' },
  { src: foto2, alt: 'Dua ekor gajah saling mendekatkan kepala', position: 'object-center' },
  { src: foto3, alt: 'Gajah mendekati mobil pengunjung', position: 'object-[35%_center]' },
];

const SLIDE_MS = 5000;

export const PhotoCarousel: React.FC = () => {
  const [active, setActive] = useState<number>(0);

  // Timer dibuat ulang tiap foto berganti, jadi klik pada garis ikut mereset hitungan 5 detik
  useEffect(() => {
    const timer = setTimeout(() => setActive((prev) => (prev + 1) % PHOTOS.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [active]);

  return (
    <div className="h-full w-full flex flex-col gap-3">
      <div className="relative flex-1 min-h-0 rounded-[24px] overflow-hidden bg-slate-200">
        {PHOTOS.map((photo, i) => (
          <img
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            aria-hidden={i !== active}
            draggable={false}
            className={`absolute inset-0 w-full h-full object-cover ${photo.position} transition-opacity duration-1000 ${
              i === active ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        {/* Panel keterangan di atas foto; tetap sama saat foto berganti */}
        <div className="absolute inset-x-3 bottom-3 lg:inset-x-5 lg:bottom-5 rounded-2xl border border-white/20 bg-slate-900/55 backdrop-blur-md px-4 py-3 lg:px-6 lg:py-5 text-white">
          <p className="text-[9px] lg:text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-300">
            Kementerian Kehutanan Republik Indonesia &bull; Taman Nasional Way Kambas
          </p>
          <p className="mt-1 text-sm lg:text-2xl font-semibold leading-snug">
            Menjaga Gajah Sumatera, Melindungi Warga Sekitar Hutan
          </p>
          <p className="mt-1.5 hidden lg:block text-sm font-light text-slate-200">
            Pemantauan pergerakan gajah melalui kalung pelacak GPS untuk mendukung respons yang cepat dan tepat.
          </p>
        </div>
      </div>

      {/* Garis penanda foto 1, 2, 3 */}
      <div className="flex items-center justify-center gap-2.5 shrink-0">
        {PHOTOS.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setActive(i)}
            aria-label={`Tampilkan foto ${i + 1}`}
            aria-current={i === active}
            className="py-1.5 cursor-pointer"
          >
            <span
              className={`block h-1.5 rounded-full transition-all duration-500 ${
                i === active ? 'w-12 blue-grad' : 'w-7 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
};
