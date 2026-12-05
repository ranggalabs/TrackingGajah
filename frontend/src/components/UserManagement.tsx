import React, { useEffect, useState } from 'react';
import axios from 'axios';

interface Account {
  guid: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  isActivate: boolean;
}

interface LoginEntry {
  identifier: string;
  success: boolean;
  createdAt: string;
}

const errorText = (err: unknown): string => {
  const msg: string | string[] | undefined = axios.isAxiosError(err) ? err.response?.data?.message : undefined;
  return Array.isArray(msg) ? msg.join(', ') : msg || 'Permintaan gagal.';
};

const inputClass = 'w-full neu-inset-circle rounded-xl px-3.5 py-2 text-xs text-slate-700 focus:outline-none';

export const UserManagement: React.FC<{ currentUserGuid: string }> = ({ currentUserGuid }) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [logins, setLogins] = useState<LoginEntry[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Account['role']>('user');
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    try {
      const [users, history] = await Promise.all([
        axios.get('/v1/users/accounts'),
        axios.get('/v1/users/login-history'),
      ]);
      setAccounts(users.data?.data ?? []);
      setLogins(history.data?.data ?? []);
    } catch (err) {
      setMessage(errorText(err));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await axios.post('/v1/users/accounts', { name, email, password, role });
      setName('');
      setEmail('');
      setPassword('');
      setRole('user');
      setMessage('Pengguna berhasil ditambahkan.');
      await load();
    } catch (err) {
      setMessage(errorText(err));
    }
  };

  const toggleStatus = async (account: Account) => {
    const action = account.isActivate ? 'Nonaktifkan' : 'Aktifkan';
    if (!window.confirm(`${action} akun ${account.name}?`)) return;
    setMessage(null);
    try {
      await axios.patch(`/v1/users/accounts/${account.guid}/status`, { isActivate: !account.isActivate });
      await load();
    } catch (err) {
      setMessage(errorText(err));
    }
  };

  return (
    <div className="space-y-5">
      {message && <div className="text-[11px] text-blue-600">{message}</div>}

      <div>
        <h3 className="text-base font-semibold text-slate-700">Daftar Pengguna ({accounts.length})</h3>
        <div className="mt-2.5 space-y-2">
          {accounts.map((a) => (
            <div key={a.guid} className="neu-inset-circle rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-700 truncate">{a.name}</div>
                <div className="text-[10px] text-slate-400 truncate">
                  {a.email} • {a.role === 'admin' ? 'Admin' : 'Pengguna'} • {a.isActivate ? 'Aktif' : 'Nonaktif'}
                </div>
              </div>
              {a.guid !== currentUserGuid && (
                <button
                  type="button"
                  onClick={() => void toggleStatus(a)}
                  className="shrink-0 neu-card rounded-xl px-3 py-1.5 text-[11px] font-medium text-slate-600 cursor-pointer"
                >
                  {a.isActivate ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={addUser} className="space-y-2 pt-3 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-700">Tambah Pengguna</div>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" className={inputClass} />
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputClass} />
        <input required type="password" minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Kata sandi (minimal 6 karakter)" className={inputClass} />
        <select value={role} onChange={(e) => setRole(e.target.value as Account['role'])} className={inputClass}>
          <option value="user">Pengguna</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit" className="w-full py-2 rounded-xl blue-grad text-white text-xs font-medium cursor-pointer">
          Simpan Pengguna
        </button>
      </form>

      <div className="pt-3 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-700">Riwayat Login Terakhir</div>
        <div className="mt-2 space-y-1.5">
          {logins.map((l, i) => (
            <div key={`${l.createdAt}-${i}`} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate text-slate-600">{l.identifier}</span>
              <span className="shrink-0 text-slate-400">{new Date(l.createdAt).toLocaleString('id-ID')}</span>
              <span className={`shrink-0 font-semibold ${l.success ? 'text-emerald-600' : 'text-red-500'}`}>
                {l.success ? 'Berhasil' : 'Gagal'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
