import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { verifyJWT, hashPassword, validatePassword } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * User Profile API - Get and update user profile information
 * GET /api/v1/user/profile - Get current user profile
 * PUT /api/v1/user/profile - Update user profile
 */

interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  avatar?: string;
  phone?: string;
  timezone?: string;
  language?: string;
  organizationId: string;
  mfaEnabled: boolean;
  emailVerified: boolean;
  lastLogin?: string;
  createdAt: string;
  settings: {
    notifications: {
      email: boolean;
      inApp: boolean;
      slack: boolean;
    };
    theme: string;
    dateFormat: string;
    timeFormat: string;
  };
}

interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  timezone?: string;
  language?: string;
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
  settings?: {
    notifications?: {
      email?: boolean;
      inApp?: boolean;
      slack?: boolean;
    };
    theme?: string;
    dateFormat?: string;
    timeFormat?: string;
  };
}

interface ProfileResponse {
  success: boolean;
  message: string;
  data?: {
    user: UserProfile;
  };
  errors?: string[];
}

export async function GET(request: NextRequest): Promise<NextResponse<ProfileResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to access profile']
      }, { status: 401 });
    }

    const userId = authResult.user.id;

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');

    // Get user profile
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'User not found',
        errors: ['User profile not found']
      }, { status: 404 });
    }

    // Format user profile data
    const userProfile: UserProfile = {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      avatar: user.avatar,
      phone: user.phone,
      timezone: user.timezone,
      language: user.language || 'en',
      organizationId: user.organizationId.toString(),
      mfaEnabled: user.mfaEnabled || false,
      emailVerified: user.emailVerification?.verified || false,
      lastLogin: user.lastLogin?.toISOString(),
      createdAt: user.createdAt.toISOString(),
      settings: {
        notifications: {
          email: user.settings?.notifications?.email ?? true,
          inApp: user.settings?.notifications?.inApp ?? true,
          slack: user.settings?.notifications?.slack ?? false
        },
        theme: user.settings?.theme || 'light',
        dateFormat: user.settings?.dateFormat || 'MM/DD/YYYY',
        timeFormat: user.settings?.timeFormat || '12h'
      }
    };

    return NextResponse.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        user: userProfile
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Get profile API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while fetching profile']
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse<ProfileResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to update profile']
      }, { status: 401 });
    }

    const userId = authResult.user.id;
    const updateData: UpdateProfileRequest = await request.json();

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');

    // Get current user
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'User not found',
        errors: ['User profile not found']
      }, { status: 404 });
    }

    // Prepare update object
    const updateFields: any = {
      updatedAt: new Date()
    };

    // Validate and add basic profile fields
    if (updateData.firstName !== undefined) {
      if (!updateData.firstName.trim()) {
        return NextResponse.json({
          success: false,
          message: 'First name cannot be empty',
          errors: ['First name is required']
        }, { status: 400 });
      }
      updateFields.firstName = updateData.firstName.trim();
    }

    if (updateData.lastName !== undefined) {
      if (!updateData.lastName.trim()) {
        return NextResponse.json({
          success: false,
          message: 'Last name cannot be empty',
          errors: ['Last name is required']
        }, { status: 400 });
      }
      updateFields.lastName = updateData.lastName.trim();
    }

    if (updateData.phone !== undefined) {
      updateFields.phone = updateData.phone.trim();
    }

    if (updateData.timezone !== undefined) {
      updateFields.timezone = updateData.timezone;
    }

    if (updateData.language !== undefined) {
      updateFields.language = updateData.language;
    }

    // Handle settings updates
    if (updateData.settings) {
      const currentSettings = user.settings || {};
      
      if (updateData.settings.notifications) {
        updateFields['settings.notifications'] = {
          ...currentSettings.notifications,
          ...updateData.settings.notifications
        };
      }

      if (updateData.settings.theme) {
        updateFields['settings.theme'] = updateData.settings.theme;
      }

      if (updateData.settings.dateFormat) {
        updateFields['settings.dateFormat'] = updateData.settings.dateFormat;
      }

      if (updateData.settings.timeFormat) {
        updateFields['settings.timeFormat'] = updateData.settings.timeFormat;
      }
    }

    // Handle password change
    let passwordChanged = false;
    if (updateData.newPassword) {
      // Validate current password if changing password
      if (!updateData.currentPassword) {
        return NextResponse.json({
          success: false,
          message: 'Current password is required to change password',
          errors: ['Current password must be provided']
        }, { status: 400 });
      }

      // Verify current password
      const { verifyPassword } = await import('@/lib/auth');
      const isCurrentPasswordValid = await verifyPassword(updateData.currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        return NextResponse.json({
          success: false,
          message: 'Current password is incorrect',
          errors: ['Current password verification failed']
        }, { status: 400 });
      }

      // Validate new password
      if (updateData.newPassword !== updateData.confirmPassword) {
        return NextResponse.json({
          success: false,
          message: 'Password confirmation does not match',
          errors: ['New password and confirmation must match']
        }, { status: 400 });
      }

      const passwordValidation = validatePassword(updateData.newPassword);
      if (!passwordValidation.valid) {
        return NextResponse.json({
          success: false,
          message: 'New password does not meet requirements',
          errors: passwordValidation.errors
        }, { status: 400 });
      }

      // Hash new password
      updateFields.password = await hashPassword(updateData.newPassword);
      updateFields['security.passwordChangedAt'] = new Date();
      passwordChanged = true;
    }

    // Update user profile in database
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Update user profile
        await usersCollection.updateOne(
          { _id: new ObjectId(userId) },
          { $set: updateFields },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: userId,
          organizationId: user.organizationId.toString(),
          action: passwordChanged ? 'user.password_changed' : 'user.profile_updated',
          resourceType: 'user',
          resourceId: userId,
          details: {
            updatedFields: Object.keys(updateFields).filter(key => key !== 'password'),
            passwordChanged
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

    // Get updated user profile
    const updatedUser = await usersCollection.findOne({ _id: new ObjectId(userId) });

    if (!updatedUser) {
      throw new Error('Failed to fetch updated user profile');
    }

    // Format updated user profile
    const userProfile: UserProfile = {
      id: updatedUser._id.toString(),
      email: updatedUser.email,
      firstName: updatedUser.firstName,
      lastName: updatedUser.lastName,
      role: updatedUser.role,
      avatar: updatedUser.avatar,
      phone: updatedUser.phone,
      timezone: updatedUser.timezone,
      language: updatedUser.language || 'en',
      organizationId: updatedUser.organizationId.toString(),
      mfaEnabled: updatedUser.mfaEnabled || false,
      emailVerified: updatedUser.emailVerification?.verified || false,
      lastLogin: updatedUser.lastLogin?.toISOString(),
      createdAt: updatedUser.createdAt.toISOString(),
      settings: {
        notifications: {
          email: updatedUser.settings?.notifications?.email ?? true,
          inApp: updatedUser.settings?.notifications?.inApp ?? true,
          slack: updatedUser.settings?.notifications?.slack ?? false
        },
        theme: updatedUser.settings?.theme || 'light',
        dateFormat: updatedUser.settings?.dateFormat || 'MM/DD/YYYY',
        timeFormat: updatedUser.settings?.timeFormat || '12h'
      }
    };

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: userProfile
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Update profile API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while updating profile']
    }, { status: 500 });
  }
}
