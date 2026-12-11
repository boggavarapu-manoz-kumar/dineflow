import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode,
  Smartphone,
  ChefHat,
  ConciergeBell,
  Building2,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Sparkles,
  Plus,
  ShoppingBag,
  Zap,
  Layers,
  CreditCard,
  Activity,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Card';
import {
  Reveal,
  StaggerGrid,
  StaggerItem,
  TactileCard,
  FloatingBadge,
  KineticMarquee,
  STUDIO_EASE,
} from '@/components/ui/MotionPrimitives';

const MARQUEE_ITEMS = [
  'Instant QR Table Ordering',
  'Real-Time Kitchen Display (KDS)',
  'Waiter Live Dispatch',
  '3-Phase Payment Ledger',
  'Zero App Downloads',
  'Multi-Tenant Isolation',
  'STOMP WebSockets',
  'Cloud S3 Invoices',
];

const WORKFLOW_STEPS = [
  {
    id: 'qr',
    num: '01',
    label: 'Scan QR',
    title: 'Zero-Password Table Entry',
    desc: 'Guests scan a cryptographically signed HMAC table QR code, enter their name & mobile, and unlock the live branch menu in under 3 seconds.',
    metric: '< 3s onboarding',
  },
  {
    id: 'kds',
    num: '02',
    label: 'Kitchen KDS',
    title: 'Instant Ticket Routing',
    desc: 'Accepted orders stream via transactional outbox & STOMP WebSockets straight to kitchen screens with elapsed timers, variants, and prep controls.',
    metric: 'Real-time STOMP',
  },
  {
    id: 'waiter',
    num: '03',
    label: 'Waiter Ops',
    title: 'Live Floor Orchestration',
    desc: 'Waitstaff receive instant READY-for-pickup alerts, manage assigned tables, and serve guests without walking back to check the kitchen.',
    metric: '1-tap dispatch',
  },
  {
    id: 'pay',
    num: '04',
    label: 'Settlement',
    title: 'Frozen Bills & 3-Phase Payments',
    desc: 'Authoritative tax/service-charge bills, partial cash/online payments, immutable PDF invoices, and maker-checker refunds with zero double charges.',
    metric: 'ACID + Idempotent',
  },
];

