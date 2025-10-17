import { NextResponse } from 'next/server';
import { RealJobScraper } from '@/lib/real-job-scraper';

export async function POST() {
  try {
    const scraper = new RealJobScraper();
    await scraper.scrapeAllCompanies();

    return NextResponse.json({
      message: '🎯 Real job scraping completed!'
    });
  } catch (error) {
    console.error('Error scraping real jobs:', error);
    return NextResponse.json(
      { error: 'Real job scraping failed' },
      { status: 500 }
    );
  }
}
