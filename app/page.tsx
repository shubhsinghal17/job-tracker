'use client';

import { useState, useEffect } from 'react';
import JobCard from '@/components/JobCard';
import SearchFilters from '@/components/SearchFilters';
import { RefreshCw, AlertCircle } from 'lucide-react';

interface Job {
  id: string;
  title: string;
  location: string;
  department?: string;
  applyUrl: string;
  postedDate?: string;
  scrapedAt: string;
  company: {
    id: string;
    name: string;
    logoUrl?: string;
  };
}

interface Company {
  id: string;
  name: string;
}

export default function HomePage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    company: '',
    location: '',
    experience: '',
    department: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });

  const fetchJobs = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        ...(filters.search && { search: filters.search }),
        ...(filters.company && { company: filters.company }),
        ...(filters.location && { location: filters.location }),
        ...(filters.experience && { experience: filters.experience }),
        ...(filters.department && { department: filters.department })
      });

      const response = await fetch(`/api/jobs?${params}`);
      const data = await response.json();
      
      setJobs(data.jobs);
      setPagination(data.pagination);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await fetch('/api/companies');
      const data = await response.json();
      setCompanies(data.map((c: any) => ({ id: c.id, name: c.name })));
    } catch (error) {
      console.error('Error fetching companies:', error);
    }
  };

  const handleScrapeAll = async () => {
    setScraping(true);
    try {
      const response = await fetch('/api/scrape-all', { method: 'POST' });
      if (response.ok) {
        // Refresh jobs after scraping
        await fetchJobs();
      }
    } catch (error) {
      console.error('Error scraping jobs:', error);
    } finally {
      setScraping(false);
    }
  };

  const handleSearch = (newFilters: typeof filters) => {
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  useEffect(() => {
    fetchJobs(pagination.page);
  }, [filters, pagination.page]);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Job Listings</h1>
          <p className="text-gray-600 mt-1">
            {pagination.total} jobs from {companies.length} companies
          </p>
        </div>
        <button
          onClick={handleScrapeAll}
          disabled={scraping || companies.length === 0}
          className="btn-primary flex items-center space-x-2 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${scraping ? 'animate-spin' : ''}`} />
          <span>{scraping ? 'Scraping...' : 'Refresh All Jobs'}</span>
        </button>
      </div>

      <SearchFilters onSearch={handleSearch} companies={companies} />

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin text-primary-600" />
          <span className="ml-2 text-gray-600">Loading jobs...</span>
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No jobs found</h3>
          <p className="text-gray-600 mb-4">
            {companies.length === 0 
              ? "Add some companies to start tracking jobs."
              : "Try adjusting your search filters or scrape for new jobs."
            }
          </p>
          {companies.length === 0 && (
            <a href="/companies" className="btn-primary">
              Add Companies
            </a>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="flex justify-center items-center space-x-2 mt-8">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page === 1}
                className="btn-secondary disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-gray-600">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page === pagination.pages}
                className="btn-secondary disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
