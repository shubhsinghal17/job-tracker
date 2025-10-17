import axios from 'axios';
import { JSDOM } from 'jsdom';
import { prisma } from './db';

export interface JobPosting {
  title: string;
  location: string;
  department?: string;
  description?: string;
  applyUrl: string;
  postedDate?: Date;
  experience?: string;
}

export class WorkingJobScraper {
  private userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  async scrapeCompanyJobs(companyId: string): Promise<JobPosting[]> {
    const company = await prisma.company.findUnique({
      where: { id: companyId }
    });

    if (!company) {
      throw new Error(`Company with id ${companyId} not found`);
    }

    console.log(`🚀 Starting job scraping for ${company.name}`);

    try {
      let jobs: JobPosting[] = [];

      // Strategy 1: Try to detect and use specific job board platforms
      const platformJobs = await this.scrapeByPlatform(company.careersUrl, company.name);
      if (platformJobs.length > 0) {
        console.log(`✅ Platform-specific scraping found ${platformJobs.length} jobs`);
        jobs = jobs.concat(platformJobs);
      }

      // Strategy 2: Generic HTML scraping with better selectors
      if (jobs.length < 5) {
        const htmlJobs = await this.scrapeGenericHTML(company.careersUrl, company.name);
        console.log(`🌐 Generic HTML scraping found ${htmlJobs.length} jobs`);
        jobs = jobs.concat(htmlJobs);
      }

      // Strategy 3: Try alternative career URLs
      if (jobs.length < 3) {
        const altJobs = await this.tryAlternativeUrls(company.careersUrl, company.name);
        console.log(`🔄 Alternative URLs found ${altJobs.length} jobs`);
        jobs = jobs.concat(altJobs);
      }

      // Remove duplicates
      const uniqueJobs = this.removeDuplicates(jobs);

      // Update last scraped timestamp
      await prisma.company.update({
        where: { id: companyId },
        data: { lastScraped: new Date() }
      });

      console.log(`🎯 Final result: ${uniqueJobs.length} unique jobs for ${company.name}`);
      return uniqueJobs;

    } catch (error) {
      console.error(`❌ Error scraping ${company.name}:`, error);
      return [];
    }
  }

