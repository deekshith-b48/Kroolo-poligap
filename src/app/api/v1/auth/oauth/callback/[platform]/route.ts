import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';

/**
 * GET /api/v1/auth/oauth/callback/[platform]
 * Handle OAuth callback from external platforms
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { platform: string } }
) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const error = url.searchParams.get('error');
    const platform = params.platform;

    if (error) {
      console.error(`OAuth error for ${platform}:`, error);
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL}/integrations?error=oauth_denied&platform=${platform}`
      );
    }

    if (!code || !state) {
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL}/integrations?error=missing_params&platform=${platform}`
      );
    }

    const db = await connectToDatabase();

    // Find connector by OAuth state
    const connector = await db.collection('connectors').findOne({
      oauthState: state,
      type: platform,
      status: 'pending_auth'
    });

    if (!connector) {
      console.error('Invalid OAuth state or connector not found:', state);
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL}/integrations?error=invalid_state&platform=${platform}`
      );
    }

    // Exchange authorization code for access token
    const tokenResult = await exchangeCodeForToken(platform, code, connector);
    
    if (!tokenResult.success) {
      console.error('Token exchange failed:', tokenResult.error);
      
      // Update connector status
      await db.collection('connectors').updateOne(
        { _id: connector._id },
        {
          $set: {
            status: 'error',
            lastError: tokenResult.error,
            updatedAt: new Date()
          }
        }
      );

      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL}/integrations?error=token_exchange&platform=${platform}`
      );
    }

    // Get user info from the platform
    const userInfo = await getPlatformUserInfo(platform, tokenResult.tokens.access_token);

    // Update connector with tokens and connection info
    const updateData: any = {
      status: 'connected',
      lastConnected: new Date(),
      lastError: null,
      updatedAt: new Date(),
      
      // Store encrypted tokens
      tokens: {
        access_token: await encryptToken(tokenResult.tokens.access_token),
        refresh_token: tokenResult.tokens.refresh_token ? 
          await encryptToken(tokenResult.tokens.refresh_token) : null,
        expires_at: tokenResult.tokens.expires_in ? 
          new Date(Date.now() + tokenResult.tokens.expires_in * 1000) : null,
        scope: tokenResult.tokens.scope
      },
      
      // Platform user info
      platformUser: {
        id: userInfo.id,
        name: userInfo.name,
        email: userInfo.email,
        avatar: userInfo.avatar
      }
    };

    // Clear OAuth state after successful connection
    updateData.$unset = { oauthState: 1 };

    await db.collection('connectors').updateOne(
      { _id: connector._id },
      { $set: updateData, $unset: updateData.$unset }
    );

    // Start initial sync if enabled
    if (connector.config?.syncFrequency !== 'manual') {
      await scheduleInitialSync(connector._id.toString(), platform);
    }

    // Create success event
    const eventRecord = {
      _id: new ObjectId(),
      orgId: connector.orgId,
      userId: connector.createdBy,
      type: 'connector.connected',
      title: 'Integration Connected',
      description: `${connector.name} (${platform}) successfully connected`,
      entityType: 'connector',
      entityId: connector._id,
      timestamp: new Date(),
      severity: 'info',
      category: 'integration',
      metadata: {
        platform: platform,
        connectorName: connector.name,
        platformUser: userInfo.name || userInfo.email
      },
      isRead: false,
      readBy: [],
      isSystem: true,
      visibility: 'org',
      relatedEvents: []
    };

    await db.collection('events').insertOne(eventRecord);

    // Log the successful connection
    await auditLog({
      orgId: connector.orgId.toString(),
      userId: connector.createdBy.toString(),
      action: 'connector.oauth_connected',
      resourceType: 'connector',
      resourceId: connector._id.toString(),
      details: {
        platform: platform,
        connectorName: connector.name,
        platformUserId: userInfo.id,
        scopes: tokenResult.tokens.scope
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    // Redirect to success page
    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL}/integrations?success=connected&platform=${platform}&connector=${connector._id.toString()}`
    );

  } catch (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL}/integrations?error=callback_error&platform=${params.platform}`
    );
  }
}

/**
 * Exchange authorization code for access token
 */
