import puppeteer from 'puppeteer';
import { prisma } from './db';

export interface JobPosting {
  title: string;
  location: string;
  department?: string;
  description?: string;
  applyUrl: string;
  postedDate?: Date;
}

export class RealJobScraper {
  private browser: any = null;

  async init() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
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

    console.log(`Starting to scrape ${company.name} at ${company.careersUrl}`);

    await this.init();
    const page = await this.browser.newPage();
    
    try {
      // Set realistic user agent and viewport
      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      await page.setViewport({ width: 1920, height: 1080 });

      // Navigate to careers page
      console.log(`Navigating to ${company.careersUrl}`);
      await page.goto(company.careersUrl, { 
        waitUntil: 'networkidle2',
        timeout: 60000 
      });

      // Wait for content to load
      await page.waitForTimeout(5000);

      // Try to handle cookie banners or popups
      try {
        const acceptButton = await page.$('button[id*="accept"], button[class*="accept"], button:contains("Accept"), button:contains("OK")');
        if (acceptButton) {
          await acceptButton.click();
          await page.waitForTimeout(2000);
        }
      } catch (e) {
        // Ignore cookie banner errors
      }

      const jobs = await this.extractJobsFromPage(page, company.careersUrl, company.name);

      // Update last scraped timestamp
      await prisma.company.update({
        where: { id: companyId },
        data: { lastScraped: new Date() }
      });

      console.log(`Found ${jobs.length} jobs for ${company.name}`);
      return jobs;

    } catch (error) {
      console.error(`Error scraping jobs for ${company.name}:`, error);
      return [];
    } finally {
      await page.close();
    }
  }

  private async extractJobsFromPage(page: any, baseUrl: string, companyName: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];

    try {
      // Get page content
      const content = await page.content();
      
      // Try different scraping strategies based on the URL
      if (baseUrl.includes('greenhouse.io')) {
        return await this.scrapeGreenhouse(page, baseUrl);
      } else if (baseUrl.includes('lever.co')) {
        return await this.scrapeLever(page, baseUrl);
      } else if (baseUrl.includes('workday.com')) {
        return await this.scrapeWorkday(page, baseUrl);
      } else if (baseUrl.includes('careers.google.com')) {
        return await this.scrapeGoogle(page, baseUrl);
      } else if (baseUrl.includes('careers.microsoft.com')) {
        return await this.scrapeMicrosoft(page, baseUrl);
      } else if (baseUrl.includes('jobs.apple.com')) {
        return await this.scrapeApple(page, baseUrl);
      } else if (baseUrl.includes('amazon.jobs')) {
        return await this.scrapeAmazon(page, baseUrl);
      } else {
        return await this.scrapeGeneric(page, baseUrl, companyName);
      }
    } catch (error) {
      console.error('Error extracting jobs:', error);
      return [];
    }
  }

  private async scrapeGoogle(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      // Wait for job listings to load
      await page.waitForSelector('[data-job-id], .gc-job-tile, .VfPpkd-dgl2Hf-ppHlrf-sM5MNb', { timeout: 10000 });
      
      const jobElements = await page.$$('[data-job-id], .gc-job-tile, .VfPpkd-dgl2Hf-ppHlrf-sM5MNb');
      
      for (const element of jobElements.slice(0, 20)) { // Limit to first 20 jobs
        try {
          const title = await element.$eval('h3, .gc-job-tile__title, [data-automation-id="jobTitle"]', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('[data-automation-id="jobLocation"], .gc-job-tile__location', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Remote',
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Google-specific scraping failed, trying generic approach');
      return await this.scrapeGeneric(page, baseUrl, 'Google');
    }
    
    return jobs;
  }

  private async scrapeMicrosoft(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      // Wait for Microsoft job listings
      await page.waitForSelector('[data-ph-at-id="job-item"], .ms-List-cell, .job-item', { timeout: 10000 });
      
      const jobElements = await page.$$('[data-ph-at-id="job-item"], .ms-List-cell, .job-item');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.$eval('h2, h3, .job-title, [data-automation-id="jobTitle"]', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('.job-location, [data-automation-id="jobLocation"]', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Remote',
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Microsoft-specific scraping failed, trying generic approach');
      return await this.scrapeGeneric(page, baseUrl, 'Microsoft');
    }
    
    return jobs;
  }

  private async scrapeApple(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      // Wait for Apple job listings
      await page.waitForSelector('.table--advanced-search tr, .job-tile, [data-automation-id="searchResultsTable"]', { timeout: 10000 });
      
      const jobElements = await page.$$('.table--advanced-search tr, .job-tile');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.$eval('a, .job-title', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('.table-col-2, .job-location', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link && !title.includes('Team') && !title.includes('Location')) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Cupertino, CA',
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Apple-specific scraping failed, trying generic approach');
      return await this.scrapeGeneric(page, baseUrl, 'Apple');
    }
    
    return jobs;
  }

  private async scrapeAmazon(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      // Wait for Amazon job listings
      await page.waitForSelector('.job-tile, [data-automation-id="job-item"], .job', { timeout: 10000 });
      
      const jobElements = await page.$$('.job-tile, [data-automation-id="job-item"], .job');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.$eval('h3, .job-title, a', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('.location-and-id, .job-location', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Seattle, WA',
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Amazon-specific scraping failed, trying generic approach');
      return await this.scrapeGeneric(page, baseUrl, 'Amazon');
    }
    
    return jobs;
  }

  private async scrapeGreenhouse(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      await page.waitForSelector('.opening', { timeout: 10000 });
      const jobElements = await page.$$('.opening');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.$eval('a', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('.location', (el: any) => el.textContent?.trim()) || '';
          const department = await element.$eval('.department', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Remote',
              department: department || undefined,
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Greenhouse scraping failed');
    }
    
    return jobs;
  }

  private async scrapeLever(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      await page.waitForSelector('.posting', { timeout: 10000 });
      const jobElements = await page.$$('.posting');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.$eval('.posting-title h5', (el: any) => el.textContent?.trim()) || '';
          const location = await element.$eval('.posting-categories .location', (el: any) => el.textContent?.trim()) || '';
          const department = await element.$eval('.posting-categories .department', (el: any) => el.textContent?.trim()) || '';
          const link = await element.$eval('a', (el: any) => el.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Remote',
              department: department || undefined,
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Lever scraping failed');
    }
    
    return jobs;
  }

  private async scrapeWorkday(page: any, baseUrl: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      await page.waitForSelector('[data-automation-id="jobTitle"]', { timeout: 10000 });
      const jobElements = await page.$$('[data-automation-id="jobTitle"]');
      
      for (const element of jobElements.slice(0, 20)) {
        try {
          const title = await element.evaluate((el: any) => el.textContent?.trim()) || '';
          const parentRow = await element.evaluateHandle((el: any) => el.closest('tr, .css-1q2dra3'));
          const location = await parentRow.$eval('[data-automation-id="jobLocation"]', (el: any) => el.textContent?.trim()).catch(() => '');
          const link = await element.evaluate((el: any) => el.href || el.closest('a')?.href) || '';
          
          if (title && link) {
            jobs.push({
              title: title.substring(0, 200),
              location: location || 'Remote',
              applyUrl: link.startsWith('http') ? link : new URL(link, baseUrl).toString(),
              postedDate: new Date()
            });
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Workday scraping failed');
    }
    
    return jobs;
  }

  private async scrapeGeneric(page: any, baseUrl: string, companyName: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    
    try {
      // Generic selectors that work on most job sites
      const selectors = [
        'a[href*="job"], a[href*="career"], a[href*="position"]',
        '.job, .position, .opening, .career',
        '[data-job], [data-position]',
        'h1, h2, h3, h4'
      ];
      
      for (const selector of selectors) {
        try {
          const elements = await page.$$(selector);
          
          for (const element of elements.slice(0, 15)) {
            try {
              const text = await element.evaluate((el: any) => el.textContent?.trim()) || '';
              const href = await element.evaluate((el: any) => el.href || el.closest('a')?.href) || '';
              
              // Check if this looks like a job title
              if (this.looksLikeJobTitle(text) && href) {
                jobs.push({
                  title: text.substring(0, 200),
                  location: 'Remote', // Default for generic scraping
                  applyUrl: href.startsWith('http') ? href : new URL(href, baseUrl).toString(),
                  postedDate: new Date()
                });
              }
            } catch (e) {
              continue;
            }
          }
          
          if (jobs.length > 0) break; // Found jobs with this selector
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Generic scraping failed');
    }
    
    return jobs;
  }

  private looksLikeJobTitle(text: string): boolean {
    const jobKeywords = [
      'engineer', 'developer', 'manager', 'analyst', 'designer', 'scientist',
      'director', 'lead', 'senior', 'junior', 'intern', 'specialist',
      'coordinator', 'consultant', 'architect', 'technician', 'administrator'
    ];
    
    const lowerText = text.toLowerCase();
    return jobKeywords.some(keyword => lowerText.includes(keyword)) &&
           text.length > 10 && text.length < 100 &&
           !lowerText.includes('cookie') && !lowerText.includes('privacy');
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
