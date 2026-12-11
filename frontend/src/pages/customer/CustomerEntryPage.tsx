import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UtensilsCrossed, User, Phone, ArrowRight, AlertCircle, Sparkles, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { STUDIO_EASE } from '@/components/ui/MotionPrimitives';
import { enterCustomerSession } from '@/lib/authClient';

export const CustomerEntryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token');
  const [restaurantName, setRestaurantName] = useState(searchParams.get('restaurant') || 'The Grand Heritage');
  const [tableNumber, setTableNumber] = useState(searchParams.get('table') || '04');
  const [entryToken, setEntryToken] = useState(urlToken || '');

  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionCreated, setSessionCreated] = useState(false);

  // In local development, if opened directly without a ?token= QR parameter,
  // auto-fetch a valid HMAC-signed demo QR token from the local-only backend seeder.
  useEffect(() => {
    if (urlToken || !import.meta.env.DEV) {
      return;
    }
    const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8080/api/v1';
    fetch(`${apiBase}/health/local-demo`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json?.data?.entryToken) {
          setEntryToken(json.data.entryToken);
          if (json.data.restaurantName) setRestaurantName(json.data.restaurantName);
          if (json.data.tableNumber) setTableNumber(json.data.tableNumber);
        }
      })
      .catch(() => {
        // Ignore if local demo endpoint is disabled
      });
  }, [urlToken]);

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Please enter your name to proceed.');
      return;
    }

    if (!mobileNumber.trim() || mobileNumber.length < 8) {
      setErrorMsg('Please enter a valid mobile number for order status updates.');
      return;
    }

    setLoading(true);
    try {
      await enterCustomerSession(name.trim(), countryCode + mobileNumber.trim(), entryToken);
      setSessionCreated(true);
      setTimeout(() => {
        navigate('/customer/menu');
      }, 900);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired QR entry token. Please scan table QR again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF8F3] flex flex-col justify-center px-4 py-10 text-[#141518]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: STUDIO_EASE }}
        className="max-w-md w-full mx-auto space-y-6"
      >
        {/* Restaurant Identity Header */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#141518] flex items-center justify-center text-[#F5B800] mx-auto shadow-md shadow-[#141518]/10">
            <UtensilsCrossed className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-[#7A5600] uppercase bg-[#FEF6D8] border border-[#F5DC82] px-3 py-1 rounded-full">
              Table #{tableNumber}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141518] mt-3">
              Welcome to {restaurantName}
            </h1>
            <p className="text-sm text-[#575B63] mt-1">
              Scan, browse the live menu, and order directly from your table.
            </p>
          </div>
        </div>

        {/* Reference-Inspired Crisp White Outer Card + Soft Warm Form Surface */}
        <div className="bg-white rounded-[28px] p-5 sm:p-7 shadow-[0_8px_30px_rgba(20,21,24,0.06)] border border-[#EAE6DC]">
          {sessionCreated ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-[#FEF6D8] border border-[#F5DC82] text-[#7A5600] rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#141518]">Session Verified!</h3>
                <p className="text-xs text-[#575B63] mt-1">
                  Ready to browse the digital menu for Table #{tableNumber}.
                </p>
              </div>
              <div className="p-3.5 bg-[#FAF8F3] rounded-2xl border border-[#EAE6DC] text-xs text-[#575B63] text-left">
                <span className="font-semibold text-[#141518]">Opening Digital Menu:</span> Taking you straight to live ordering, cart, and real-time kitchen tracking.
              </div>
            </div>
          ) : (
            <form onSubmit={handleContinue} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="bg-[#FAF8F3] rounded-2xl p-4 sm:p-5 border border-[#EAE6DC]/80 space-y-4">
                <div>
                  <label htmlFor="guest-name" className="block text-xs font-semibold text-[#141518] mb-1.5">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#848890] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="guest-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full bg-white border border-[#EAE6DC] rounded-full pl-10 pr-4 py-2.5 text-sm text-[#141518] placeholder-[#848890] focus:outline-none focus:ring-2 focus:ring-[#F5B800] focus:border-[#E0A600]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="guest-mobile" className="block text-xs font-semibold text-[#141518] mb-1.5">
                    Mobile Number
                  </label>
                  <div className="flex gap-2">
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-white border border-[#EAE6DC] rounded-full px-3 py-2.5 text-sm text-[#141518] focus:outline-none focus:ring-2 focus:ring-[#F5B800]"
                    >
                      <option value="+91">+91</option>
                      <option value="+1">+1</option>
                      <option value="+44">+44</option>
                      <option value="+971">+971</option>
                    </select>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-[#848890] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="guest-mobile"
                        type="tel"
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="98765 43210"
                        className="w-full bg-white border border-[#EAE6DC] rounded-full pl-10 pr-4 py-2.5 text-sm text-[#141518] placeholder-[#848890] focus:outline-none focus:ring-2 focus:ring-[#F5B800] focus:border-[#E0A600]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#848890] mt-1.5">
                    Used solely for live kitchen status updates and your digital bill.
                  </p>
                </div>
              </div>

              <div className="pt-1">
                <Button type="submit" variant="gold" size="lg" pill loading={loading} className="w-full">
                  {loading ? 'Starting Dining Session...' : 'Continue to Menu'}
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </Button>
              </div>

              <div className="pt-1 flex items-center justify-center gap-3 text-[11px] text-[#575B63]">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#D49B00]" />
                  No password required
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F8A5F]" />
                  Private table session
                </span>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-[11px] text-[#848890]">
          Powered by <span className="font-bold text-[#141518]">DineFlow</span> · Scan. Order. Enjoy.
        </p>
      </motion.div>
    </div>
  );
};
