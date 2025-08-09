import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { hashPassword, validatePassword, generateTokens, generateSecureString } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Auth Signup API - User registration and organization setup
 * POST /api/v1/auth/signup
 */

interface SignupRequest {
  email: string;
  password: string;
  orgName: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  mfaEnabled?: boolean;
}

interface SignupResponse {
  success: boolean;
  data?: {
    userId: string;
    orgId: string;
    mfaRequired: boolean;
    verificationRequired: boolean;
    message: string;
  };
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<SignupResponse>> {
  try {
    const signupData: SignupRequest = await request.json();

    // Validate required fields
    if (!signupData.email || !signupData.password || !signupData.orgName) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Email, password, and organization name are required' 
        },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(signupData.email)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid email format' 
        },
        { status: 400 }
      );
    }

    // Validate password strength
    const passwordValidation = validatePassword(signupData.password);
    if (!passwordValidation.valid) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Password validation failed: ${passwordValidation.errors.join(', ')}` 
        },
        { status: 400 }
      );
    }

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');
    const orgsCollection = db.collection('organizations');

    // Check if user already exists
    const existingUser = await usersCollection.findOne({ 
      email: signupData.email.toLowerCase() 
    });

    if (existingUser) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'User with this email already exists' 
        },
        { status: 409 }
      );
    }

    // Generate IDs and tokens
    const userId = new ObjectId();
    const orgId = new ObjectId();
    const verificationToken = generateSecureString(32);
    const hashedPassword = await hashPassword(signupData.password);

    // Create organization record
    const organizationRecord = {
      _id: orgId,
      name: signupData.orgName,
      ownerId: userId,
      subscriptionTier: 'free',
      settings: {
        allowedDomains: [signupData.email.split('@')[1]],
        defaultComplianceFrameworks: ['GDPR'],
        notificationSettings: {
          emailNotifications: true,
          taskReminders: true,
          gapAlerts: true,
          weeklyReports: true
        },
        retentionPolicies: {
          documents: '7 years',
          analyses: '3 years',
          auditLogs: '10 years'
        },
        featureFlags: {
          aiAnalysis: true,
          advancedReporting: false,
          apiAccess: false,
          ssoIntegration: false
        }
      },
      metrics: {
        totalUsers: 1,
        totalDocuments: 0,
        totalAnalyses: 0,
        storageUsed: 0
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    };

    // Create user record
    const userRecord = {
      _id: userId,
      email: signupData.email.toLowerCase(),
      emailVerified: false,
      emailVerificationToken: verificationToken,
      password: hashedPassword,
      name: `${signupData.firstName || ''} ${signupData.lastName || ''}`.trim() || signupData.email.split('@')[0],
      firstName: signupData.firstName,
      lastName: signupData.lastName,
      phone: signupData.phone,
      avatar: null,
      role: 'super_admin', // Organization owner gets super admin role
      organizationId: orgId,
      permissions: ['*'], // All permissions for org owner
      mfaEnabled: signupData.mfaEnabled || false,
      mfaSecret: signupData.mfaEnabled ? generateSecureString(32) : null,
      settings: {
        theme: 'light',
        language: 'en',
        timezone: 'UTC',
        notifications: {
          email: true,
          slack: false,
          inApp: true,
          desktop: false
        },
        dashboard: {
          widgets: ['compliance-score', 'recent-activity', 'top-gaps', 'quick-actions'],
          layout: 'default'
        }
      },
      loginHistory: [],
      lastLogin: null,
      passwordChangedAt: new Date(),
      accountLocked: false,
      loginAttempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    };

    // Create organization and user in transaction
    const client = await connectToClient();
    const session = client.startSession();
    
    try {
      await session.withTransaction(async () => {
        await orgsCollection.insertOne(organizationRecord, { session });
        await usersCollection.insertOne(userRecord, { session });

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: userId.toString(),
          organizationId: orgId.toString(),
          action: 'user.signup',
          resourceType: 'user',
          resourceId: userId.toString(),
          details: {
            email: signupData.email,
            orgName: signupData.orgName,
            mfaEnabled: signupData.mfaEnabled || false
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });
      });
    } finally {
      await session.endSession();
    }

    // In production, send email verification
    // await sendVerificationEmail(signupData.email, verificationToken);

    // Generate welcome data
    const welcomeData = {
      userId: userId.toString(),
      orgId: orgId.toString(),
      mfaRequired: signupData.mfaEnabled || false,
      verificationRequired: true,
      message: `Welcome to POLIGAP! Organization "${signupData.orgName}" has been created. Please check your email to verify your account.`
    };

    return NextResponse.json({
      success: true,
      data: welcomeData
    }, { status: 201 });

  } catch (error) {
    console.error('Signup error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Registration failed. Please try again.' 
      },
      { status: 500 }
    );
  }
}
