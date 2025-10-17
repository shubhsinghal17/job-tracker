const cron = require('node-cron');

async function scrapeAllCompanies() {
  console.log('Starting scheduled job scraping...');
  
  try {
    // Make a request to our API endpoint
    const fetch = (await import('node-fetch')).default;
    const response = await fetch('http://localhost:3000/api/scrape-all', {
      method: 'POST',
    });
    
    if (response.ok) {
      const result = await response.json();
      console.log('Successfully completed scheduled scraping:', result.message);
    } else {
      console.error('Failed to scrape jobs:', response.statusText);
    }
  } catch (error) {
    console.error('Error during scheduled scraping:', error);
  }
}

// Schedule job scraping every 2 hours for more frequent updates
cron.schedule('0 */2 * * *', scrapeAllCompanies);

// Also run once at startup (with delay to let server start)
setTimeout(scrapeAllCompanies, 30000);

console.log('Job scraper scheduled to run every 2 hours');
