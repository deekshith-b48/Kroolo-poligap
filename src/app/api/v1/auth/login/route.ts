import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { verifyPassword, generateTokens } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Auth Login API - User authentication
 * POST /api/v1/auth/login
 */

interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
  mfaCode?: string;
}

interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: string;
      organizationId: string;
      mfaEnabled: boolean;
    };
    organization: {
      id: string;
      name: string;
      slug: string;
      subscription: {
        plan: string;
        status: string;
      };
    };
    tokens: {
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
    };
    mfaRequired?: boolean;
    tempToken?: string;
  };
  errors?: string[];
}

export async function POST(request: NextRequest): Promise<NextResponse<LoginResponse>> {
  try {
    const loginData: LoginRequest = await request.json();

    // Validate required fields
    const requiredFields: (keyof LoginRequest)[] = ['email', 'password'];
    const missingFields = requiredFields.filter(field => !loginData[field]);
    
    if (missingFields.length > 0) {
      return NextResponse.json({
        success: false,
        message: 'Missing required fields',
        errors: missingFields.map(field => `${field} is required`)
      }, { status: 400 });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(loginData.email)) {
      return NextResponse.json({
        success: false,
        message: 'Invalid email format',
        errors: ['Please provide a valid email address']
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');
    const organizationsCollection = db.collection('organizations');

    // Find user by email
    const user = await usersCollection.findOne({ 
      email: loginData.email.toLowerCase() 
    });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'Invalid credentials',
        errors: ['Email or password is incorrect']
      }, { status: 401 });
    }

    // Check if user account is active
    if (user.status !== 'active') {
      let message = 'Account is not active';
      if (user.status === 'suspended') {
        message = 'Account has been suspended. Please contact support.';
      } else if (user.status === 'pending_verification') {
        message = 'Please verify your email address before logging in.';
      }
      
      return NextResponse.json({
        success: false,
        message,
        errors: [message]
      }, { status: 401 });
    }

    // Verify password
    const isPasswordValid = await verifyPassword(loginData.password, user.password);
    if (!isPasswordValid) {
      // Update failed login attempts
      await usersCollection.updateOne(
        { _id: user._id },
        { 
          $inc: { 'security.failedLoginAttempts': 1 },
          $set: { 'security.lastFailedLogin': new Date() }
        }
      );

      return NextResponse.json({
        success: false,
        message: 'Invalid credentials',
        errors: ['Email or password is incorrect']
      }, { status: 401 });
    }

    // Get organization details
    const organization = await organizationsCollection.findOne({
      _id: new ObjectId(user.organizationId)
    });

    if (!organization) {
      return NextResponse.json({
        success: false,
        message: 'Organization not found',
        errors: ['User organization is not available']
      }, { status: 404 });
    }

    // Check organization status
    if (organization.status !== 'active') {
      return NextResponse.json({
        success: false,
        message: 'Organization access restricted',
        errors: ['Organization account is not active']
      }, { status: 403 });
    }

    // Check if MFA is required
    if (user.mfaEnabled && !loginData.mfaCode) {
      // Generate temporary token for MFA verification
      const tempUser = {
        id: user._id.toString(),
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        organizationId: user.organizationId.toString(),
        role: user.role
      };
      const tempTokens = await generateTokens(tempUser, '15m'); // 15 minutes for MFA
      
      return NextResponse.json({
        success: true,
        message: 'MFA verification required',
        data: {
          mfaRequired: true,
          tempToken: tempTokens.accessToken,
          user: {
            id: user._id.toString(),
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            organizationId: user.organizationId.toString(),
            mfaEnabled: user.mfaEnabled
          },
          organization: {
            id: organization._id.toString(),
            name: organization.name,
            slug: organization.slug,
            subscription: organization.subscription
          },
          tokens: {
            accessToken: '',
            refreshToken: '',
            expiresIn: 0
          }
        }
      }, { status: 200 });
    }

    // Verify MFA code if provided
    if (user.mfaEnabled && loginData.mfaCode) {
      // TODO: Implement MFA verification logic
      // For now, we'll assume MFA verification is successful
      // In a real implementation, you would verify the TOTP code
    }

    // Generate authentication tokens
    const tokenExpiresIn = loginData.rememberMe ? '30d' : '24h';
    const tokenUser = {
      id: user._id.toString(),
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
      organizationId: user.organizationId.toString(),
      role: user.role,
      permissions: user.permissions || []
    };
    const tokens = await generateTokens(tokenUser, tokenExpiresIn);

    // Update user login information
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Update user last login and reset failed attempts
        await usersCollection.updateOne(
          { _id: user._id },
          {
            $set: {
              lastLogin: new Date(),
              'security.lastSuccessfulLogin': new Date(),
              'security.failedLoginAttempts': 0
            }
          },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: user._id.toString(),
          organizationId: user.organizationId.toString(),
          action: 'user.login',
          resourceType: 'user',
          resourceId: user._id.toString(),
          details: {
            email: user.email,
            rememberMe: loginData.rememberMe || false,
            mfaUsed: user.mfaEnabled && loginData.mfaCode ? true : false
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

    // Prepare response data
    const responseData = {
      user: {
        id: user._id.toString(),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId.toString(),
        mfaEnabled: user.mfaEnabled
      },
      organization: {
        id: organization._id.toString(),
        name: organization.name,
        slug: organization.slug,
        subscription: organization.subscription
      },
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn
      }
    };

    return NextResponse.json({
      success: true,
      message: 'Login successful',
      data: responseData
    }, { status: 200 });

  } catch (error) {
    console.error('Login API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred during login']
    }, { status: 500 });
  }
}