async function exchangeCodeForToken(
  platform: string,
  code: string,
  connector: any
): Promise<{ success: boolean; tokens?: any; error?: string }> {
  try {
    const config = connector.config;
    const tokenUrls: Record<string, string> = {
      google_drive: 'https://oauth2.googleapis.com/token',
      github: 'https://github.com/login/oauth/access_token',
      confluence: `${config.baseUrl || 'https://auth.atlassian.com'}/oauth/token`,
      slack: 'https://slack.com/api/oauth.v2.access',
      jira: `${config.baseUrl || 'https://auth.atlassian.com'}/oauth/token`
    };

    const tokenParams = {
      client_id: config.clientId,
      client_secret: config.clientSecret.replace('encrypted:', ''), // TODO: Decrypt properly
      code: code,
      grant_type: 'authorization_code'
    };

    if (config.redirectUri) {
      (tokenParams as any).redirect_uri = config.redirectUri;
    }

    const response = await fetch(tokenUrls[platform], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: new URLSearchParams(tokenParams)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Token exchange failed for ${platform}:`, errorText);
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`
      };
    }

    const tokens = await response.json();
    
    if (tokens.error) {
      return {
        success: false,
        error: tokens.error_description || tokens.error
      };
    }

    return {
      success: true,
      tokens: tokens
    };

  } catch (error) {
    console.error('Token exchange error:', error);
    return {
      success: false,
      error: 'Network error during token exchange'
    };
  }
}

/**
 * Get user information from platform
 */
async function getPlatformUserInfo(
  platform: string,
  accessToken: string
): Promise<{ id: string; name?: string; email?: string; avatar?: string }> {
  try {
    const userUrls: Record<string, string> = {
      google_drive: 'https://www.googleapis.com/oauth2/v2/userinfo',
      github: 'https://api.github.com/user',
      confluence: 'https://api.atlassian.com/me',
      slack: 'https://slack.com/api/auth.test',
      jira: 'https://api.atlassian.com/me'
    };

    const response = await fetch(userUrls[platform], {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      console.error(`Failed to get user info for ${platform}:`, response.status);
      return { id: 'unknown', name: 'Unknown User' };
    }

    const userData = await response.json();
    
    // Platform-specific user data mapping
    switch (platform) {
      case 'google_drive':
        return {
          id: userData.id,
          name: userData.name,
          email: userData.email,
          avatar: userData.picture
        };
      
      case 'github':
        return {
          id: userData.id.toString(),
          name: userData.name || userData.login,
          email: userData.email,
          avatar: userData.avatar_url
        };
      
      case 'slack':
        return {
          id: userData.user_id,
          name: userData.user,
          email: undefined, // Slack doesn't provide email in auth.test
          avatar: undefined
        };
      
      case 'confluence':
      case 'jira':
        return {
          id: userData.account_id,
          name: userData.name,
          email: userData.email,
          avatar: userData.picture
        };
      
      default:
        return {
          id: userData.id || 'unknown',
          name: userData.name || 'Unknown User',
          email: userData.email,
          avatar: userData.avatar_url || userData.picture
        };
    }

  } catch (error) {
    console.error('Get user info error:', error);
    return { id: 'unknown', name: 'Unknown User' };
  }
}

/**
 * Encrypt token for storage
 */
async function encryptToken(token: string): Promise<string> {
  // TODO: Implement proper encryption
  // For now, just base64 encode
  return `encrypted:${Buffer.from(token).toString('base64')}`;
}

/**
 * Schedule initial sync for newly connected connector
 */
async function scheduleInitialSync(connectorId: string, platform: string): Promise<void> {
  try {
    // TODO: Implement job queue integration (e.g., Bull, Agenda)
    // For now, just log the intent
    console.log(`Scheduling initial sync for connector ${connectorId} (${platform})`);
    
    // In a real implementation, this would:
    // 1. Add job to background queue
    // 2. Start document discovery and indexing
    // 3. Set up webhook subscriptions
    // 4. Update sync statistics
    
  } catch (error) {
    console.error('Failed to schedule initial sync:', error);
  }
}
