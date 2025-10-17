import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const companies = await prisma.company.findMany({
      include: {
        _count: {
          select: { jobs: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error('Error fetching companies:', error);
    return NextResponse.json(
      { error: 'Failed to fetch companies' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, careersUrl, location, logoUrl } = body;

    if (!name || !careersUrl || !location) {
      return NextResponse.json(
        { error: 'Name, careers URL, and location are required' },
        { status: 400 }
      );
    }

    const company = await prisma.company.create({
      data: {
        name,
        careersUrl,
        location,
        logoUrl: logoUrl || `https://logo.clearbit.com/${new URL(careersUrl).hostname}`
      }
    });

    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error('Error creating company:', error);
    return NextResponse.json(
      { error: 'Failed to create company' },
      { status: 500 }
    );
  }
}
