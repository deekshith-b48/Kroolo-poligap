/**
 * Role-Based Access Control (RBAC) + Document-level ACLs
 * Implements fine-grained access control for compliance requirements
 */

import { connectToDatabase } from '../mongodb';
import { ObjectId } from 'mongodb';
import { auditDataAccess } from '../audit';

// System-wide roles
export enum SystemRole {
  SUPER_ADMIN = 'super_admin',
  SYSTEM = 'system'
}

// Organization roles
export enum OrgRole {
  ADMIN = 'admin',
  COMPLIANCE_MANAGER = 'compliance_manager',
  ANALYST = 'analyst',
  VIEWER = 'viewer',
  AUDITOR = 'auditor'
}

// Permissions
export enum Permission {
  // Document permissions
  DOCUMENT_READ = 'document:read',
  DOCUMENT_WRITE = 'document:write',
  DOCUMENT_DELETE = 'document:delete',
  DOCUMENT_EXPORT = 'document:export',
  DOCUMENT_ANALYZE = 'document:analyze',
  
  // Analysis permissions
  ANALYSIS_READ = 'analysis:read',
  ANALYSIS_CREATE = 'analysis:create',
  ANALYSIS_EXPORT = 'analysis:export',
  
  // Action permissions
  ACTION_READ = 'action:read',
  ACTION_CREATE = 'action:create',
  ACTION_ASSIGN = 'action:assign',
  ACTION_COMPLETE = 'action:complete',
  
  // Integration permissions
  INTEGRATION_READ = 'integration:read',
  INTEGRATION_MANAGE = 'integration:manage',
  INTEGRATION_CREATE = 'integration:create',
  
  // User management
  USER_READ = 'user:read',
  USER_INVITE = 'user:invite',
  USER_MANAGE = 'user:manage',
  
  // Organization management
  ORG_READ = 'org:read',
  ORG_MANAGE = 'org:manage',
  ORG_BILLING = 'org:billing',
  
  // Audit and compliance
  AUDIT_READ = 'audit:read',
  AUDIT_EXPORT = 'audit:export',
  COMPLIANCE_MANAGE = 'compliance:manage',
  
  // Reports
  REPORT_READ = 'report:read',
  REPORT_CREATE = 'report:create',
  REPORT_EXPORT = 'report:export'
}

// Role-permission mapping
const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  [OrgRole.ADMIN]: [
    Permission.DOCUMENT_READ, Permission.DOCUMENT_WRITE, Permission.DOCUMENT_DELETE,
    Permission.DOCUMENT_EXPORT, Permission.DOCUMENT_ANALYZE,
    Permission.ANALYSIS_READ, Permission.ANALYSIS_CREATE, Permission.ANALYSIS_EXPORT,
    Permission.ACTION_READ, Permission.ACTION_CREATE, Permission.ACTION_ASSIGN, Permission.ACTION_COMPLETE,
    Permission.INTEGRATION_READ, Permission.INTEGRATION_MANAGE, Permission.INTEGRATION_CREATE,
    Permission.USER_READ, Permission.USER_INVITE, Permission.USER_MANAGE,
    Permission.ORG_READ, Permission.ORG_MANAGE, Permission.ORG_BILLING,
    Permission.AUDIT_READ, Permission.AUDIT_EXPORT,
    Permission.COMPLIANCE_MANAGE,
    Permission.REPORT_READ, Permission.REPORT_CREATE, Permission.REPORT_EXPORT
  ],
  
  [OrgRole.COMPLIANCE_MANAGER]: [
    Permission.DOCUMENT_READ, Permission.DOCUMENT_WRITE, Permission.DOCUMENT_EXPORT,
    Permission.DOCUMENT_ANALYZE,
    Permission.ANALYSIS_READ, Permission.ANALYSIS_CREATE, Permission.ANALYSIS_EXPORT,
    Permission.ACTION_READ, Permission.ACTION_CREATE, Permission.ACTION_ASSIGN, Permission.ACTION_COMPLETE,
    Permission.INTEGRATION_READ,
    Permission.USER_READ,
    Permission.ORG_READ,
    Permission.AUDIT_READ,
    Permission.COMPLIANCE_MANAGE,
    Permission.REPORT_READ, Permission.REPORT_CREATE, Permission.REPORT_EXPORT
  ],
  
  [OrgRole.ANALYST]: [
    Permission.DOCUMENT_READ, Permission.DOCUMENT_ANALYZE,
    Permission.ANALYSIS_READ, Permission.ANALYSIS_CREATE,
    Permission.ACTION_READ, Permission.ACTION_CREATE,
    Permission.INTEGRATION_READ,
    Permission.USER_READ,
    Permission.ORG_READ,
    Permission.REPORT_READ, Permission.REPORT_CREATE
  ],
  
  [OrgRole.VIEWER]: [
    Permission.DOCUMENT_READ,
    Permission.ANALYSIS_READ,
    Permission.ACTION_READ,
    Permission.USER_READ,
    Permission.ORG_READ,
    Permission.REPORT_READ
  ],
  
  [OrgRole.AUDITOR]: [
    Permission.DOCUMENT_READ, Permission.DOCUMENT_EXPORT,
    Permission.ANALYSIS_READ, Permission.ANALYSIS_EXPORT,
    Permission.ACTION_READ,
    Permission.USER_READ,
    Permission.ORG_READ,
    Permission.AUDIT_READ, Permission.AUDIT_EXPORT,
    Permission.REPORT_READ, Permission.REPORT_EXPORT
  ]
};

