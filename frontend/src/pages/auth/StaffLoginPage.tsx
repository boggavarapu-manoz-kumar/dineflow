import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UtensilsCrossed, Lock, Mail, Building, ArrowRight, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { STUDIO_EASE } from '@/components/ui/MotionPrimitives';

export const StaffLoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email || !password) {
      setErrorMsg('Please enter your staff email and password.');
      return;
    }

    setLoading(true);
    try {
      const loggedInUser = await login(email, password);
      const role = loggedInUser?.role?.toUpperCase();
      if (role === 'WAITER') {
        navigate('/waiter/dashboard');
      } else if (role === 'KITCHEN_STAFF') {
        navigate('/kitchen/kds');
      } else if (role === 'CASHIER') {
        navigate('/admin/finance');
      } else if (role === 'SUPER_ADMIN') {
        navigate('/super-admin/dashboard');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF8F3] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 text-[#141518]">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#141518] flex items-center justify-center text-[#F5B800] mx-auto shadow-md shadow-[#141518]/10">
          <UtensilsCrossed className="w-6 h-6 stroke-[2.2]" />
        </div>
        <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141518]">
          DineFlow Hotel & Staff Portal
        </h2>
        <p className="mt-1.5 text-sm text-[#575B63]">
          Sign in for Hotel Administrators, Kitchen KDS, Cashiers, and Waitstaff.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: STUDIO_EASE }}
        className="mt-7 sm:mx-auto sm:w-full sm:max-w-md"
      >
        <div className="bg-white py-7 px-6 sm:px-8 shadow-[0_8px_30px_rgba(20,21,24,0.06)] rounded-[28px] border border-[#EAE6DC]">
          {errorMsg && (
            <div role="alert" className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-[#FAF8F3] rounded-2xl p-4 sm:p-5 border border-[#EAE6DC]/80 space-y-4">
              <div>
                <label htmlFor="staff-email" className="block text-xs font-semibold text-[#141518] mb-1.5">
                  Staff Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#848890] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="staff-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="manager@hotel.com"
                    className="w-full bg-white border border-[#EAE6DC] rounded-full pl-10 pr-4 py-2.5 text-sm text-[#141518] placeholder-[#848890] focus:outline-none focus:ring-2 focus:ring-[#F5B800] focus:border-[#E0A600]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="staff-password" className="block text-xs font-semibold text-[#141518]">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#848890] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="staff-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-white border border-[#EAE6DC] rounded-full pl-10 pr-10 py-2.5 text-sm text-[#141518] placeholder-[#848890] focus:outline-none focus:ring-2 focus:ring-[#F5B800] focus:border-[#E0A600]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#848890] hover:text-[#141518] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="tenant-slug" className="block text-xs font-semibold text-[#141518] mb-1.5">
                  Hotel Organization Slug <span className="text-[#848890] font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-[#848890] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="tenant-slug"
                    type="text"
                    value={tenantSlug}
                    onChange={(e) => setTenantSlug(e.target.value)}
                    placeholder="e.g. grand-heritage"
                    className="w-full bg-white border border-[#EAE6DC] rounded-full pl-10 pr-4 py-2.5 text-sm text-[#141518] placeholder-[#848890] focus:outline-none focus:ring-2 focus:ring-[#F5B800] focus:border-[#E0A600]"
                  />
                </div>
              </div>
            </div>

            <Button type="submit" variant="gold" size="lg" pill loading={loading} className="w-full">
              {loading ? 'Signing In...' : 'Sign In to Operations'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EAE6DC] text-center text-xs text-[#575B63]">
            Platform Engineer?{' '}
            <Link to="/super-admin/login" className="font-semibold text-[#141518] hover:underline">
              Super Admin Login
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
