'use client';

import { useState } from 'react';
import { Search, Filter, X } from 'lucide-react';

interface SearchFiltersProps {
  onSearch: (filters: {
    search: string;
    company: string;
    location: string;
    experience: string;
    department: string;
  }) => void;
  companies: Array<{ id: string; name: string }>;
}

export default function SearchFilters({ onSearch, companies }: SearchFiltersProps) {
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [experience, setExperience] = useState('');
  const [department, setDepartment] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const handleSearch = () => {
    onSearch({ search, company, location, experience, department });
  };

  const clearFilters = () => {
    setSearch('');
    setCompany('');
    setLocation('');
    setExperience('');
    setDepartment('');
    onSearch({ search: '', company: '', location: '', experience: '', department: '' });
  };

  const hasActiveFilters = search || company || location || experience || department;

  return (
    <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search jobs by title, description, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            className="input-field pl-10"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="btn-secondary flex items-center space-x-2"
          >
            <Filter className="w-4 h-4" />
            <span>Filters</span>
          </button>
          <button onClick={handleSearch} className="btn-primary">
            Search
          </button>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn-secondary">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="mt-4 pt-4 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Company
            </label>
            <select
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="input-field"
            >
              <option value="">All companies</option>
              {companies.map((comp) => (
                <option key={comp.id} value={comp.name}>
                  {comp.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Location
            </label>
            <input
              type="text"
              placeholder="e.g. San Francisco, Remote"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Experience Level
            </label>
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              className="input-field"
            >
              <option value="">All levels</option>
              <option value="Intern">Intern</option>
              <option value="Entry">Entry Level</option>
              <option value="Junior">Junior</option>
              <option value="Mid">Mid Level</option>
              <option value="Senior">Senior</option>
              <option value="Lead">Lead</option>
              <option value="Principal">Principal</option>
              <option value="Staff">Staff</option>
              <option value="Manager">Manager</option>
              <option value="Director">Director</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Department
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="input-field"
            >
              <option value="">All departments</option>
              <option value="Engineering">Engineering</option>
              <option value="Product">Product</option>
              <option value="Design">Design</option>
              <option value="Data Science">Data Science</option>
              <option value="Marketing">Marketing</option>
              <option value="Sales">Sales</option>
              <option value="Finance">Finance</option>
              <option value="HR">Human Resources</option>
              <option value="Operations">Operations</option>
              <option value="Security">Security</option>
              <option value="DevOps">DevOps</option>
              <option value="QA">Quality Assurance</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
