import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const company = searchParams.get('company');
    const location = searchParams.get('location');
    const experience = searchParams.get('experience');
    const department = searchParams.get('department');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: any = {
      isActive: true
    };

    // Add search filters
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { department: { contains: search } },
        { experience: { contains: search } }
      ];
    }

    if (company) {
      where.company = {
        name: { contains: company }
      };
    }

    if (location) {
      where.location = { contains: location };
    }

    if (experience) {
      where.experience = { contains: experience };
    }

    if (department) {
      where.department = { contains: department };
    }

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        include: {
          company: {
            select: {
              id: true,
              name: true,
              logoUrl: true
            }
          }
        },
        orderBy: { scrapedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.job.count({ where })
    ]);

    return NextResponse.json({
      jobs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching jobs:', error);
    return NextResponse.json(
      { error: 'Failed to fetch jobs' },
      { status: 500 }
    );
  }
}