  private async scrapeByPlatform(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 30000
      });

      const html = response.data;
      
      // Detect platform type
      if (html.includes('greenhouse.io') || html.includes('boards.greenhouse.io')) {
        return await this.scrapeGreenhouse(url, companyName);
      } else if (html.includes('lever.co') || html.includes('jobs.lever.co')) {
        return await this.scrapeLever(url, companyName);
      } else if (html.includes('workday.com') || html.includes('myworkdayjobs.com')) {
        return await this.scrapeWorkday(url, companyName);
      } else if (html.includes('bamboohr.com')) {
        return await this.scrapeBambooHR(url, companyName);
      } else if (html.includes('smartrecruiters.com')) {
        return await this.scrapeSmartRecruiters(url, companyName);
      }

      // If no specific platform detected, parse the HTML directly
      return this.parseJobsFromHTML(html, url, companyName);

    } catch (error) {
      console.log(`Platform detection failed: ${error.message}`);
      return [];
    }
  }

  private async scrapeGreenhouse(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      // Try to find the Greenhouse board URL
      const boardUrls = [
        url.replace(/\/+$/, '') + '/jobs',
        url.replace(/\/+$/, '') + '/careers',
        `https://boards.greenhouse.io/${companyName.toLowerCase().replace(/\s+/g, '')}`
      ];

      for (const boardUrl of boardUrls) {
        try {
          const response = await axios.get(boardUrl, {
            headers: { 'User-Agent': this.userAgent },
            timeout: 15000
          });

          const jobs = this.parseJobsFromHTML(response.data, boardUrl, companyName);
          if (jobs.length > 0) {
            console.log(`🌱 Greenhouse found ${jobs.length} jobs at ${boardUrl}`);
            return jobs;
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Greenhouse scraping failed');
    }
    return [];
  }

  private async scrapeLever(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const leverUrls = [
        url,
        `https://jobs.lever.co/${companyName.toLowerCase().replace(/\s+/g, '')}`
      ];

      for (const leverUrl of leverUrls) {
        try {
          const response = await axios.get(leverUrl, {
            headers: { 'User-Agent': this.userAgent },
            timeout: 15000
          });

          const jobs = this.parseJobsFromHTML(response.data, leverUrl, companyName);
          if (jobs.length > 0) {
            console.log(`🎚️ Lever found ${jobs.length} jobs at ${leverUrl}`);
            return jobs;
          }
        } catch (e) {
          continue;
        }
      }
    } catch (error) {
      console.log('Lever scraping failed');
    }
    return [];
  }

  private async scrapeWorkday(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 15000
      });

      const jobs = this.parseJobsFromHTML(response.data, url, companyName);
      if (jobs.length > 0) {
        console.log(`💼 Workday found ${jobs.length} jobs`);
        return jobs;
      }
    } catch (error) {
      console.log('Workday scraping failed');
    }
    return [];
  }

  private async scrapeBambooHR(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 15000
      });

      const jobs = this.parseJobsFromHTML(response.data, url, companyName);
      if (jobs.length > 0) {
        console.log(`🎋 BambooHR found ${jobs.length} jobs`);
        return jobs;
      }
    } catch (error) {
      console.log('BambooHR scraping failed');
    }
    return [];
  }

  private async scrapeSmartRecruiters(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 15000
      });

      const jobs = this.parseJobsFromHTML(response.data, url, companyName);
      if (jobs.length > 0) {
        console.log(`🧠 SmartRecruiters found ${jobs.length} jobs`);
        return jobs;
      }
    } catch (error) {
      console.log('SmartRecruiters scraping failed');
    }
    return [];
  }

  private async scrapeGenericHTML(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 30000
      });

      return this.parseJobsFromHTML(response.data, url, companyName);
    } catch (error) {
      console.log(`Generic HTML scraping failed: ${error.message}`);
      return [];
    }
  }

  private parseJobsFromHTML(html: string, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];

    try {
      const dom = new JSDOM(html, { url: baseUrl });
      const document = dom.window.document;

      // Comprehensive job selectors for all major platforms
      const jobSelectors = [
        // Greenhouse
        '.opening', '.opening-job', '.job-post',
        
        // Lever
        '.posting', '.posting-item', '.posting-card',
        
        // Workday
        '[data-automation-id="jobTitle"]', '.css-1q2dra3 tr',
        
        // BambooHR
        '.BambooHR-ATS-Jobs-Item', '.job-board-item',
        
        // SmartRecruiters
        '.opening-job', '.job-item-title',
        
        // Generic selectors
        '.job', '.job-item', '.job-listing', '.job-card', '.job-opening',
        '.position', '.position-item', '.career', '.career-item',
        '.role', '.opportunity', '.vacancy',
        
        // Link-based selectors (most reliable)
        'a[href*="/job"]', 'a[href*="/jobs/"]', 'a[href*="/career"]', 
        'a[href*="/position"]', 'a[href*="/opening"]', 'a[href*="/role"]',
        
        // Table and list selectors
        'tbody tr', '.job-list li', '.career-list li'
      ];

      let foundJobs = false;

      for (const selector of jobSelectors) {
        const elements = document.querySelectorAll(selector);
        
        if (elements.length > 0) {
          elements.forEach(element => {
            const job = this.extractJobFromElement(element, baseUrl, companyName);
            if (job && this.isValidJob(job)) {
              jobs.push(job);
              foundJobs = true;
            }
          });

          // If we found jobs with this selector, log it
          if (foundJobs) {
            console.log(`✅ Found jobs using selector: ${selector}`);
            break; // Use the first selector that works
          }
        }
      }

      // If no jobs found with selectors, try text-based extraction
      if (jobs.length === 0) {
        const textJobs = this.extractJobsFromText(document, baseUrl, companyName);
        jobs.push(...textJobs);
      }

    } catch (error) {
      console.error('Error parsing HTML:', error);
    }

    return this.removeDuplicates(jobs);
  }

  private extractJobFromElement(element: Element, baseUrl: string, companyName: string): JobPosting | null {
    try {
      // Extract job title
      let title = '';
      
      // Try multiple title extraction methods
      const titleSelectors = ['h1', 'h2', 'h3', 'h4', '.title', '.job-title', '.position-title', 'a'];
      for (const sel of titleSelectors) {
        const titleEl = element.querySelector(sel);
        if (titleEl && titleEl.textContent?.trim()) {
          title = titleEl.textContent.trim();
          break;
        }
      }

      // If no title in children, use element text
      if (!title) {
        const elementText = element.textContent?.trim() || '';
        const lines = elementText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        if (lines.length > 0) {
          title = lines[0];
        }
      }

      // Clean and validate title
      title = title.replace(/\s+/g, ' ').trim();
      if (!title || title.length < 3 || title.length > 150) {
        return null;
      }

      // Extract location
      let location = '';
      const locationSelectors = ['.location', '.job-location', '.city', '.office'];
      for (const sel of locationSelectors) {
        const locEl = element.querySelector(sel);
        if (locEl && locEl.textContent?.trim()) {
          location = locEl.textContent.trim();
          break;
        }
      }

      // Extract department
      let department = '';
      const deptSelectors = ['.department', '.team', '.category'];
      for (const sel of deptSelectors) {
        const deptEl = element.querySelector(sel);
        if (deptEl && deptEl.textContent?.trim()) {
          department = deptEl.textContent.trim();
          break;
        }
      }

      // Extract apply URL
      let applyUrl = '';
      const linkEl = element.querySelector('a');
      if (linkEl && linkEl.href) {
        applyUrl = linkEl.href;
      } else if ((element as HTMLAnchorElement).href) {
        applyUrl = (element as HTMLAnchorElement).href;
      }

      // Make URL absolute
      if (applyUrl && !applyUrl.startsWith('http')) {
        try {
          applyUrl = new URL(applyUrl, baseUrl).toString();
        } catch (e) {
          applyUrl = baseUrl;
        }
      }

      return {
        title,
        location: location || 'Remote',
        department: department || undefined,
        applyUrl: applyUrl || baseUrl,
        postedDate: new Date()
      };

    } catch (error) {
      return null;
    }
  }

  private extractJobsFromText(document: Document, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];
    const text = document.body.textContent || '';
    
    // Look for job title patterns in text
    const jobPatterns = [
      /\b(Senior|Junior|Lead|Principal|Staff)\s+(Software|Frontend|Backend|Full[- ]?Stack|Mobile|Web|Data|DevOps|Security|Product|Marketing|Sales)\s+(Engineer|Developer|Manager|Analyst|Designer)\b/gi,
      /\b(Software|Frontend|Backend|Full[- ]?Stack|Mobile|Web|Data|DevOps|Security|Product|Marketing|Sales)\s+(Engineer|Developer|Manager|Analyst|Designer)\b/gi,
      /\b(Engineer|Developer|Manager|Analyst|Designer|Specialist|Coordinator|Director)\b.*\b(Software|Frontend|Backend|Mobile|Web|Data|Product|Marketing|Sales)\b/gi
    ];

    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 10 && l.length < 100);

    for (const line of lines) {
      for (const pattern of jobPatterns) {
        if (pattern.test(line)) {
          jobs.push({
            title: line,
            location: 'Remote',
            applyUrl: baseUrl,
            postedDate: new Date()
          });
          break;
        }
      }
    }

    return jobs.slice(0, 10); // Limit text-extracted jobs
  }

  private async tryAlternativeUrls(baseUrl: string, companyName: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    const domain = new URL(baseUrl).hostname.replace('www.', '');
    
    const alternativeUrls = [
      `https://careers.${domain}`,
      `https://jobs.${domain}`,
      `https://${domain}/careers`,
      `https://${domain}/jobs`,
      `https://${domain}/careers/jobs`,
      `https://${domain}/careers/openings`,
      `https://${domain}/join-us`,
      `https://${domain}/work-with-us`
    ];

    for (const altUrl of alternativeUrls) {
      if (altUrl === baseUrl) continue;

      try {
        const response = await axios.get(altUrl, {
          headers: { 'User-Agent': this.userAgent },
          timeout: 10000
        });

        const altJobs = this.parseJobsFromHTML(response.data, altUrl, companyName);
        if (altJobs.length > 0) {
          console.log(`🔗 Found ${altJobs.length} jobs from ${altUrl}`);
          jobs.push(...altJobs);
        }
      } catch (error) {
        // Continue to next URL
      }
    }

    return jobs;
  }

  private isValidJob(job: JobPosting): boolean {
    if (!job.title || job.title.length < 5) return false;

    // Check for job-related keywords
    const jobKeywords = [
      'engineer', 'developer', 'manager', 'analyst', 'designer', 'scientist',
      'director', 'lead', 'senior', 'junior', 'intern', 'specialist',
      'coordinator', 'consultant', 'architect', 'technician', 'administrator',
      'product', 'software', 'data', 'marketing', 'sales', 'finance'
    ];

    const hasJobKeyword = jobKeywords.some(keyword => 
      job.title.toLowerCase().includes(keyword)
    );

    if (!hasJobKeyword) return false;

    // Filter out obvious non-jobs
    const invalidPatterns = [
      /cookie/i, /privacy/i, /terms/i, /about/i, /contact/i, /home/i,
      /login/i, /sign/i, /search/i, /filter/i, /menu/i, /navigation/i,
      /^(and|or|the|a|an|in|on|at|to|for|of|with|by)$/i,
      /^\d+$/, /^[a-z]$/i, /^.{1,4}$/
    ];

    return !invalidPatterns.some(pattern => pattern.test(job.title));
  }

  private removeDuplicates(jobs: JobPosting[]): JobPosting[] {
    const seen = new Set<string>();
    const unique: JobPosting[] = [];

    for (const job of jobs) {
      const key = `${job.title.toLowerCase().replace(/[^a-z0-9]/g, '')}-${job.location.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(job);
      }
    }

    return unique;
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
            scrapedAt: new Date(),
            description: job.description,
            applyUrl: job.applyUrl,
            department: job.department,
            experience: job.experience
          },
          create: {
            companyId,
            title: job.title,
            location: job.location,
            department: job.department,
            experience: job.experience,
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

    console.log(`🚀 Starting job scraping for ${companies.length} companies...`);

    for (const company of companies) {
      try {
        console.log(`🔍 Scraping ${company.name}...`);
        const jobs = await this.scrapeCompanyJobs(company.id);
        const savedCount = await this.saveJobsToDatabase(company.id, jobs);
        console.log(`✅ Saved ${savedCount} jobs for ${company.name}`);
      } catch (error) {
        console.error(`❌ Failed to scrape ${company.name}:`, error);
      }
    }
  }
}