// Document-level ACL entry
export interface DocumentACL {
  userId?: ObjectId;
  roleId?: string;
  permissions: Permission[];
  grantedBy: ObjectId;
  grantedAt: Date;
  expiresAt?: Date;
}

// Access check result
export interface AccessCheckResult {
  allowed: boolean;
  reason?: string;
  requiredPermissions?: Permission[];
  grantedPermissions?: Permission[];
}

/**
 * Check if user has permission for an action
 */
export async function checkPermission(
  userId: string,
  orgId: string,
  permission: Permission,
  resourceId?: string,
  resourceType?: string
): Promise<AccessCheckResult> {
  try {
    const db = await connectToDatabase();
    
    // Get user with roles
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });
    
    if (!user) {
      return {
        allowed: false,
        reason: 'User not found or not member of organization'
      };
    }
    
    if (!user.active) {
      return {
        allowed: false,
        reason: 'User account is inactive'
      };
    }
    
    // Get user's role-based permissions
    const rolePermissions = getUserRolePermissions(user.roles || []);
    
    // Check role-based permission
    if (rolePermissions.includes(permission)) {
      // Audit data access for sensitive operations
      if (resourceId && resourceType && shouldAuditAccess(permission)) {
        await auditDataAccess({
          orgId: orgId,
          userId: userId,
          dataType: resourceType as any,
          resourceId: resourceId,
          accessType: getAccessTypeFromPermission(permission),
          ipAddress: 'system', // Will be overridden by actual request
          userAgent: 'rbac-check'
        });
      }
      
      return {
        allowed: true,
        grantedPermissions: rolePermissions
      };
    }
    
    // Check document-level ACL if resourceId provided
    if (resourceId && resourceType === 'document') {
      const documentACLResult = await checkDocumentACL(userId, resourceId, permission);
      if (documentACLResult.allowed) {
        return documentACLResult;
      }
    }
    
    return {
      allowed: false,
      reason: 'Insufficient permissions',
      requiredPermissions: [permission],
      grantedPermissions: rolePermissions
    };
    
  } catch (error) {
    console.error('Permission check failed:', error);
    return {
      allowed: false,
      reason: 'Permission check error'
    };
  }
}

/**
 * Check multiple permissions at once
 */
export async function checkPermissions(
  userId: string,
  orgId: string,
  permissions: Permission[],
  resourceId?: string,
  resourceType?: string
): Promise<AccessCheckResult> {
  const results = await Promise.all(
    permissions.map(permission => 
      checkPermission(userId, orgId, permission, resourceId, resourceType)
    )
  );
  
  const deniedPermissions = permissions.filter((_, index) => !results[index].allowed);
  
  if (deniedPermissions.length === 0) {
    return {
      allowed: true,
      grantedPermissions: permissions
    };
  }
  
  return {
    allowed: false,
    reason: `Missing permissions: ${deniedPermissions.join(', ')}`,
    requiredPermissions: deniedPermissions,
    grantedPermissions: permissions.filter((_, index) => results[index].allowed)
  };
}

