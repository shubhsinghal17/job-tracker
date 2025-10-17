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

export class AccurateJobScraper {
  private userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  async scrapeCompanyJobs(companyId: string): Promise<JobPosting[]> {
    const company = await prisma.company.findUnique({
      where: { id: companyId }
    });

    if (!company) {
      throw new Error(`Company with id ${companyId} not found`);
    }

    console.log(`🔍 Accurate scraping for ${company.name} at ${company.careersUrl}`);

    try {
      let allJobs: JobPosting[] = [];

      // Strategy 1: Try to find and use job board APIs first
      const apiJobs = await this.tryJobBoardAPIs(company.careersUrl, company.name);
      if (apiJobs.length > 0) {
        console.log(`📡 API found ${apiJobs.length} jobs for ${company.name}`);
        allJobs = allJobs.concat(apiJobs);
      }

      // Strategy 2: Deep HTML analysis with multiple page attempts
      const htmlJobs = await this.deepHTMLScraping(company.careersUrl, company.name);
      console.log(`🌐 HTML scraping found ${htmlJobs.length} jobs for ${company.name}`);
      allJobs = allJobs.concat(htmlJobs);

      // Strategy 3: Try alternative career page URLs
      const altJobs = await this.tryAlternativeCareerPages(company.careersUrl, company.name);
      console.log(`🔄 Alternative URLs found ${altJobs.length} jobs for ${company.name}`);
      allJobs = allJobs.concat(altJobs);

      // Remove duplicates and validate
      const uniqueJobs = this.removeDuplicatesAndValidate(allJobs);
      
      // Update last scraped timestamp
      await prisma.company.update({
        where: { id: companyId },
        data: { lastScraped: new Date() }
      });

      console.log(`✅ Final result: ${uniqueJobs.length} unique jobs for ${company.name}`);
      return uniqueJobs;

    } catch (error) {
      console.error(`❌ Error scraping ${company.name}:`, error);
      return [];
    }
  }

  private async tryJobBoardAPIs(baseUrl: string, companyName: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    const domain = new URL(baseUrl).hostname;

    // Comprehensive list of job board API endpoints
    const apiEndpoints = [
      // Greenhouse
      '/api/v1/boards/{company}/jobs',
      '/api/boards/{company}/jobs',
      '/greenhouse/jobs',
      '/greenhouse/api/jobs',
      
      // Lever
      '/postings/{company}',
      '/lever/postings',
      '/api/postings',
      
      // Workday
      '/wday/cxs/{company}/jobs',
      '/workday/jobs',
      '/api/jobs/search',
      
      // BambooHR
      '/api/applicanttracking/jobs',
      '/bamboo/jobs',
      
      // SmartRecruiters
      '/api/jobs',
      '/smartrecruiters/jobs',
      
      // Generic endpoints
      '/api/careers',
      '/api/positions',
      '/api/openings',
      '/jobs.json',
      '/careers.json',
      '/positions.json',
      '/api/v1/jobs',
      '/api/v2/jobs',
      '/api/v3/jobs'
    ];

    for (const endpoint of apiEndpoints) {
      try {
        // Try with company name in URL
        const companySlug = companyName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        const apiUrl = `https://${domain}${endpoint.replace('{company}', companySlug)}`;
        
        const response = await axios.get(apiUrl, {
          headers: {
            'User-Agent': this.userAgent,
            'Accept': 'application/json, text/plain, */*',
            'Content-Type': 'application/json'
          },
          timeout: 10000
        });

        if (response.data) {
          const apiJobs = this.parseAPIResponse(response.data, baseUrl, companyName);
          if (apiJobs.length > 0) {
            console.log(`🎯 Found ${apiJobs.length} jobs from API: ${apiUrl}`);
            jobs.push(...apiJobs);
          }
        }
      } catch (error) {
        // Try next endpoint
      }
    }

    return jobs;
  }

