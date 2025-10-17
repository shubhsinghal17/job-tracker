'use client';

import { formatDistanceToNow } from 'date-fns';
import { ExternalLink, MapPin, Briefcase, Calendar, Play, Trash2 } from 'lucide-react';

interface Company {
  id: string;
  name: string;
  careersUrl: string;
  location: string;
  logoUrl?: string;
  isActive: boolean;
  lastScraped?: string;
  _count: {
    jobs: number;
  };
}

interface CompanyCardProps {
  company: Company;
  onScrape: (companyId: string) => void;
  onDelete: (companyId: string) => void;
  isLoading?: boolean;
}

export default function CompanyCard({ company, onScrape, onDelete, isLoading }: CompanyCardProps) {
  const lastScrapedText = company.lastScraped 
    ? formatDistanceToNow(new Date(company.lastScraped), { addSuffix: true })
    : 'Never';

  return (
    <div className="card">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start space-x-4">
          {company.logoUrl && (
            <img
              src={company.logoUrl}
              alt={`${company.name} logo`}
              className="w-12 h-12 rounded-lg object-cover bg-gray-100"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
              }}
            />
          )}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {company.name}
            </h3>
            <div className="flex items-center text-sm text-gray-600 mb-2">
              <MapPin className="w-4 h-4 mr-1" />
              <span>{company.location}</span>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <Briefcase className="w-4 h-4 mr-1" />
              <span>{company._count.jobs} jobs found</span>
            </div>
          </div>
        </div>
        <div className={`px-2 py-1 rounded-full text-xs font-medium ${
          company.isActive 
            ? 'bg-green-100 text-green-800' 
            : 'bg-red-100 text-red-800'
        }`}>
          {company.isActive ? 'Active' : 'Inactive'}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
        <div className="flex items-center">
          <Calendar className="w-3 h-3 mr-1" />
          <span>Last scraped: {lastScrapedText}</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <a
          href={company.careersUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-600 hover:text-primary-700 text-sm flex items-center space-x-1"
        >
          <span>View careers page</span>
          <ExternalLink className="w-3 h-3" />
        </a>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={() => onScrape(company.id)}
            disabled={isLoading}
            className="btn-primary text-sm flex items-center space-x-1 disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            <span>{isLoading ? 'Scraping...' : 'Scrape Now'}</span>
          </button>
          <button
            onClick={() => onDelete(company.id)}
            className="text-red-600 hover:text-red-700 p-1"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
