import React from 'react';
import { UtensilsCrossed, Shield, Layers, Terminal } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#141518] text-[#C8C6BE] pt-14 pb-10 border-t border-[#26282E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-[#26282E]">
          <div className="space-y-4 md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#26282E] flex items-center justify-center text-[#F5B800]">
                <UtensilsCrossed className="w-5 h-5 stroke-[2.2]" />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-white">
                Dine<span className="text-[#F5B800]">Flow</span>
              </span>
            </div>
            <p className="text-sm text-[#9A9890] max-w-md leading-relaxed">
              Commercial multi-tenant hospitality SaaS platform unifying contact-free table QR ordering, real-time kitchen orchestration, waiter dispatch, billing, and cloud payment reconciliation.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#9A9890]">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#F5B800]" /> Multi-Tenant Isolation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#F5B800]" /> Cloud-Ready Architecture
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[#F5B800]" /> Java 25 / Spring Boot 4 / React 19
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">5 Experiences</h4>
            <ul className="space-y-2.5 text-sm text-[#9A9890]">
              <li>Customer Web App (Table QR)</li>
              <li>Hotel Admin Dashboard</li>
              <li>Kitchen Display System (KDS)</li>
              <li>Waiter Dispatch App</li>
              <li>SaaS Super Admin</li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Engineering Standards</h4>
            <ul className="space-y-2.5 text-sm text-[#9A9890]">
              <li>PostgreSQL 16 & Flyway Migrations</li>
              <li>Redis Rate Limiting & Caching</li>
              <li>Transactional Outbox & STOMP WS</li>
              <li>3-Phase Payment & Refund Ledger</li>
              <li>WCAG 2.2 AA Accessible UI</li>
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between text-xs text-[#848890] gap-4">
          <p>© {new Date().getFullYear()} DineFlow Hospitality SaaS. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="text-[#C8C6BE] font-medium">DineFlow Platform</span>
            <span>Scan. Order. Enjoy.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
