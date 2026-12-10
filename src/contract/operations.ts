// The operations of the copy of the contract, as `just contract` makes them (ARCH-04): what each
// says of who may send it.

/** Who may send an operation: its `x-access`. */
export type OperationAccess = 'public' | 'user' | 'workspace' | 'superadmin';

/** A permission that an operation of the copy names as its `x-permission`. */
export type Permission =
  | 'audit.read'
  | 'files.delete'
  | 'files.read'
  | 'files.upload'
  | 'invitations.cancel'
  | 'invitations.create'
  | 'invitations.read'
  | 'invitations.update'
  | 'members.read'
  | 'members.remove'
  | 'members.update'
  | 'workspace.delete'
  | 'workspace.leave'
  | 'workspace.read'
  | 'workspace.transfer'
  | 'workspace.update';

/** What the copy says of who may send an operation: its `x-access`, and its `x-permission` or `null`. */
export interface Operation {
  readonly access: OperationAccess;
  readonly permission: Permission | null;
}

/** Each operation of the copy, by its method and its path. */
export const operations = {
  'DELETE /v1/superadmin/workspaces/{workspace_id}': {
    access: 'superadmin',
    permission: null,
  },
  'DELETE /v1/users/me': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/avatar': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/files/{file_id}': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/identities/{identity_id}': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/second-factors/totp': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/sessions/current': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/sessions/others': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/users/me/sessions/{session_id}': {
    access: 'user',
    permission: null,
  },
  'DELETE /v1/workspaces/{workspace_id}': {
    access: 'workspace',
    permission: 'workspace.delete',
  },
  'DELETE /v1/workspaces/{workspace_id}/files/{file_id}': {
    access: 'workspace',
    permission: 'files.delete',
  },
  'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}': {
    access: 'workspace',
    permission: 'invitations.cancel',
  },
  'DELETE /v1/workspaces/{workspace_id}/members/{user_id}': {
    access: 'workspace',
    permission: 'members.remove',
  },
  'DELETE /v1/workspaces/{workspace_id}/picture': {
    access: 'workspace',
    permission: 'workspace.update',
  },
  'GET /v1/capabilities': {
    access: 'public',
    permission: null,
  },
  'GET /v1/public/avatars/{avatar_id}': {
    access: 'public',
    permission: null,
  },
  'GET /v1/public/user-files/{file_id}': {
    access: 'public',
    permission: null,
  },
  'GET /v1/public/workspace-files/{file_id}': {
    access: 'public',
    permission: null,
  },
  'GET /v1/public/workspace-pictures/{picture_id}': {
    access: 'public',
    permission: null,
  },
  'GET /v1/superadmin/workspaces': {
    access: 'superadmin',
    permission: null,
  },
  'GET /v1/users/me': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/audit-entries': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/events': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/exports': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/exports/{export_id}': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/exports/{export_id}/content': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/files': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/files/{file_id}': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/files/{file_id}/content': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/identities': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/invitations': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/second-factors': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/sessions': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/sessions/current': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/superadmin': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/telemetry-consent': {
    access: 'user',
    permission: null,
  },
  'GET /v1/users/me/terms': {
    access: 'user',
    permission: null,
  },
  'GET /v1/workspaces': {
    access: 'user',
    permission: null,
  },
  'GET /v1/workspaces/{workspace_id}': {
    access: 'workspace',
    permission: 'workspace.read',
  },
  'GET /v1/workspaces/{workspace_id}/audit-entries': {
    access: 'workspace',
    permission: 'audit.read',
  },
  'GET /v1/workspaces/{workspace_id}/files': {
    access: 'workspace',
    permission: 'files.read',
  },
  'GET /v1/workspaces/{workspace_id}/files/{file_id}': {
    access: 'workspace',
    permission: 'files.read',
  },
  'GET /v1/workspaces/{workspace_id}/files/{file_id}/content': {
    access: 'workspace',
    permission: 'files.read',
  },
  'GET /v1/workspaces/{workspace_id}/invitations': {
    access: 'workspace',
    permission: 'invitations.read',
  },
  'GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}': {
    access: 'workspace',
    permission: 'invitations.read',
  },
  'GET /v1/workspaces/{workspace_id}/members': {
    access: 'workspace',
    permission: 'members.read',
  },
  'GET /v1/workspaces/{workspace_id}/members/{user_id}': {
    access: 'workspace',
    permission: 'members.read',
  },
  'PATCH /v1/users/me': {
    access: 'user',
    permission: null,
  },
  'PATCH /v1/workspaces/{workspace_id}': {
    access: 'workspace',
    permission: 'workspace.update',
  },
  'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}': {
    access: 'workspace',
    permission: 'invitations.update',
  },
  'PATCH /v1/workspaces/{workspace_id}/members/{user_id}': {
    access: 'workspace',
    permission: 'members.update',
  },
  'POST /v1/password-resets': {
    access: 'public',
    permission: null,
  },
  'POST /v1/password-resets/confirm': {
    access: 'public',
    permission: null,
  },
  'POST /v1/sessions': {
    access: 'public',
    permission: null,
  },
  'POST /v1/sessions/provider': {
    access: 'public',
    permission: null,
  },
  'POST /v1/sessions/refresh': {
    access: 'public',
    permission: null,
  },
  'POST /v1/sessions/second-factor': {
    access: 'public',
    permission: null,
  },
  'POST /v1/superadmin/workspaces': {
    access: 'superadmin',
    permission: null,
  },
  'POST /v1/superadmin/workspaces/{workspace_id}/transfer': {
    access: 'superadmin',
    permission: null,
  },
  'POST /v1/users': {
    access: 'public',
    permission: null,
  },
  'POST /v1/users/me/email/change': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/email/change/confirm': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/email/verification': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/email/verification/confirm': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/exports': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/files': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/identities/password': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/identities/provider': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/invitations/{invitation_id}/accept': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/invitations/{invitation_id}/decline': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/password/change': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/second-factors/recovery-codes': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/second-factors/totp/setup': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/second-factors/totp/setup/confirm': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/sessions/current/reauthenticate': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/sessions/current/reauthenticate/provider': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/telemetry/logs': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/telemetry/metrics': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/telemetry/traces': {
    access: 'user',
    permission: null,
  },
  'POST /v1/users/me/terms/accept': {
    access: 'user',
    permission: null,
  },
  'POST /v1/workspaces': {
    access: 'user',
    permission: null,
  },
  'POST /v1/workspaces/{workspace_id}/files': {
    access: 'workspace',
    permission: 'files.upload',
  },
  'POST /v1/workspaces/{workspace_id}/invitations': {
    access: 'workspace',
    permission: 'invitations.create',
  },
  'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend': {
    access: 'workspace',
    permission: 'invitations.create',
  },
  'POST /v1/workspaces/{workspace_id}/leave': {
    access: 'workspace',
    permission: 'workspace.leave',
  },
  'POST /v1/workspaces/{workspace_id}/transfer': {
    access: 'workspace',
    permission: 'workspace.transfer',
  },
  'PUT /v1/users/me/avatar': {
    access: 'user',
    permission: null,
  },
  'PUT /v1/users/me/telemetry-consent': {
    access: 'user',
    permission: null,
  },
  'PUT /v1/workspaces/{workspace_id}/picture': {
    access: 'workspace',
    permission: 'workspace.update',
  },
} as const satisfies Record<string, Operation>;

/** The name of an operation of the copy, as `GET /v1/capabilities`. */
export type OperationName = keyof typeof operations;
