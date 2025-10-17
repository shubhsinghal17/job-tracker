# Job Tracker

A personal web application to track job postings from your desired companies with real-time updates.

## Features

- ✅ **Company Management**: Add/remove companies with their careers page URLs
- ✅ **Automated Job Scraping**: Intelligent web scraping that adapts to different job board structures
- ✅ **Real-time Updates**: Background jobs automatically fetch new postings every 4 hours
- ✅ **Smart Search & Filtering**: Search by title, company, location, or keywords
- ✅ **Duplicate Prevention**: Automatically prevents duplicate job entries
- ✅ **Responsive Design**: Clean, modern UI that works on all devices
- ✅ **Direct Apply Links**: One-click access to original job applications

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: SQLite (development) / PostgreSQL (production)
- **Web Scraping**: Puppeteer + Cheerio
- **Scheduling**: Node-cron for background jobs

## Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. **Clone and setup**
   ```bash
   cd Job
   npm install
   ```

2. **Environment setup**
   ```bash
   cp env.example .env
   ```

3. **Database setup**
   ```bash
   npm run db:generate
   npm run db:push
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Start background job scraper** (in a new terminal)
   ```bash
   npm run scraper
   ```

6. **Access the application**
   - Open http://localhost:3000
   - Go to "Companies" tab to add your first company
   - Click "Scrape Now" or wait for automatic scraping

## Usage Guide

### Adding Companies

1. Navigate to the "Companies" tab
2. Click "Add Company"
3. Fill in:
   - **Company Name**: e.g., "Google"
   - **Careers URL**: e.g., "https://careers.google.com"
   - **Location**: e.g., "Mountain View, CA"
   - **Logo URL**: (optional, auto-generated if empty)

### Job Scraping

- **Manual**: Click "Scrape Now" on any company card
- **Bulk**: Click "Scrape All" to update all companies
- **Automatic**: Background scraper runs every 4 hours

### Search & Filter

- **Text Search**: Search job titles, descriptions, departments
- **Company Filter**: Filter by specific companies
- **Location Filter**: Filter by job locations
- **Real-time**: Results update as you type

## Deployment

### Option 1: Vercel (Recommended)

1. **Prepare for deployment**
   ```bash
   npm run build
   ```

2. **Deploy to Vercel**
   ```bash
   npx vercel
   ```

3. **Set environment variables in Vercel dashboard**
   - `DATABASE_URL`: Your PostgreSQL connection string
   - `NEXTAUTH_SECRET`: Random secret key

4. **Run database migrations**
   ```bash
   npx vercel env pull .env.local
   npm run db:push
   ```

### Option 2: Docker

1. **Create Dockerfile**
   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci --only=production
   COPY . .
   RUN npm run build
   EXPOSE 3000
   CMD ["npm", "start"]
   ```

2. **Build and run**
   ```bash
   docker build -t job-tracker .
   docker run -p 3000:3000 job-tracker
   ```

### Option 3: VPS/Server

1. **Clone repository on server**
   ```bash
   git clone <your-repo>
   cd job-tracker
   ```

2. **Install dependencies**
   ```bash
   npm ci --only=production
   ```

3. **Setup environment**
   ```bash
   cp env.example .env
   # Edit .env with your production values
   ```

4. **Setup database**
   ```bash
   npm run db:generate
   npm run db:push
   ```

5. **Build application**
   ```bash
   npm run build
   ```

6. **Start with PM2**
   ```bash
   npm install -g pm2
   pm2 start npm --name "job-tracker" -- start
   pm2 start scripts/job-scraper.js --name "job-scraper"
   pm2 startup
   pm2 save
   ```

## Configuration

### Database

- **Development**: SQLite (default)
- **Production**: PostgreSQL recommended

Update `DATABASE_URL` in `.env`:
```bash
# PostgreSQL
DATABASE_URL="postgresql://username:password@localhost:5432/jobtracker"

# MySQL
DATABASE_URL="mysql://username:password@localhost:3306/jobtracker"
```

### Scraping Schedule

Edit `scripts/job-scraper.js` to change scraping frequency:
```javascript
// Every 4 hours (default)
cron.schedule('0 */4 * * *', scrapeAllCompanies);

// Every hour
cron.schedule('0 * * * *', scrapeAllCompanies);

// Every day at 9 AM
cron.schedule('0 9 * * *', scrapeAllCompanies);
```

## Troubleshooting

### Common Issues

1. **Scraping fails**
   - Some sites block automated requests
   - Try adding delays or different user agents
   - Check if the careers page structure changed

2. **Database connection errors**
   - Verify `DATABASE_URL` in `.env`
   - Run `npm run db:push` to sync schema

3. **Build errors**
   - Clear `.next` folder: `rm -rf .next`
   - Reinstall dependencies: `rm -rf node_modules && npm install`

### Supported Job Boards

The scraper works with most standard job boards including:
- Greenhouse
- Lever
- Workday
- BambooHR
- Custom career pages

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this for personal or commercial projects.

## Support

For issues or questions:
1. Check the troubleshooting section
2. Search existing GitHub issues
3. Create a new issue with details

---

**Happy job hunting! 🚀**
