import { prisma } from './db';

export interface JobPosting {
  title: string;
  location: string;
  department?: string;
  description?: string;
  applyUrl: string;
  postedDate?: Date;
}

// Simple mock scraper for demonstration
export async function scrapeCompanyJobs(companyId: string): Promise<JobPosting[]> {
  const company = await prisma.company.findUnique({
    where: { id: companyId }
  });

  if (!company) {
    throw new Error(`Company with id ${companyId} not found`);
  }

  // Mock job data for demonstration
  const mockJobs: JobPosting[] = [
    {
      title: `Software Engineer - ${company.name}`,
      location: company.location,
      department: 'Engineering',
      description: `Join ${company.name} as a Software Engineer and work on cutting-edge technology.`,
      applyUrl: `${company.careersUrl}?job=software-engineer`,
      postedDate: new Date()
    },
    {
      title: `Product Manager - ${company.name}`,
      location: company.location,
      department: 'Product',
      description: `Lead product development at ${company.name}.`,
      applyUrl: `${company.careersUrl}?job=product-manager`,
      postedDate: new Date()
    },
    {
      title: `Data Scientist - ${company.name}`,
      location: company.location,
      department: 'Data Science',
      description: `Analyze data and build ML models at ${company.name}.`,
      applyUrl: `${company.careersUrl}?job=data-scientist`,
      postedDate: new Date()
    }
  ];

  // Update last scraped timestamp
  await prisma.company.update({
    where: { id: companyId },
    data: { lastScraped: new Date() }
  });

  return mockJobs;
}

export async function saveJobsToDatabase(companyId: string, jobs: JobPosting[]): Promise<number> {
  let savedCount = 0;

  for (const job of jobs) {
    try {
      await prisma.job.upsert({
        where: {
          companyId_title_location: {
            companyId,
            title: job.title,
            location: job.location
          }
        },
        update: {
          isActive: true,
          scrapedAt: new Date()
        },
        create: {
          companyId,
          title: job.title,
          location: job.location,
          department: job.department,
          description: job.description,
          applyUrl: job.applyUrl,
          postedDate: job.postedDate,
          scrapedAt: new Date()
        }
      });
      savedCount++;
    } catch (error) {
      console.error(`Error saving job "${job.title}":`, error);
    }
  }

  return savedCount;
}

export async function scrapeAllCompanies(): Promise<void> {
  const companies = await prisma.company.findMany({
    where: { isActive: true }
  });

  console.log(`Starting to scrape ${companies.length} companies...`);

  for (const company of companies) {
    try {
      console.log(`Scraping jobs for ${company.name}...`);
      const jobs = await scrapeCompanyJobs(company.id);
      const savedCount = await saveJobsToDatabase(company.id, jobs);
      console.log(`Saved ${savedCount} jobs for ${company.name}`);
    } catch (error) {
      console.error(`Failed to scrape ${company.name}:`, error);
    }
  }
}
