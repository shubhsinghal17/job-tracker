'use client';

import { formatDistanceToNow } from 'date-fns';
import { ExternalLink, MapPin, Building2, Calendar } from 'lucide-react';

interface Job {
  id: string;
  title: string;
  location: string;
  department?: string;
  experience?: string;
  applyUrl: string;
  postedDate?: string;
  scrapedAt: string;
  company: {
    id: string;
    name: string;
    logoUrl?: string;
  };
}

interface JobCardProps {
  job: Job;
}

export default function JobCard({ job }: JobCardProps) {
  const timeAgo = formatDistanceToNow(new Date(job.scrapedAt), { addSuffix: true });

  return (
    <div className="card hover:shadow-lg transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-4 flex-1">
          {job.company.logoUrl && (
            <img
              src={job.company.logoUrl}
              alt={`${job.company.name} logo`}
              className="w-12 h-12 rounded-lg object-cover bg-gray-100"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
              }}
            />
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {job.title}
            </h3>
            <div className="flex items-center text-sm text-gray-600 mb-2">
              <Building2 className="w-4 h-4 mr-1" />
              <span className="mr-4">{job.company.name}</span>
              <MapPin className="w-4 h-4 mr-1" />
              <span>{job.location}</span>
            </div>
            <div className="flex gap-2 mb-2">
              {job.department && (
                <div className="inline-block bg-primary-100 text-primary-800 text-xs px-2 py-1 rounded-full">
                  {job.department}
                </div>
              )}
              {job.experience && (
                <div className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                  {job.experience}
                </div>
              )}
            </div>
            <div className="flex items-center text-xs text-gray-500">
              <Calendar className="w-3 h-3 mr-1" />
              <span>Found {timeAgo}</span>
            </div>
          </div>
        </div>
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary flex items-center space-x-2 ml-4"
        >
          <span>Apply</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