/**
 * Get permissions for user roles
 */
function getUserRolePermissions(roles: string[]): Permission[] {
  const permissions = new Set<Permission>();
  
  for (const role of roles) {
    const rolePerms = ROLE_PERMISSIONS[role] || [];
    rolePerms.forEach(perm => permissions.add(perm));
  }
  
  return Array.from(permissions);
}

/**
 * Check document-level ACL
 */
async function checkDocumentACL(
  userId: string,
  documentId: string,
  permission: Permission
): Promise<AccessCheckResult> {
  try {
    const db = await connectToDatabase();
    
    // Get document with ACL
    const document = await db.collection('documents').findOne({
      _id: new ObjectId(documentId)
    });
    
    if (!document || !document.acl) {
      return {
        allowed: false,
        reason: 'Document not found or no ACL defined'
      };
    }
    
    // Check user-specific ACL entries
    for (const aclEntry of document.acl) {
      if (aclEntry.userId && aclEntry.userId.toString() === userId) {
        // Check if ACL entry is still valid
        if (aclEntry.expiresAt && aclEntry.expiresAt < new Date()) {
          continue;
        }
        
        if (aclEntry.permissions.includes(permission)) {
          return {
            allowed: true,
            grantedPermissions: aclEntry.permissions
          };
        }
      }
    }
    
    return {
      allowed: false,
      reason: 'Document ACL denies access'
    };
    
  } catch (error) {
    console.error('Document ACL check failed:', error);
    return {
      allowed: false,
      reason: 'ACL check error'
    };
  }
}

/**
 * Grant document-level permissions
 */
export async function grantDocumentPermission(
  documentId: string,
  grantedBy: string,
  grantTo: {
    userId?: string;
    roleId?: string;
  },
  permissions: Permission[],
  expiresAt?: Date
): Promise<boolean> {
  try {
    const db = await connectToDatabase();
    
    const aclEntry: DocumentACL = {
      userId: grantTo.userId ? new ObjectId(grantTo.userId) : undefined,
      roleId: grantTo.roleId,
      permissions,
      grantedBy: new ObjectId(grantedBy),
      grantedAt: new Date(),
      expiresAt
    };
    
    await db.collection('documents').updateOne(
      { _id: new ObjectId(documentId) },
      { 
        $push: { acl: aclEntry as any },
        $set: { updatedAt: new Date() }
      }
    );
    
    return true;
    
  } catch (error) {
    console.error('Failed to grant document permission:', error);
    return false;
  }
}

/**
 * Revoke document-level permissions
 */
export async function revokeDocumentPermission(
  documentId: string,
  revokedBy: string,
  revokeFrom: {
    userId?: string;
    roleId?: string;
  }
): Promise<boolean> {
  try {
    const db = await connectToDatabase();
    
    const filter: any = { _id: new ObjectId(documentId) };
    const update: any = {
      $pull: {
        acl: {}
      },
      $set: { updatedAt: new Date() }
    };
    
    if (revokeFrom.userId) {
      update.$pull.acl.userId = new ObjectId(revokeFrom.userId);
    }
    
    if (revokeFrom.roleId) {
      update.$pull.acl.roleId = revokeFrom.roleId;
    }
    
    await db.collection('documents').updateOne(filter, update);
    
    return true;
    
  } catch (error) {
    console.error('Failed to revoke document permission:', error);
    return false;
  }
}

/**
 * Filter documents based on user permissions
 */
export async function filterDocumentsByPermission(
  userId: string,
  orgId: string,
  documentIds: string[],
  permission: Permission
): Promise<string[]> {
  const allowedDocuments: string[] = [];
  
  // Check each document (could be optimized with bulk operations)
  for (const docId of documentIds) {
    const accessResult = await checkPermission(userId, orgId, permission, docId, 'document');
    if (accessResult.allowed) {
      allowedDocuments.push(docId);
    }
  }
  
  return allowedDocuments;
}

/**
 * Get user's effective permissions
 */
