import puppeteer from 'puppeteer';
import * as cheerio from 'cheerio';
import { prisma } from './db';

export interface JobPosting {
  title: string;
  location: string;
  department?: string;
  description?: string;
  applyUrl: string;
  postedDate?: Date;
}

export class JobScraper {
  browser: any = null;

  async init() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async scrapeCompanyJobs(companyId: string): Promise<JobPosting[]> {
    const company = await prisma.company.findUnique({
      where: { id: companyId }
    });

    if (!company) {
      throw new Error(`Company with id ${companyId} not found`);
    }

    await this.init();
    const page = await this.browser.newPage();
    
    try {
      // Set user agent to avoid detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      await page.goto(company.careersUrl, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Wait for content to load
      await page.waitForTimeout(3000);

      const content = await page.content();
      const jobs = await this.parseJobsFromHTML(content, company.careersUrl);

      // Update last scraped timestamp
      await prisma.company.update({
        where: { id: companyId },
        data: { lastScraped: new Date() }
      });

      return jobs;
    } catch (error) {
      console.error(`Error scraping jobs for ${company.name}:`, error);
      return [];
    } finally {
      await page.close();
    }
  }

  async parseJobsFromHTML(html: string, baseUrl: string): Promise<JobPosting[]> {
    const $ = cheerio.load(html);
    const jobs: JobPosting[] = [];

    // Common job posting selectors - we'll try multiple patterns
    const jobSelectors = [
      '.job-listing',
      '.job-item',
      '.position',
      '.career-item',
      '[data-job]',
      '.job',
      '.opening',
      '.vacancy'
    ];

    let jobElements: cheerio.Cheerio<cheerio.Element> | null = null;

    // Try to find job elements using different selectors
    for (const selector of jobSelectors) {
      const elements = $(selector);
      if (elements.length > 0) {
        jobElements = elements;
        break;
      }
    }

    // If no specific job elements found, look for links that might be jobs
    if (!jobElements || jobElements.length === 0) {
      jobElements = $('a').filter((_, el) => {
        const text = $(el).text().toLowerCase();
        const href = $(el).attr('href') || '';
        return (
          (text.includes('engineer') || text.includes('developer') || 
           text.includes('manager') || text.includes('analyst') ||
           text.includes('designer') || text.includes('specialist')) &&
          (href.includes('job') || href.includes('career') || href.includes('position'))
        );
      });
    }

    jobElements?.each((_, element) => {
      try {
        const $el = $(element);
        
        // Extract job title
        let title = '';
        const titleSelectors = ['.title', '.job-title', 'h1', 'h2', 'h3', '.position-title'];
        for (const selector of titleSelectors) {
          const titleEl = $el.find(selector).first();
          if (titleEl.length > 0) {
            title = titleEl.text().trim();
            break;
          }
        }
        
        // If no title found in child elements, use the element's text
        if (!title) {
          title = $el.text().trim().split('\n')[0];
        }

        // Extract location
        let location = '';
        const locationSelectors = ['.location', '.job-location', '.city', '.office'];
        for (const selector of locationSelectors) {
          const locationEl = $el.find(selector).first();
          if (locationEl.length > 0) {
            location = locationEl.text().trim();
            break;
          }
        }

        // Extract apply URL
        let applyUrl = '';
        const linkEl = $el.is('a') ? $el : $el.find('a').first();
        if (linkEl.length > 0) {
          const href = linkEl.attr('href') || '';
          applyUrl = href.startsWith('http') ? href : new URL(href, baseUrl).toString();
        }

        // Extract department
        let department = '';
        const deptSelectors = ['.department', '.team', '.category'];
        for (const selector of deptSelectors) {
          const deptEl = $el.find(selector).first();
          if (deptEl.length > 0) {
            department = deptEl.text().trim();
            break;
          }
        }

        // Only add if we have minimum required fields
        if (title && applyUrl) {
          jobs.push({
            title: title.substring(0, 200), // Limit title length
            location: location || 'Not specified',
            department: department || undefined,
            applyUrl,
            postedDate: new Date() // We'll use current date as fallback
          });
        }
      } catch (error) {
        console.error('Error parsing job element:', error);
      }
    });

    return jobs;
  }

  async saveJobsToDatabase(companyId: string, jobs: JobPosting[]): Promise<number> {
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

  async scrapeAllCompanies(): Promise<void> {
    const companies = await prisma.company.findMany({
      where: { isActive: true }
    });

    console.log(`Starting to scrape ${companies.length} companies...`);

    for (const company of companies) {
      try {
        console.log(`Scraping jobs for ${company.name}...`);
        const jobs = await this.scrapeCompanyJobs(company.id);
        const savedCount = await this.saveJobsToDatabase(company.id, jobs);
        console.log(`Saved ${savedCount} jobs for ${company.name}`);
      } catch (error) {
        console.error(`Failed to scrape ${company.name}:`, error);
      }
    }

    await this.close();
  }
}