  private async deepHTMLScraping(url: string, companyName: string): Promise<JobPosting[]> {
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': this.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'Cache-Control': 'no-cache'
        },
        timeout: 30000,
        maxRedirects: 5
      });

      return this.extractJobsFromHTML(response.data, url, companyName);
    } catch (error) {
      console.log(`HTML scraping failed for ${url}:`, error.message);
      return [];
    }
  }

  private async tryAlternativeCareerPages(baseUrl: string, companyName: string): Promise<JobPosting[]> {
    const jobs: JobPosting[] = [];
    const domain = new URL(baseUrl).hostname.replace('www.', '');
    
    const alternativeUrls = [
      `https://careers.${domain}`,
      `https://jobs.${domain}`,
      `https://${domain}/careers`,
      `https://${domain}/jobs`,
      `https://${domain}/careers/jobs`,
      `https://${domain}/careers/openings`,
      `https://${domain}/careers/opportunities`,
      `https://${domain}/careers/search`,
      `https://${domain}/careers/current-openings`,
      `https://${domain}/careers/job-search`,
      `https://${domain}/careers/all-jobs`,
      `https://${domain}/join-us`,
      `https://${domain}/work-with-us`,
      `https://${domain}/employment`,
      `https://${domain}/hiring`
    ];

    for (const altUrl of alternativeUrls) {
      if (altUrl === baseUrl) continue; // Skip if same as original

      try {
        const response = await axios.get(altUrl, {
          headers: { 'User-Agent': this.userAgent },
          timeout: 15000
        });

        const altJobs = this.extractJobsFromHTML(response.data, altUrl, companyName);
        if (altJobs.length > 0) {
          console.log(`🔗 Found ${altJobs.length} jobs from alternative URL: ${altUrl}`);
          jobs.push(...altJobs);
        }
      } catch (error) {
        // Continue to next URL
      }
    }

    return jobs;
  }

  private extractJobsFromHTML(html: string, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];

    try {
      const dom = new JSDOM(html, { url: baseUrl });
      const document = dom.window.document;

      // First, try to extract from JSON-LD structured data
      const jsonLdJobs = this.extractFromJsonLD(document, baseUrl);
      jobs.push(...jsonLdJobs);

      // Then try comprehensive HTML selectors
      const htmlJobs = this.extractFromHTML(document, baseUrl, companyName);
      jobs.push(...htmlJobs);

      // Finally, try text-based extraction for missed jobs
      const textJobs = this.extractFromText(document, baseUrl, companyName);
      jobs.push(...textJobs);

    } catch (error) {
      console.error('Error parsing HTML:', error);
    }

    return jobs;
  }

  private extractFromJsonLD(document: Document, baseUrl: string): JobPosting[] {
    const jobs: JobPosting[] = [];
    
    try {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      
      scripts.forEach(script => {
        try {
          const data = JSON.parse(script.textContent || '');
          const jobPostings = Array.isArray(data) ? data : [data];
          
          jobPostings.forEach(item => {
            if (item['@type'] === 'JobPosting' && item.title) {
              jobs.push({
                title: item.title,
                location: this.extractLocation(item.jobLocation) || 'Remote',
                department: item.department || item.hiringOrganization?.department,
                description: item.description,
                experience: item.experienceRequirements,
                applyUrl: item.url || baseUrl,
                postedDate: item.datePosted ? new Date(item.datePosted) : new Date()
              });
            }
          });
        } catch (e) {
          // Continue with next script
        }
      });
    } catch (error) {
      // JSON-LD extraction failed
    }

    return jobs;
  }

  private extractFromHTML(document: Document, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];

    // Ultra-comprehensive selectors for all major job boards
    const jobContainerSelectors = [
      // Greenhouse
      '.opening', '.job-post', '[data-mapped="true"]', '.opening-job',
      
      // Lever
      '.posting', '.posting-item', '.lever-job', '.posting-card',
      
      // Workday
      '[data-automation-id="jobTitle"]', '[data-automation-id="job-item"]', 
      '.css-1q2dra3', '[data-automation-id="searchResultsTable"] tr',
      
      // BambooHR
      '.BambooHR-ATS-Jobs-Item', '.job-board-item', '.bamboo-job',
      
      // SmartRecruiters
      '.opening-job', '.job-item-title', '.sr-job',
      
      // Jobvite
      '.jv-job-list-item', '.jobvite-job',
      
      // iCIMS
      '.iCIMS_JobsTable tr', '.icims-job',
      
      // Generic selectors
      '.job', '.job-item', '.job-listing', '.job-card', '.job-post', '.job-opening',
      '.position', '.position-item', '.position-card', '.position-listing',
      '.opening', '.opening-item', '.career', '.career-item', '.career-listing',
      '.role', '.role-item', '.opportunity', '.vacancy',
      
      // Data attribute selectors
      '[data-job]', '[data-job-id]', '[data-position]', '[data-position-id]',
      '[data-career]', '[data-opening]', '[data-role]',
      
      // Class pattern selectors
      '[class*="job"]', '[class*="position"]', '[class*="career"]', '[class*="opening"]',
      
      // Table-based
      'table tr', 'tbody tr', '.table-row', '.row',
      
      // List-based
      'li', '.list-item',
      
      // Card-based
      '.card', '.tile', '.panel'
    ];

    for (const selector of jobContainerSelectors) {
      const elements = document.querySelectorAll(selector);
      
      elements.forEach(element => {
        const job = this.extractJobFromElement(element, baseUrl, companyName);
        if (job && this.isValidJobPosting(job)) {
          jobs.push(job);
        }
      });

      // If we found jobs with this selector, we can be more confident
      if (jobs.length > 0) {
        console.log(`🎯 Found ${jobs.length} jobs using selector: ${selector}`);
      }
    }

    return jobs;
  }

  private extractJobFromElement(element: Element, baseUrl: string, companyName: string): JobPosting | null {
    try {
      // Extract title with multiple fallbacks
      let title = this.extractTitle(element);
      if (!title || title.length < 3) return null;

      // Extract location
      const location = this.extractLocationFromElement(element);

      // Extract department/team
      const department = this.extractDepartment(element);

      // Extract experience level
      const experience = this.extractExperience(element);

      // Extract description
      const description = this.extractDescription(element);

      // Extract apply URL
      const applyUrl = this.extractApplyUrl(element, baseUrl);

      return {
        title: title.substring(0, 200),
        location: location || 'Remote',
        department: department || undefined,
        experience: experience || undefined,
        description: description || undefined,
        applyUrl: applyUrl || baseUrl,
        postedDate: new Date()
      };

    } catch (error) {
      return null;
    }
  }

  private extractTitle(element: Element): string {
    const titleSelectors = [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      '.title', '.job-title', '.position-title', '.role-title', '.opening-title',
      '.job-name', '.position-name', '.role-name',
      'a[href*="job"]', 'a[href*="career"]', 'a[href*="position"]',
      '.link', '.job-link', '.position-link',
      '[data-automation-id="jobTitle"]',
      '.posting-title h5', '.posting-title',
      '.opening a', '.job-post a'
    ];

    for (const selector of titleSelectors) {
      const titleEl = element.querySelector(selector);
      if (titleEl && titleEl.textContent?.trim()) {
        return titleEl.textContent.trim();
      }
    }

    // Fallback to element's own text (first line)
    const text = element.textContent?.trim();
    if (text) {
      const firstLine = text.split('\n')[0].trim();
      if (firstLine.length > 3 && firstLine.length < 100) {
        return firstLine;
      }
    }

    return '';
  }

  private extractLocationFromElement(element: Element): string {
    const locationSelectors = [
      '.location', '.job-location', '.position-location', '.work-location',
      '.city', '.office', '.site', '.workplace', '.address',
      '.region', '.country', '.state', '.area',
      '[data-automation-id="jobLocation"]',
      '.posting-categories .location',
      '.job-meta .location'
    ];

    for (const selector of locationSelectors) {
      const locationEl = element.querySelector(selector);
      if (locationEl && locationEl.textContent?.trim()) {
        return locationEl.textContent.trim();
      }
    }

    // Look for location patterns in text
    const text = element.textContent || '';
    const locationPatterns = [
      /\b(Remote|Work from home|WFH)\b/i,
      /\b([A-Z][a-z]+,\s*[A-Z]{2})\b/, // City, State
      /\b([A-Z][a-z]+,\s*[A-Z][a-z]+)\b/, // City, Country
      /\b(New York|San Francisco|Los Angeles|Chicago|Boston|Seattle|Austin|Denver|Portland|Miami)\b/i
    ];

    for (const pattern of locationPatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[0];
      }
    }

    return '';
  }

  private extractDepartment(element: Element): string {
    const deptSelectors = [
      '.department', '.team', '.category', '.division', '.group',
      '.function', '.area', '.unit', '.practice', '.business-unit',
      '.posting-categories .department',
      '.job-meta .department'
    ];

    for (const selector of deptSelectors) {
      const deptEl = element.querySelector(selector);
      if (deptEl && deptEl.textContent?.trim()) {
        return deptEl.textContent.trim();
      }
    }

    return '';
  }

  private extractExperience(element: Element): string {
    const expSelectors = [
      '.experience', '.level', '.seniority', '.years',
      '.experience-level', '.job-level'
    ];

    for (const selector of expSelectors) {
      const expEl = element.querySelector(selector);
      if (expEl && expEl.textContent?.trim()) {
        return expEl.textContent.trim();
      }
    }

    // Look for experience patterns in text
    const text = element.textContent || '';
    const expPatterns = [
      /\b(Entry|Junior|Senior|Lead|Principal|Staff|Director|Manager)\b/i,
      /\b(\d+\+?\s*years?)\b/i,
      /\b(Intern|Internship)\b/i,
      /\b(Graduate|New grad)\b/i
    ];

    for (const pattern of expPatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[0];
      }
    }

    return '';
  }

  private extractDescription(element: Element): string {
    const descSelectors = [
      '.description', '.job-description', '.summary', '.details',
      '.content', '.job-content', '.overview'
    ];

    for (const selector of descSelectors) {
      const descEl = element.querySelector(selector);
      if (descEl && descEl.textContent?.trim()) {
        return descEl.textContent.trim().substring(0, 500);
      }
    }

    return '';
  }

  private extractApplyUrl(element: Element, baseUrl: string): string {
    // Look for apply links
    const linkEl = element.querySelector('a[href*="apply"], a[href*="job"], a[href*="career"], a[href*="position"], a');
    if (linkEl && (linkEl as HTMLAnchorElement).href) {
      const href = (linkEl as HTMLAnchorElement).href;
      return href.startsWith('http') ? href : new URL(href, baseUrl).toString();
    }

    // Check if element itself is a link
    if ((element as HTMLAnchorElement).href) {
      const href = (element as HTMLAnchorElement).href;
      return href.startsWith('http') ? href : new URL(href, baseUrl).toString();
    }

    return '';
  }

  private extractFromText(document: Document, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];
    const text = document.body.textContent || '';
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    // Look for job title patterns
    const jobTitlePatterns = [
      /\b(Senior|Junior|Lead|Principal|Staff|Director|Manager|Associate|Intern)\s+(Software|Frontend|Backend|Full[- ]?Stack|Mobile|Web|Data|Machine Learning|ML|AI|DevOps|Security|Product|Marketing|Sales|Finance|HR|Legal|Operations|Customer)\s+(Engineer|Developer|Designer|Analyst|Specialist|Coordinator|Consultant|Architect|Technician|Administrator|Manager|Director)\b/i,
      /\b(Software|Frontend|Backend|Full[- ]?Stack|Mobile|Web|Data|Machine Learning|ML|AI|DevOps|Security|Product|Marketing|Sales|Finance|HR|Legal|Operations|Customer)\s+(Engineer|Developer|Designer|Analyst|Specialist|Manager|Director)\b/i,
      /\b(Engineer|Developer|Designer|Analyst|Specialist|Manager|Director|Coordinator|Consultant|Architect)\b.*\b(Software|Frontend|Backend|Mobile|Web|Data|AI|ML|Product|Marketing|Sales)\b/i
    ];

    for (const line of lines) {
      if (line.length < 10 || line.length > 100) continue;

      for (const pattern of jobTitlePatterns) {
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

    return jobs.slice(0, 5); // Limit text-extracted jobs
  }

  private parseAPIResponse(data: any, baseUrl: string, companyName: string): JobPosting[] {
    const jobs: JobPosting[] = [];

    try {
      // Handle different API response structures
      let jobsArray = [];
      
      if (Array.isArray(data)) {
        jobsArray = data;
      } else if (data.jobs && Array.isArray(data.jobs)) {
        jobsArray = data.jobs;
      } else if (data.data && Array.isArray(data.data)) {
        jobsArray = data.data;
      } else if (data.results && Array.isArray(data.results)) {
        jobsArray = data.results;
      } else if (data.positions && Array.isArray(data.positions)) {
        jobsArray = data.positions;
      }

      jobsArray.forEach(item => {
        const title = item.title || item.name || item.position || item.role || item.job_title || item.text;
        if (!title) return;

        const location = this.extractLocation(item.location || item.city || item.office || item.workplace) || 'Remote';
        const department = item.department || item.team || item.category || item.division;
        const experience = item.experience || item.level || item.seniority;
        const description = item.description || item.summary || item.details;
        const applyUrl = item.url || item.link || item.apply_url || item.application_url || item.hostedUrl || baseUrl;

        jobs.push({
          title: title.substring(0, 200),
          location,
          department: department || undefined,
          experience: experience || undefined,
          description: description || undefined,
          applyUrl: applyUrl.startsWith('http') ? applyUrl : new URL(applyUrl, baseUrl).toString(),
          postedDate: item.posted_date || item.created_at || item.date ? new Date(item.posted_date || item.created_at || item.date) : new Date()
        });
      });

    } catch (error) {
      console.error('Error parsing API response:', error);
    }

    return jobs;
  }

  private extractLocation(locationData: any): string {
    if (typeof locationData === 'string') {
      return locationData;
    } else if (locationData && typeof locationData === 'object') {
      return locationData.name || locationData.city || locationData.address || 'Remote';
    }
    return '';
  }

  private isValidJobPosting(job: JobPosting): boolean {
    // More strict validation
    if (!job.title || job.title.length < 5) return false;
    
    // Check for job-like keywords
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
      /cookie/i, /privacy/i, /terms/i, /about/i, /contact/i,
      /home/i, /login/i, /sign/i, /search/i, /filter/i,
      /page/i, /next/i, /previous/i, /loading/i, /error/i,
      /menu/i, /navigation/i, /header/i, /footer/i,
      /^(and|or|the|a|an|in|on|at|to|for|of|with|by)$/i,
      /^\d+$/, /^[a-z]$/i, /^.{1,3}$/
    ];

    return !invalidPatterns.some(pattern => pattern.test(job.title));
  }

  private removeDuplicatesAndValidate(jobs: JobPosting[]): JobPosting[] {
    const seen = new Set<string>();
    const unique: JobPosting[] = [];

    for (const job of jobs) {
      if (!this.isValidJobPosting(job)) continue;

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
            department: job.department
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

    console.log(`🚀 Starting accurate scraping for ${companies.length} companies...`);

    for (const company of companies) {
      try {
        console.log(`🔍 Accurate scraping for ${company.name}...`);
        const jobs = await this.scrapeCompanyJobs(company.id);
        const savedCount = await this.saveJobsToDatabase(company.id, jobs);
        console.log(`✅ Accurate scraper saved ${savedCount} real jobs for ${company.name}`);
      } catch (error) {
        console.error(`❌ Accurate scraping failed for ${company.name}:`, error);
      }
    }
  }
}
