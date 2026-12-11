import React from 'react';
import { Link } from 'react-router-dom';
import { UtensilsCrossed, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 bg-[#FAF8F3]">
      <div className="w-14 h-14 rounded-2xl bg-[#141518] flex items-center justify-center text-[#F5B800] mb-5 shadow-md">
        <UtensilsCrossed className="w-7 h-7" />
      </div>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-[#141518]">404 - Page Not Found</h1>
      <p className="text-[#575B63] text-sm max-w-md mt-2 mb-7">
        The dining route or workspace view you are looking for does not exist or has been moved.
      </p>
      <Link to="/">
        <Button variant="gold" pill>
          <ArrowLeft className="w-4 h-4" />
          Back to DineFlow Home
        </Button>
      </Link>
    </div>
  );
};