export async function getUserPermissions(
  userId: string,
  orgId: string
): Promise<{
  rolePermissions: Permission[];
  documentPermissions: Array<{
    documentId: string;
    permissions: Permission[];
  }>;
}> {
  try {
    const db = await connectToDatabase();
    
    // Get user roles
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });
    
    const rolePermissions = getUserRolePermissions(user?.roles || []);
    
    // Get document-specific permissions
    const documentsWithACL = await db.collection('documents').find({
      orgId: new ObjectId(orgId),
      'acl.userId': new ObjectId(userId)
    }).toArray();
    
    const documentPermissions = documentsWithACL.map(doc => ({
      documentId: doc._id.toString(),
      permissions: doc.acl
        .filter((acl: DocumentACL) => 
          acl.userId?.toString() === userId &&
          (!acl.expiresAt || acl.expiresAt > new Date())
        )
        .flatMap((acl: DocumentACL) => acl.permissions)
    }));
    
    return {
      rolePermissions,
      documentPermissions
    };
    
  } catch (error) {
    console.error('Failed to get user permissions:', error);
    return {
      rolePermissions: [],
      documentPermissions: []
    };
  }
}

/**
 * Check if access should be audited
 */
function shouldAuditAccess(permission: Permission): boolean {
  const auditablePermissions = [
    Permission.DOCUMENT_EXPORT,
    Permission.ANALYSIS_EXPORT,
    Permission.AUDIT_READ,
    Permission.AUDIT_EXPORT,
    Permission.REPORT_EXPORT
  ];
  
  return auditablePermissions.includes(permission);
}

/**
 * Get access type from permission for audit logging
 */
function getAccessTypeFromPermission(permission: Permission): 'read' | 'export' | 'search' | 'download' {
  if (permission.includes('export')) return 'export';
  if (permission.includes('read')) return 'read';
  return 'read';
}

/**
 * Middleware function for API route protection
 */
export function requirePermission(permission: Permission, resourceType?: string) {
  return async (userId: string, orgId: string, resourceId?: string): Promise<AccessCheckResult> => {
    return checkPermission(userId, orgId, permission, resourceId, resourceType);
  };
}

/**
 * Middleware function for multiple permission check
 */
export function requirePermissions(permissions: Permission[], resourceType?: string) {
  return async (userId: string, orgId: string, resourceId?: string): Promise<AccessCheckResult> => {
    return checkPermissions(userId, orgId, permissions, resourceId, resourceType);
  };
}

/**
 * Create a new role (for organization-specific roles)
 */
export async function createCustomRole(
  orgId: string,
  roleName: string,
  permissions: Permission[],
  createdBy: string
): Promise<string> {
  try {
    const db = await connectToDatabase();
    
    const roleId = new ObjectId();
    const customRole = {
      _id: roleId,
      orgId: new ObjectId(orgId),
      name: roleName,
      permissions: permissions,
      isCustom: true,
      createdBy: new ObjectId(createdBy),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    await db.collection('custom_roles').insertOne(customRole);
    
    return roleId.toString();
    
  } catch (error) {
    console.error('Failed to create custom role:', error);
    throw new Error('Failed to create custom role');
  }
}

/**
 * Assign role to user
 */
export async function assignRoleToUser(
  userId: string,
  orgId: string,
  role: string,
  assignedBy: string
): Promise<boolean> {
  try {
    const db = await connectToDatabase();
    
    // Add role to user if not already present
    await db.collection('users').updateOne(
      { 
        _id: new ObjectId(userId),
        orgId: new ObjectId(orgId)
      },
      {
        $addToSet: { roles: role },
        $set: { updatedAt: new Date() }
      }
    );
    
    return true;
    
  } catch (error) {
    console.error('Failed to assign role:', error);
    return false;
  }
}

/**
 * Remove role from user
 */
export async function removeRoleFromUser(
  userId: string,
  orgId: string,
  role: string,
  removedBy: string
): Promise<boolean> {
  try {
    const db = await connectToDatabase();
    
    await db.collection('users').updateOne(
      { 
        _id: new ObjectId(userId),
        orgId: new ObjectId(orgId)
      },
      {
        $pull: { roles: role } as any,
        $set: { updatedAt: new Date() }
      }
    );
    
    return true;
    
  } catch (error) {
    console.error('Failed to remove role:', error);
    return false;
  }
}
