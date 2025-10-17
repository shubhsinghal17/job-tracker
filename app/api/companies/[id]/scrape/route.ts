import { NextRequest, NextResponse } from 'next/server';
import { RealJobScraper } from '@/lib/real-job-scraper';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const scraper = new RealJobScraper();
    const jobs = await scraper.scrapeCompanyJobs(params.id);
    const savedCount = await scraper.saveJobsToDatabase(params.id, jobs);

    return NextResponse.json({
      message: `🎯 Found ${savedCount} real jobs!`,
      jobsFound: jobs.length,
      jobsSaved: savedCount
    });
  } catch (error) {
    console.error('Error scraping real jobs:', error);
    return NextResponse.json(
      { error: 'Real job scraping failed' },
      { status: 500 }
    );
  }
}