export const LandingPage: React.FC = () => {
  const [cartCount, setCartCount] = useState<number>(2);
  const [orderPlaced, setOrderPlaced] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<number>(0);

  const sampleItems = [
    { id: 1, name: 'Truffle Paneer Tikka', price: '₹360', tag: "Chef's Pick", veg: true },
    { id: 2, name: 'Awadhi Dum Biryani', price: '₹580', tag: 'Bestseller', veg: false },
    { id: 3, name: 'Alphonso Mango Cooler', price: '₹190', tag: 'Craft Drink', veg: true },
  ];

  const experiences = [
    {
      title: '1. Customer App',
      subtitle: 'Mobile-First QR Ordering',
      desc: 'Passwordless table entry, visual digital menu, custom variants & add-ons, authoritative cart, and live order/payment separation.',
      icon: <Smartphone className="w-5 h-5" />,
      to: '/customer/entry',
      cta: 'Launch Guest App',
      span: 'lg:col-span-2',
      accent: 'bg-[#FEF6D8] text-[#7A5600] border-[#F5DC82]',
    },
    {
      title: '2. Hotel Admin',
      subtitle: 'Menu, Promos & Analytics',
      desc: 'Branch-specific pricing overrides, category/dish studio, coupon engine, and real-time financial reports.',
      icon: <Building2 className="w-5 h-5" />,
      to: '/admin/login',
      cta: 'Open Admin Console',
      span: 'lg:col-span-1',
      accent: 'bg-[#141518] text-[#F5B800] border-[#2D3038]',
    },
    {
      title: '3. Kitchen Display',
      subtitle: 'High-Contrast KDS Queue',
      desc: 'Chronological prep tickets, live SLA timers, dietary notes, and 1-tap Start Preparation & Mark Ready controls.',
      icon: <ChefHat className="w-5 h-5" />,
      to: '/staff/login',
      cta: 'Open KDS Login',
      span: 'lg:col-span-1',
      accent: 'bg-[#FEF6D8] text-[#7A5600] border-[#F5DC82]',
    },
    {
      title: '4. Waiter App',
      subtitle: 'Live Floor & Table Dispatch',
      desc: 'Instant new-order & food-ready alerts, table grouping, accept/serve transitions, and cash collection handoff.',
      icon: <ConciergeBell className="w-5 h-5" />,
      to: '/staff/login',
      cta: 'Open Waiter Login',
      span: 'lg:col-span-1',
      accent: 'bg-[#F4F1EA] text-[#141518] border-[#EAE6DC]',
    },
    {
      title: '5. SaaS Super Admin',
      subtitle: 'Platform Control Center',
      desc: 'Multi-tenant runtime health, ShedLock distributed job telemetry, and cross-platform governance.',
      icon: <ShieldCheck className="w-5 h-5" />,
      to: '/super-admin/login',
      cta: 'Platform Login',
      span: 'lg:col-span-1',
      accent: 'bg-[#141518] text-[#F5B800] border-[#2D3038]',
    },
  ];

  return (
    <div className="bg-[#FAF8F3] text-[#141518] overflow-x-clip">
      {/* 1. STUDIO EDITORIAL SPLIT HERO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 space-y-7">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: STUDIO_EASE }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FEF6D8] border border-[#F5DC82] text-[#7A5600] text-xs font-bold tracking-wide"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D49B00]" />
              <span>Hospitality Operating System · Multi-Tenant SaaS</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: STUDIO_EASE }}
              className="text-5xl sm:text-6xl lg:text-[4.4rem] font-extrabold tracking-[-0.04em] text-[#141518] leading-[1.03]"
            >
              Scan. Order.{' '}
              <span
                className="italic font-semibold text-[#D49B00] relative inline-block"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Enjoy.
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.65, delay: 0.45, ease: STUDIO_EASE }}
                  className="absolute left-0 -bottom-1 w-full h-2 bg-[#F5B800]/35 rounded-full origin-left"
                />
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: STUDIO_EASE }}
              className="text-base sm:text-lg text-[#575B63] max-w-xl leading-relaxed"
            >
              Built for modern hotels and high-volume restaurants. Guests order from table QR codes with zero app downloads while Waiters, Kitchens, and Cashiers stay in lockstep over real-time WebSockets.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24, ease: STUDIO_EASE }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1"
            >
              <Link to="/customer/entry">
                <Button variant="gold" size="lg" pill className="w-full sm:w-auto px-7">
                  <QrCode className="w-5 h-5" />
                  Live Customer Demo
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/admin/login">
                <Button variant="primary" size="lg" pill className="w-full sm:w-auto px-7">
                  <Building2 className="w-5 h-5" />
                  Hotel Admin Console
                </Button>
              </Link>
            </motion.div>

            {/* Clean Key Stat Row */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.34, ease: STUDIO_EASE }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4"
            >
              {[
                { val: '0s', label: 'Account Friction' },
                { val: '5-in-1', label: 'Role Workspaces' },
                { val: '100%', label: 'Tenant Isolation', gold: true },
                { val: 'Live', label: 'STOMP WebSockets' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-2xl bg-white border border-[#EAE6DC] shadow-[0_1px_4px_rgba(20,21,24,0.03)]"
                >
                  <p
                    className={`text-xl font-extrabold tabular-nums ${
                      stat.gold ? 'text-[#D49B00]' : 'text-[#141518]'
                    }`}
                  >
                    {stat.val}
                  </p>
                  <p className="text-[11px] font-medium text-[#575B63] mt-0.5">{stat.label}</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Right Studio Interactive Device Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18, ease: STUDIO_EASE }}
            className="lg:col-span-5 relative flex justify-center"
          >
            {/* Subtle warm golden studio backdrop glow */}
            <div
              className="absolute -inset-4 rounded-[44px] bg-[#FEF6D8] border border-[#F5DC82]/70 -rotate-2 pointer-events-none"
              aria-hidden="true"
            />

            {/* Interactive Phone Frame */}
            <div className="relative w-full max-w-[340px] bg-[#111214] rounded-[40px] p-3 shadow-[0_24px_60px_rgba(20,21,24,0.22)] border border-[#2D3038]">
              {/* Dynamic Island Notch */}
              <div className="w-24 h-5 bg-[#111214] rounded-full mx-auto mb-2 flex items-center justify-center">
                <span className="w-10 h-1.5 rounded-full bg-[#2A2D34]" />
              </div>

              {/* Phone Screen Surface */}
              <div className="bg-[#FAF8F3] rounded-[30px] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#7A5600] bg-[#FEF6D8] px-2.5 py-0.5 rounded-full">
                      Table #T-12
                    </span>
                    <p className="text-sm font-extrabold text-[#141518] mt-1">The Grand Saffron</p>
                  </div>
                  <motion.div
                    key={cartCount}
                    initial={{ scale: 1.25 }}
                    animate={{ scale: 1 }}
                    className="flex items-center gap-1.5 bg-[#141518] text-white px-3 py-1.5 rounded-full text-xs font-bold tabular-nums"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#F5B800]" />
                    <span>{cartCount}</span>
                  </motion.div>
                </div>

                {/* Interactive Menu Cards inside Phone */}
                <div className="space-y-2.5">
                  {sampleItems.map((item) => (
                    <motion.div
                      key={item.id}
                      whileHover={{ x: 2 }}
                      className="flex items-center justify-between p-3 rounded-2xl bg-white border border-[#EAE6DC]"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              item.veg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                          <span className="text-[10px] font-semibold text-[#848890]">{item.tag}</span>
                        </div>
                        <p className="text-xs font-bold text-[#141518] truncate mt-0.5">{item.name}</p>
                        <p className="text-xs font-extrabold text-[#141518] tabular-nums mt-0.5">{item.price}</p>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => {
                          setCartCount((c) => c + 1);
                          setOrderPlaced(false);
                        }}
                        aria-label={`Add ${item.name} to preview cart`}
                        className="w-8 h-8 rounded-full bg-[#F5B800] text-[#141518] flex items-center justify-center hover:bg-[#E0A600] shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </motion.button>
                    </motion.div>
                  ))}
                </div>

                {/* Place Order Micro-Interaction */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setOrderPlaced(true)}
                  className="w-full py-2.5 rounded-full bg-[#F5B800] hover:bg-[#E0A600] text-[#141518] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {orderPlaced ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Sent to Kitchen KDS!
                    </>
                  ) : (
                    <>
                      Place Table Order ({cartCount} items)
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </motion.button>
              </div>
            </div>

            {/* Floating Kinetic Telemetry Badges */}
            <FloatingBadge
              duration={4.5}
              offset={7}
              className="hidden sm:flex items-center gap-2.5 absolute -left-6 top-14 bg-white border border-[#EAE6DC] shadow-xl rounded-2xl px-3.5 py-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-[#141518] text-[#F5B800] flex items-center justify-center">
                <ChefHat className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#848890]">KDS Live</p>
                <p className="text-xs font-bold text-[#141518]">Ticket #8B4B Ready</p>
              </div>
            </FloatingBadge>

            <FloatingBadge
              duration={5.2}
              offset={8}
              className="hidden sm:flex items-center gap-2.5 absolute -right-4 bottom-12 bg-[#141518] text-white border border-[#2D3038] shadow-xl rounded-2xl px-3.5 py-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F5B800] text-[#141518] flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A9890]">3-Phase Pay</p>
                <p className="text-xs font-bold text-white tabular-nums">₹792.00 Settled</p>
              </div>
            </FloatingBadge>
          </motion.div>
        </div>
      </section>

      {/* 2. KINETIC STUDIO MARQUEE */}
      <KineticMarquee items={MARQUEE_ITEMS} />

      {/* 3. FIVE TAILORED SAAS EXPERIENCES (BENTO GRID) */}
      <section id="experiences" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <Badge variant="gold" className="mb-3">
              Unified Platform Architecture
            </Badge>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#141518] leading-tight">
              Five Tailored SaaS Experiences
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[#575B63] max-w-md">
            Every role works in a dedicated, permission-enforced interface designed for speed during peak dinner service.
          </p>
        </Reveal>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {experiences.map((exp) => (
            <StaggerItem key={exp.title} className={exp.span}>
              <TactileCard className="h-full p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${exp.accent}`}>
                      {exp.icon}
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#848890]">
                      {exp.subtitle}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#141518] tracking-tight">{exp.title}</h3>
                  <p className="text-sm text-[#575B63] mt-2.5 leading-relaxed">{exp.desc}</p>
                </div>

                <div className="mt-7 pt-5 border-t border-[#EAE6DC]">
                  <Link
                    to={exp.to}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#141518] hover:text-[#D49B00] transition-colors group"
                  >
                    <span>{exp.cta}</span>
                    <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </Link>
                </div>
              </TactileCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* 4. OBSIDIAN CHARCOAL INTERACTIVE WORKFLOW & OPERATIONS SHOWCASE */}
      <section id="workflow" className="bg-[#111214] text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <Reveal className="lg:col-span-5 space-y-5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#202228] border border-[#30333B] text-[#F5B800] text-xs font-bold uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5" />
                Live Operational Flow
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight">
                Zero Friction Table Ordering
              </h2>
              <p className="text-sm sm:text-base text-[#9A9890] leading-relaxed">
                Click any stage to see how DineFlow coordinates guests, waiters, kitchens, and financial ledgers in real time.
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {WORKFLOW_STEPS.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      activeStep === idx
                        ? 'bg-[#F5B800] text-[#141518]'
                        : 'bg-[#1C1E23] text-[#C8C6BE] border border-[#2D3038] hover:border-[#4A4E59]'
                    }`}
                  >
                    {step.num} · {step.label}
                  </button>
                ))}
              </div>
            </Reveal>

            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={WORKFLOW_STEPS[activeStep].id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.3, ease: STUDIO_EASE }}
                  className="rounded-[28px] bg-[#1C1E23] border border-[#2D3038] p-7 sm:p-9 space-y-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-4xl font-extrabold text-[#F5B800]/30 tabular-nums">
                      {WORKFLOW_STEPS[activeStep].num}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-[#F5B800]/15 text-[#F5B800] border border-[#F5B800]/30 text-xs font-bold">
                      {WORKFLOW_STEPS[activeStep].metric}
                    </span>
                  </div>
                  <h3 className="text-2xl font-extrabold text-white tracking-tight">
                    {WORKFLOW_STEPS[activeStep].title}
                  </h3>
                  <p className="text-sm sm:text-base text-[#C8C6BE] leading-relaxed">
                    {WORKFLOW_STEPS[activeStep].desc}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Hotel Administration Operations Preview */}
          <div id="dashboard-preview" className="pt-10 border-t border-[#23252B]">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#F5B800]">
                  Command & Financial Clarity
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                  Hotel Administration Operations
                </h2>
              </div>
              <Link to="/admin/login">
                <Button variant="gold" size="sm" pill>
                  Sign In to Admin Console
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  icon: <Layers className="w-5 h-5 text-[#F5B800]" />,
                  title: 'Branch-Aware Catalog',
                  desc: 'Manage categories, variants, add-ons, dietary tags, and per-branch price overrides with O(1) Redis cache invalidation.',
                },
                {
                  icon: <CreditCard className="w-5 h-5 text-[#F5B800]" />,
                  title: '3-Phase Payment & Refund Ledger',
                  desc: 'External Razorpay calls execute outside DB transactions with idempotency keys, webhook verification, and ShedLock reconciliation.',
                },
                {
                  icon: <Activity className="w-5 h-5 text-[#F5B800]" />,
                  title: 'Multi-Tenant Observability',
                  desc: 'Strict tenant isolation, Prometheus/Grafana metrics, sanitized correlation IDs, and private S3/GCS invoice storage.',
                },
              ].map((card) => (
                <motion.div
                  key={card.title}
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                  className="rounded-3xl bg-[#1C1E23] border border-[#2D3038] p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#26282E] flex items-center justify-center">
                    {card.icon}
                  </div>
                  <h3 className="text-base font-bold text-white">{card.title}</h3>
                  <p className="text-sm text-[#9A9890] leading-relaxed">{card.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. FINAL STUDIO CTA BAND */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <Reveal>
          <div className="rounded-[32px] bg-[#FEF6D8] border border-[#F5DC82] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-xl space-y-2.5">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#141518]">
                Ready to experience live table ordering?
              </h2>
              <p className="text-sm sm:text-base text-[#575B63]">
                Open the Customer QR App and Waiter/Kitchen dashboards side-by-side to watch real-time STOMP updates fire across screens.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/customer/entry">
                <Button variant="primary" size="lg" pill>
                  <QrCode className="w-4 h-4" />
                  Try Guest Ordering
                </Button>
              </Link>
              <Link to="/staff/login">
                <Button variant="outline" size="lg" pill>
                  Staff Portal
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};
