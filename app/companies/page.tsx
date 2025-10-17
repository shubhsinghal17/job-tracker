'use client';

import { useState, useEffect } from 'react';
import CompanyCard from '@/components/CompanyCard';
import AddCompanyModal from '@/components/AddCompanyModal';
import { Plus, RefreshCw, AlertCircle } from 'lucide-react';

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

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [scrapingId, setScrapingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/companies');
      const data = await response.json();
      setCompanies(data);
    } catch (error) {
      console.error('Error fetching companies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCompany = async (companyData: {
    name: string;
    careersUrl: string;
    location: string;
    logoUrl?: string;
  }) => {
    try {
      const response = await fetch('/api/companies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(companyData),
      });

      if (response.ok) {
        await fetchCompanies();
      }
    } catch (error) {
      console.error('Error adding company:', error);
    }
  };

  const handleScrapeCompany = async (companyId: string) => {
    setScrapingId(companyId);
    try {
      const response = await fetch(`/api/companies/${companyId}/scrape`, {
        method: 'POST',
      });

      if (response.ok) {
        await fetchCompanies();
      }
    } catch (error) {
      console.error('Error scraping company:', error);
    } finally {
      setScrapingId(null);
    }
  };

  const handleDeleteCompany = async (companyId: string) => {
    if (!confirm('Are you sure you want to delete this company? This will also delete all associated jobs.')) {
      return;
    }

    try {
      const response = await fetch(`/api/companies/${companyId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchCompanies();
      }
    } catch (error) {
      console.error('Error deleting company:', error);
    }
  };

  const handleScrapeAll = async () => {
    setScrapingId('all');
    try {
      const response = await fetch('/api/scrape-all', { method: 'POST' });
      if (response.ok) {
        await fetchCompanies();
      }
    } catch (error) {
      console.error('Error scraping all companies:', error);
    } finally {
      setScrapingId(null);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
          <p className="text-gray-600 mt-1">
            Manage your tracked companies and scrape for new jobs
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={handleScrapeAll}
            disabled={scrapingId === 'all' || companies.length === 0}
            className="btn-secondary flex items-center space-x-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${scrapingId === 'all' ? 'animate-spin' : ''}`} />
            <span>{scrapingId === 'all' ? 'Scraping All...' : 'Scrape All'}</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Company</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin text-primary-600" />
          <span className="ml-2 text-gray-600">Loading companies...</span>
        </div>
      ) : companies.length === 0 ? (
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No companies added yet</h3>
          <p className="text-gray-600 mb-4">
            Add your first company to start tracking job postings.
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center space-x-2 mx-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Your First Company</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {companies.map((company) => (
            <CompanyCard
              key={company.id}
              company={company}
              onScrape={handleScrapeCompany}
              onDelete={handleDeleteCompany}
              isLoading={scrapingId === company.id}
            />
          ))}
        </div>
      )}

      <AddCompanyModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={handleAddCompany}
      />
    </div>
  );
}
