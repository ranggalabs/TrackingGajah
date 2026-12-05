import React, { useState } from 'react';
import axios from 'axios';
import { PhotoCarousel } from './PhotoCarousel';
import logoKehutanan from '../assets/login/Logo_Kementrian_Kehutanan.png';
import logoWayKambas from '../assets/login/Logo_Taman_Nasional_Waykambas.png';
import { Mail, Eye, EyeOff, AlertCircle } from 'lucide-react';

export interface LoggedInUser {
  guid: string;
  name: string;
  email: string;
  role: string;
  companyGuid: string;
}

interface LoginPageProps {
  onLoginSuccess: (user: LoggedInUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // Token disimpan server sebagai cookie httpOnly; di sini cukup data penggunanya
      const res = await axios.post('/v1/users/login', { email: email.trim(), password });
      const user: LoggedInUser | undefined = res.data?.data?.user;
      if (user) {
        onLoginSuccess(user);
      } else {
        setError('Respons server tidak valid.');
      }
    } catch (err) {
      const msg: string | string[] =
        (axios.isAxiosError(err) && err.response?.data?.message) || 'Gagal terhubung ke server.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-full lg:h-full w-full flex p-4 lg:p-5 select-none">
      {/* Satu kartu: foto di kiri, form di kanan. Latar putih polos agar kedua file logo menyatu */}
      <div className="neu-glow-card !bg-none !bg-white w-full rounded-[34px] p-3 flex flex-col lg:grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:grid-rows-1 gap-3">
      {/* Kiri (55%): foto gajah bergantian */}
      <section className="h-72 sm:h-96 lg:h-auto min-w-0 lg:min-h-0 shrink-0">
        <PhotoCarousel />
      </section>

      {/* Kanan (45%): logo instansi dan form login */}
      <section className="min-w-0 lg:min-h-0 shrink-0 flex flex-col items-center lg:overflow-y-auto">
        <div className="my-auto w-full flex flex-col items-center px-4 sm:px-8 py-4">
          <div className="w-full max-w-[520px] px-2 sm:px-6">
            <div className="mb-3 flex items-center justify-center gap-6">
              <img
                src={logoKehutanan}
                alt="Logo Kementerian Kehutanan Republik Indonesia"
                draggable={false}
                className="h-[clamp(72px,13vh,136px)] w-auto"
              />
              <span aria-hidden="true" className="w-px self-stretch my-2 bg-slate-200" />
              <img
                src={logoWayKambas}
                alt="Logo Taman Nasional Way Kambas"
                draggable={false}
                className="h-[clamp(64px,11.5vh,120px)] w-auto"
              />
            </div>

            {/* Title */}
            <h1 className="text-center text-[clamp(22px,3.6vh,34px)] font-semibold text-slate-800 leading-tight">
              Kawal Tanggap Gajah
            </h1>
            <h2 className="mt-1 mb-[clamp(16px,3.2vh,32px)] text-center text-[clamp(18px,2.8vh,24px)] font-normal text-slate-500 tracking-wide">
              Login
            </h2>

            {/* Error / Success Alerts */}
            {error && (
              <div className="mb-6 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-[clamp(20px,3.2vh,32px)]">
              {/* Email / ID Input with Envelope Icon on Right */}
              <div className="relative border-b border-slate-300 focus-within:border-blue-500 transition-colors pb-2">
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email atau ID Alat"
                  className="w-full bg-transparent pr-8 text-[17px] text-slate-700 placeholder-slate-400 focus:outline-none font-light"
                />
                <Mail className="w-6 h-6 text-slate-400 absolute right-0 top-0.5 stroke-[1.5]" />
              </div>

              {/* Password Input with Eye Icon on Right */}
              <div className="relative border-b border-slate-300 focus-within:border-blue-500 transition-colors pb-2">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi"
                  autoComplete="current-password"
                  className="w-full bg-transparent pr-8 text-[17px] text-slate-700 placeholder-slate-400 focus:outline-none font-light tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 top-0.5 text-slate-400 hover:text-blue-500 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-6 h-6 stroke-[1.5]" />
                  ) : (
                    <Eye className="w-6 h-6 stroke-[1.5]" />
                  )}
                </button>
              </div>

              {/* Tombol kirim */}
              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-[clamp(12px,1.9vh,18px)] px-10 rounded-full blue-grad blue-grad-shadow text-white text-[18px] font-normal tracking-wide hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Memeriksa...' : 'Login'}
                </button>
              </div>
            </form>
          </div>

        </div>
      </section>
      </div>
    </div>
  );
};
