// The requests that the window sends through the shell, and the answers to them that are no problem,
// as `just contract` makes them (ARCH-04): each operation of the copy whose request's body, where it
// takes one, is JSON or the bytes of a file, and whose answers that are no problem have no body or one
// of JSON, and each that gives a signed-in person the bytes of a file, whose request alone is here. An
// answer is what the shell gives the window: the operation, the status, the body, which is `null`
// where the answer has none, and the `etag` of its header `ETag`, where the copy documents that header
// for the answer and the answer carries one.

import type * as schemas from './schemas.ts';

/** The parameters of the path of `DELETE /v1/superadmin/workspaces/{workspace_id}`. */
export interface DeleteV1SuperadminWorkspacesWorkspaceIdPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `DELETE /v1/superadmin/workspaces/{workspace_id}`. */
export interface DeleteV1SuperadminWorkspacesWorkspaceId {
  operation: 'DELETE /v1/superadmin/workspaces/{workspace_id}';
  path: DeleteV1SuperadminWorkspacesWorkspaceIdPath;
}

/** The answer of 204 to `DELETE /v1/superadmin/workspaces/{workspace_id}`. */
export interface DeleteV1SuperadminWorkspacesWorkspaceId204 {
  operation: 'DELETE /v1/superadmin/workspaces/{workspace_id}';
  status: 204;
  body: null;
}

/** A request of `DELETE /v1/users/me`. */
export interface DeleteV1UsersMe {
  operation: 'DELETE /v1/users/me';
}

/** The answer of 204 to `DELETE /v1/users/me`. */
export interface DeleteV1UsersMe204 {
  operation: 'DELETE /v1/users/me';
  status: 204;
  body: null;
}

/** A request of `DELETE /v1/users/me/avatar`. */
export interface DeleteV1UsersMeAvatar {
  operation: 'DELETE /v1/users/me/avatar';
  if_match?: string;
}

/** The answer of 204 to `DELETE /v1/users/me/avatar`. */
export interface DeleteV1UsersMeAvatar204 {
  operation: 'DELETE /v1/users/me/avatar';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/users/me/files/{file_id}`. */
export interface DeleteV1UsersMeFilesFileIdPath {
  file_id: string;
}

/** A request of `DELETE /v1/users/me/files/{file_id}`. */
export interface DeleteV1UsersMeFilesFileId {
  operation: 'DELETE /v1/users/me/files/{file_id}';
  path: DeleteV1UsersMeFilesFileIdPath;
}

/** The answer of 204 to `DELETE /v1/users/me/files/{file_id}`. */
export interface DeleteV1UsersMeFilesFileId204 {
  operation: 'DELETE /v1/users/me/files/{file_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/users/me/identities/{identity_id}`. */
export interface DeleteV1UsersMeIdentitiesIdentityIdPath {
  identity_id: string;
}

/** A request of `DELETE /v1/users/me/identities/{identity_id}`. */
export interface DeleteV1UsersMeIdentitiesIdentityId {
  operation: 'DELETE /v1/users/me/identities/{identity_id}';
  path: DeleteV1UsersMeIdentitiesIdentityIdPath;
}

/** The answer of 204 to `DELETE /v1/users/me/identities/{identity_id}`. */
export interface DeleteV1UsersMeIdentitiesIdentityId204 {
  operation: 'DELETE /v1/users/me/identities/{identity_id}';
  status: 204;
  body: null;
}

/** A request of `DELETE /v1/users/me/second-factors/totp`. */
export interface DeleteV1UsersMeSecondFactorsTotp {
  operation: 'DELETE /v1/users/me/second-factors/totp';
}

/** The answer of 204 to `DELETE /v1/users/me/second-factors/totp`. */
export interface DeleteV1UsersMeSecondFactorsTotp204 {
  operation: 'DELETE /v1/users/me/second-factors/totp';
  status: 204;
  body: null;
}

/** A request of `DELETE /v1/users/me/sessions/current`. */
export interface DeleteV1UsersMeSessionsCurrent {
  operation: 'DELETE /v1/users/me/sessions/current';
}

/** The answer of 204 to `DELETE /v1/users/me/sessions/current`. */
export interface DeleteV1UsersMeSessionsCurrent204 {
  operation: 'DELETE /v1/users/me/sessions/current';
  status: 204;
  body: null;
}

/** A request of `DELETE /v1/users/me/sessions/others`. */
export interface DeleteV1UsersMeSessionsOthers {
  operation: 'DELETE /v1/users/me/sessions/others';
}

/** The answer of 204 to `DELETE /v1/users/me/sessions/others`. */
export interface DeleteV1UsersMeSessionsOthers204 {
  operation: 'DELETE /v1/users/me/sessions/others';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/users/me/sessions/{session_id}`. */
export interface DeleteV1UsersMeSessionsSessionIdPath {
  session_id: string;
}

/** A request of `DELETE /v1/users/me/sessions/{session_id}`. */
export interface DeleteV1UsersMeSessionsSessionId {
  operation: 'DELETE /v1/users/me/sessions/{session_id}';
  path: DeleteV1UsersMeSessionsSessionIdPath;
}

/** The answer of 204 to `DELETE /v1/users/me/sessions/{session_id}`. */
export interface DeleteV1UsersMeSessionsSessionId204 {
  operation: 'DELETE /v1/users/me/sessions/{session_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/workspaces/{workspace_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `DELETE /v1/workspaces/{workspace_id}`. */
export interface DeleteV1WorkspacesWorkspaceId {
  operation: 'DELETE /v1/workspaces/{workspace_id}';
  path: DeleteV1WorkspacesWorkspaceIdPath;
}

/** The answer of 204 to `DELETE /v1/workspaces/{workspace_id}`. */
export interface DeleteV1WorkspacesWorkspaceId204 {
  operation: 'DELETE /v1/workspaces/{workspace_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdFilesFileIdPath {
  workspace_id: schemas.WorkspaceId;
  file_id: string;
}

/** A request of `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdFilesFileId {
  operation: 'DELETE /v1/workspaces/{workspace_id}/files/{file_id}';
  path: DeleteV1WorkspacesWorkspaceIdFilesFileIdPath;
}

/** The answer of 204 to `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdFilesFileId204 {
  operation: 'DELETE /v1/workspaces/{workspace_id}/files/{file_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
  workspace_id: schemas.WorkspaceId;
  invitation_id: string;
}

/** A request of `DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdInvitationsInvitationId {
  operation: 'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  path: DeleteV1WorkspacesWorkspaceIdInvitationsInvitationIdPath;
}

/** The answer of 204 to `DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdInvitationsInvitationId204 {
  operation: 'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdMembersUserIdPath {
  workspace_id: schemas.WorkspaceId;
  user_id: schemas.UserId;
}

/** A request of `DELETE /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdMembersUserId {
  operation: 'DELETE /v1/workspaces/{workspace_id}/members/{user_id}';
  path: DeleteV1WorkspacesWorkspaceIdMembersUserIdPath;
}

/** The answer of 204 to `DELETE /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface DeleteV1WorkspacesWorkspaceIdMembersUserId204 {
  operation: 'DELETE /v1/workspaces/{workspace_id}/members/{user_id}';
  status: 204;
  body: null;
}

/** The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/picture`. */
export interface DeleteV1WorkspacesWorkspaceIdPicturePath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `DELETE /v1/workspaces/{workspace_id}/picture`. */
export interface DeleteV1WorkspacesWorkspaceIdPicture {
  operation: 'DELETE /v1/workspaces/{workspace_id}/picture';
  path: DeleteV1WorkspacesWorkspaceIdPicturePath;
  if_match?: string;
}

/** The answer of 204 to `DELETE /v1/workspaces/{workspace_id}/picture`. */
export interface DeleteV1WorkspacesWorkspaceIdPicture204 {
  operation: 'DELETE /v1/workspaces/{workspace_id}/picture';
  status: 204;
  body: null;
}

/** A request of `GET /v1/capabilities`. */
export interface GetV1Capabilities {
  operation: 'GET /v1/capabilities';
}

/** The answer of 200 to `GET /v1/capabilities`. */
export interface GetV1Capabilities200 {
  operation: 'GET /v1/capabilities';
  status: 200;
  body: schemas.Capabilities;
}

/** The parameters of the query of `GET /v1/superadmin/workspaces`. */
export interface GetV1SuperadminWorkspacesQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/superadmin/workspaces`. */
export interface GetV1SuperadminWorkspaces {
  operation: 'GET /v1/superadmin/workspaces';
  query?: GetV1SuperadminWorkspacesQuery;
}

/** The answer of 200 to `GET /v1/superadmin/workspaces`. */
export interface GetV1SuperadminWorkspaces200 {
  operation: 'GET /v1/superadmin/workspaces';
  status: 200;
  body: schemas.List<schemas.WorkspaceOverview>;
}

/** A request of `GET /v1/users/me`. */
export interface GetV1UsersMe {
  operation: 'GET /v1/users/me';
}

/** The answer of 200 to `GET /v1/users/me`. */
export interface GetV1UsersMe200 {
  operation: 'GET /v1/users/me';
  status: 200;
  body: schemas.Profile;
  etag?: string;
}

/** The parameters of the query of `GET /v1/users/me/audit-entries`. */
export interface GetV1UsersMeAuditEntriesQuery {
  limit?: number;
  cursor?: string;
  action?: string[];
  resource_type?: string[];
  resource_id?: string[];
  actor_user_id?: string[];
  target_user_id?: string[];
  from?: string;
  to?: string;
}

/** A request of `GET /v1/users/me/audit-entries`. */
export interface GetV1UsersMeAuditEntries {
  operation: 'GET /v1/users/me/audit-entries';
  query?: GetV1UsersMeAuditEntriesQuery;
}

/** The answer of 200 to `GET /v1/users/me/audit-entries`. */
export interface GetV1UsersMeAuditEntries200 {
  operation: 'GET /v1/users/me/audit-entries';
  status: 200;
  body: schemas.List<schemas.LoggedEntry>;
}

/** The parameters of the query of `GET /v1/users/me/exports`. */
export interface GetV1UsersMeExportsQuery {
  limit?: number;
  cursor?: string;
}

/** A request of `GET /v1/users/me/exports`. */
export interface GetV1UsersMeExports {
  operation: 'GET /v1/users/me/exports';
  query?: GetV1UsersMeExportsQuery;
}

/** The answer of 200 to `GET /v1/users/me/exports`. */
export interface GetV1UsersMeExports200 {
  operation: 'GET /v1/users/me/exports';
  status: 200;
  body: schemas.List<schemas.Export>;
}

/** The parameters of the path of `GET /v1/users/me/exports/{export_id}`. */
export interface GetV1UsersMeExportsExportIdPath {
  export_id: string;
}

/** A request of `GET /v1/users/me/exports/{export_id}`. */
export interface GetV1UsersMeExportsExportId {
  operation: 'GET /v1/users/me/exports/{export_id}';
  path: GetV1UsersMeExportsExportIdPath;
}

/** The answer of 200 to `GET /v1/users/me/exports/{export_id}`. */
export interface GetV1UsersMeExportsExportId200 {
  operation: 'GET /v1/users/me/exports/{export_id}';
  status: 200;
  body: schemas.Export;
}

/** The parameters of the path of `GET /v1/users/me/exports/{export_id}/content`. */
export interface GetV1UsersMeExportsExportIdContentPath {
  export_id: string;
}

/** A request of `GET /v1/users/me/exports/{export_id}/content`. */
export interface GetV1UsersMeExportsExportIdContent {
  operation: 'GET /v1/users/me/exports/{export_id}/content';
  path: GetV1UsersMeExportsExportIdContentPath;
}

/** The parameters of the query of `GET /v1/users/me/files`. */
export interface GetV1UsersMeFilesQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/users/me/files`. */
export interface GetV1UsersMeFiles {
  operation: 'GET /v1/users/me/files';
  query?: GetV1UsersMeFilesQuery;
}

/** The answer of 200 to `GET /v1/users/me/files`. */
export interface GetV1UsersMeFiles200 {
  operation: 'GET /v1/users/me/files';
  status: 200;
  body: schemas.List<schemas.UserFile>;
}

/** The parameters of the path of `GET /v1/users/me/files/{file_id}`. */
export interface GetV1UsersMeFilesFileIdPath {
  file_id: string;
}

/** A request of `GET /v1/users/me/files/{file_id}`. */
export interface GetV1UsersMeFilesFileId {
  operation: 'GET /v1/users/me/files/{file_id}';
  path: GetV1UsersMeFilesFileIdPath;
}

/** The answer of 200 to `GET /v1/users/me/files/{file_id}`. */
export interface GetV1UsersMeFilesFileId200 {
  operation: 'GET /v1/users/me/files/{file_id}';
  status: 200;
  body: schemas.UserFile;
}

/** The parameters of the path of `GET /v1/users/me/files/{file_id}/content`. */
export interface GetV1UsersMeFilesFileIdContentPath {
  file_id: string;
}

/** A request of `GET /v1/users/me/files/{file_id}/content`. */
export interface GetV1UsersMeFilesFileIdContent {
  operation: 'GET /v1/users/me/files/{file_id}/content';
  path: GetV1UsersMeFilesFileIdContentPath;
}

/** A request of `GET /v1/users/me/identities`. */
export interface GetV1UsersMeIdentities {
  operation: 'GET /v1/users/me/identities';
}

/** The answer of 200 to `GET /v1/users/me/identities`. */
export interface GetV1UsersMeIdentities200 {
  operation: 'GET /v1/users/me/identities';
  status: 200;
  body: schemas.Identities;
}

/** The parameters of the query of `GET /v1/users/me/invitations`. */
export interface GetV1UsersMeInvitationsQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/users/me/invitations`. */
export interface GetV1UsersMeInvitations {
  operation: 'GET /v1/users/me/invitations';
  query?: GetV1UsersMeInvitationsQuery;
}

/** The answer of 200 to `GET /v1/users/me/invitations`. */
export interface GetV1UsersMeInvitations200 {
  operation: 'GET /v1/users/me/invitations';
  status: 200;
  body: schemas.List<schemas.ReceivedInvitation>;
}

/** A request of `GET /v1/users/me/second-factors`. */
export interface GetV1UsersMeSecondFactors {
  operation: 'GET /v1/users/me/second-factors';
}

/** The answer of 200 to `GET /v1/users/me/second-factors`. */
export interface GetV1UsersMeSecondFactors200 {
  operation: 'GET /v1/users/me/second-factors';
  status: 200;
  body: schemas.SecondFactorsResponse;
}

/** The parameters of the query of `GET /v1/users/me/sessions`. */
export interface GetV1UsersMeSessionsQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/users/me/sessions`. */
export interface GetV1UsersMeSessions {
  operation: 'GET /v1/users/me/sessions';
  query?: GetV1UsersMeSessionsQuery;
}

/** The answer of 200 to `GET /v1/users/me/sessions`. */
export interface GetV1UsersMeSessions200 {
  operation: 'GET /v1/users/me/sessions';
  status: 200;
  body: schemas.List<schemas.SessionItem>;
}

/** A request of `GET /v1/users/me/sessions/current`. */
export interface GetV1UsersMeSessionsCurrent {
  operation: 'GET /v1/users/me/sessions/current';
}

/** The answer of 200 to `GET /v1/users/me/sessions/current`. */
export interface GetV1UsersMeSessionsCurrent200 {
  operation: 'GET /v1/users/me/sessions/current';
  status: 200;
  body: schemas.Session;
}

/** A request of `GET /v1/users/me/superadmin`. */
export interface GetV1UsersMeSuperadmin {
  operation: 'GET /v1/users/me/superadmin';
}

/** The answer of 200 to `GET /v1/users/me/superadmin`. */
export interface GetV1UsersMeSuperadmin200 {
  operation: 'GET /v1/users/me/superadmin';
  status: 200;
  body: schemas.SuperadminStanding;
}

/** A request of `GET /v1/users/me/telemetry-consent`. */
export interface GetV1UsersMeTelemetryConsent {
  operation: 'GET /v1/users/me/telemetry-consent';
}

/** The answer of 200 to `GET /v1/users/me/telemetry-consent`. */
export interface GetV1UsersMeTelemetryConsent200 {
  operation: 'GET /v1/users/me/telemetry-consent';
  status: 200;
  body: schemas.TelemetryConsent;
  etag?: string;
}

/** A request of `GET /v1/users/me/terms`. */
export interface GetV1UsersMeTerms {
  operation: 'GET /v1/users/me/terms';
}

/** The answer of 200 to `GET /v1/users/me/terms`. */
export interface GetV1UsersMeTerms200 {
  operation: 'GET /v1/users/me/terms';
  status: 200;
  body: schemas.UserTerms;
}

/** The parameters of the query of `GET /v1/workspaces`. */
export interface GetV1WorkspacesQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/workspaces`. */
export interface GetV1Workspaces {
  operation: 'GET /v1/workspaces';
  query?: GetV1WorkspacesQuery;
}

/** The answer of 200 to `GET /v1/workspaces`. */
export interface GetV1Workspaces200 {
  operation: 'GET /v1/workspaces';
  status: 200;
  body: schemas.List<schemas.WorkspaceItem>;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}`. */
export interface GetV1WorkspacesWorkspaceIdPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `GET /v1/workspaces/{workspace_id}`. */
export interface GetV1WorkspacesWorkspaceId {
  operation: 'GET /v1/workspaces/{workspace_id}';
  path: GetV1WorkspacesWorkspaceIdPath;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}`. */
export interface GetV1WorkspacesWorkspaceId200 {
  operation: 'GET /v1/workspaces/{workspace_id}';
  status: 200;
  body: schemas.Workspace;
  etag?: string;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/audit-entries`. */
export interface GetV1WorkspacesWorkspaceIdAuditEntriesPath {
  workspace_id: schemas.WorkspaceId;
}

/** The parameters of the query of `GET /v1/workspaces/{workspace_id}/audit-entries`. */
export interface GetV1WorkspacesWorkspaceIdAuditEntriesQuery {
  limit?: number;
  cursor?: string;
  action?: string[];
  resource_type?: string[];
  resource_id?: string[];
  actor_user_id?: string[];
  target_user_id?: string[];
  from?: string;
  to?: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/audit-entries`. */
export interface GetV1WorkspacesWorkspaceIdAuditEntries {
  operation: 'GET /v1/workspaces/{workspace_id}/audit-entries';
  path: GetV1WorkspacesWorkspaceIdAuditEntriesPath;
  query?: GetV1WorkspacesWorkspaceIdAuditEntriesQuery;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/audit-entries`. */
export interface GetV1WorkspacesWorkspaceIdAuditEntries200 {
  operation: 'GET /v1/workspaces/{workspace_id}/audit-entries';
  status: 200;
  body: schemas.List<schemas.LoggedEntry>;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/files`. */
export interface GetV1WorkspacesWorkspaceIdFilesPath {
  workspace_id: schemas.WorkspaceId;
}

/** The parameters of the query of `GET /v1/workspaces/{workspace_id}/files`. */
export interface GetV1WorkspacesWorkspaceIdFilesQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/files`. */
export interface GetV1WorkspacesWorkspaceIdFiles {
  operation: 'GET /v1/workspaces/{workspace_id}/files';
  path: GetV1WorkspacesWorkspaceIdFilesPath;
  query?: GetV1WorkspacesWorkspaceIdFilesQuery;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/files`. */
export interface GetV1WorkspacesWorkspaceIdFiles200 {
  operation: 'GET /v1/workspaces/{workspace_id}/files';
  status: 200;
  body: schemas.List<schemas.File>;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface GetV1WorkspacesWorkspaceIdFilesFileIdPath {
  workspace_id: schemas.WorkspaceId;
  file_id: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface GetV1WorkspacesWorkspaceIdFilesFileId {
  operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}';
  path: GetV1WorkspacesWorkspaceIdFilesFileIdPath;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/files/{file_id}`. */
export interface GetV1WorkspacesWorkspaceIdFilesFileId200 {
  operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}';
  status: 200;
  body: schemas.File;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`. */
export interface GetV1WorkspacesWorkspaceIdFilesFileIdContentPath {
  workspace_id: schemas.WorkspaceId;
  file_id: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`. */
export interface GetV1WorkspacesWorkspaceIdFilesFileIdContent {
  operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content';
  path: GetV1WorkspacesWorkspaceIdFilesFileIdContentPath;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/invitations`. */
export interface GetV1WorkspacesWorkspaceIdInvitationsPath {
  workspace_id: schemas.WorkspaceId;
}

/** The parameters of the query of `GET /v1/workspaces/{workspace_id}/invitations`. */
export interface GetV1WorkspacesWorkspaceIdInvitationsQuery {
  limit?: number;
  cursor?: string;
  search?: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/invitations`. */
export interface GetV1WorkspacesWorkspaceIdInvitations {
  operation: 'GET /v1/workspaces/{workspace_id}/invitations';
  path: GetV1WorkspacesWorkspaceIdInvitationsPath;
  query?: GetV1WorkspacesWorkspaceIdInvitationsQuery;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/invitations`. */
export interface GetV1WorkspacesWorkspaceIdInvitations200 {
  operation: 'GET /v1/workspaces/{workspace_id}/invitations';
  status: 200;
  body: schemas.List<schemas.Invitation>;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface GetV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
  workspace_id: schemas.WorkspaceId;
  invitation_id: string;
}

/** A request of `GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface GetV1WorkspacesWorkspaceIdInvitationsInvitationId {
  operation: 'GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  path: GetV1WorkspacesWorkspaceIdInvitationsInvitationIdPath;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface GetV1WorkspacesWorkspaceIdInvitationsInvitationId200 {
  operation: 'GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  status: 200;
  body: schemas.Invitation;
  etag?: string;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/members`. */
export interface GetV1WorkspacesWorkspaceIdMembersPath {
  workspace_id: schemas.WorkspaceId;
}

/** The parameters of the query of `GET /v1/workspaces/{workspace_id}/members`. */
export interface GetV1WorkspacesWorkspaceIdMembersQuery {
  limit?: number;
  cursor?: string;
  search?: string;
  role?: schemas.Role;
}

/** A request of `GET /v1/workspaces/{workspace_id}/members`. */
export interface GetV1WorkspacesWorkspaceIdMembers {
  operation: 'GET /v1/workspaces/{workspace_id}/members';
  path: GetV1WorkspacesWorkspaceIdMembersPath;
  query?: GetV1WorkspacesWorkspaceIdMembersQuery;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/members`. */
export interface GetV1WorkspacesWorkspaceIdMembers200 {
  operation: 'GET /v1/workspaces/{workspace_id}/members';
  status: 200;
  body: schemas.List<schemas.Member>;
}

/** The parameters of the path of `GET /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface GetV1WorkspacesWorkspaceIdMembersUserIdPath {
  workspace_id: schemas.WorkspaceId;
  user_id: schemas.UserId;
}

/** A request of `GET /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface GetV1WorkspacesWorkspaceIdMembersUserId {
  operation: 'GET /v1/workspaces/{workspace_id}/members/{user_id}';
  path: GetV1WorkspacesWorkspaceIdMembersUserIdPath;
}

/** The answer of 200 to `GET /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface GetV1WorkspacesWorkspaceIdMembersUserId200 {
  operation: 'GET /v1/workspaces/{workspace_id}/members/{user_id}';
  status: 200;
  body: schemas.Member;
  etag?: string;
}

/** A request of `PATCH /v1/users/me`. */
export interface PatchV1UsersMe {
  operation: 'PATCH /v1/users/me';
  body: schemas.UserRenameRequest;
  if_match?: string;
}

/** The answer of 200 to `PATCH /v1/users/me`. */
export interface PatchV1UsersMe200 {
  operation: 'PATCH /v1/users/me';
  status: 200;
  body: schemas.Profile;
  etag?: string;
}

/** The parameters of the path of `PATCH /v1/workspaces/{workspace_id}`. */
export interface PatchV1WorkspacesWorkspaceIdPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `PATCH /v1/workspaces/{workspace_id}`. */
export interface PatchV1WorkspacesWorkspaceId {
  operation: 'PATCH /v1/workspaces/{workspace_id}';
  path: PatchV1WorkspacesWorkspaceIdPath;
  body: schemas.RenameRequest;
  if_match?: string;
}

/** The answer of 200 to `PATCH /v1/workspaces/{workspace_id}`. */
export interface PatchV1WorkspacesWorkspaceId200 {
  operation: 'PATCH /v1/workspaces/{workspace_id}';
  status: 200;
  body: schemas.Workspace;
  etag?: string;
}

/** The parameters of the path of `PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface PatchV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
  workspace_id: schemas.WorkspaceId;
  invitation_id: string;
}

/** A request of `PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface PatchV1WorkspacesWorkspaceIdInvitationsInvitationId {
  operation: 'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  path: PatchV1WorkspacesWorkspaceIdInvitationsInvitationIdPath;
  body: schemas.ChangeInvitationRoleRequest;
  if_match?: string;
}

/** The answer of 200 to `PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`. */
export interface PatchV1WorkspacesWorkspaceIdInvitationsInvitationId200 {
  operation: 'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
  status: 200;
  body: schemas.Invitation;
  etag?: string;
}

/** The parameters of the path of `PATCH /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface PatchV1WorkspacesWorkspaceIdMembersUserIdPath {
  workspace_id: schemas.WorkspaceId;
  user_id: schemas.UserId;
}

/** A request of `PATCH /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface PatchV1WorkspacesWorkspaceIdMembersUserId {
  operation: 'PATCH /v1/workspaces/{workspace_id}/members/{user_id}';
  path: PatchV1WorkspacesWorkspaceIdMembersUserIdPath;
  body: schemas.ChangeRoleRequest;
  if_match?: string;
}

/** The answer of 200 to `PATCH /v1/workspaces/{workspace_id}/members/{user_id}`. */
export interface PatchV1WorkspacesWorkspaceIdMembersUserId200 {
  operation: 'PATCH /v1/workspaces/{workspace_id}/members/{user_id}';
  status: 200;
  body: schemas.Member;
  etag?: string;
}

/** A request of `POST /v1/password-resets`. */
export interface PostV1PasswordResets {
  operation: 'POST /v1/password-resets';
  body: schemas.ResetRequest;
}

/** The answer of 202 to `POST /v1/password-resets`. */
export interface PostV1PasswordResets202 {
  operation: 'POST /v1/password-resets';
  status: 202;
  body: null;
}

/** A request of `POST /v1/password-resets/confirm`. */
export interface PostV1PasswordResetsConfirm {
  operation: 'POST /v1/password-resets/confirm';
  body: schemas.ResetConfirmationRequest;
}

/** The answer of 204 to `POST /v1/password-resets/confirm`. */
export interface PostV1PasswordResetsConfirm204 {
  operation: 'POST /v1/password-resets/confirm';
  status: 204;
  body: null;
}

/** A request of `POST /v1/sessions`. */
export interface PostV1Sessions {
  operation: 'POST /v1/sessions';
  body: schemas.SignInRequest;
}

/** The answer of 200 to `POST /v1/sessions`. */
export interface PostV1Sessions200 {
  operation: 'POST /v1/sessions';
  status: 200;
  body: schemas.ChallengeResponse;
}

/** The answer of 201 to `POST /v1/sessions`. */
export interface PostV1Sessions201 {
  operation: 'POST /v1/sessions';
  status: 201;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/sessions/provider`. */
export interface PostV1SessionsProvider {
  operation: 'POST /v1/sessions/provider';
  body: schemas.ProviderSignInRequest;
}

/** The answer of 200 to `POST /v1/sessions/provider`. */
export interface PostV1SessionsProvider200 {
  operation: 'POST /v1/sessions/provider';
  status: 200;
  body: schemas.ChallengeResponse;
}

/** The answer of 201 to `POST /v1/sessions/provider`. */
export interface PostV1SessionsProvider201 {
  operation: 'POST /v1/sessions/provider';
  status: 201;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/sessions/refresh`. */
export interface PostV1SessionsRefresh {
  operation: 'POST /v1/sessions/refresh';
  body: schemas.RefreshRequest;
}

/** The answer of 200 to `POST /v1/sessions/refresh`. */
export interface PostV1SessionsRefresh200 {
  operation: 'POST /v1/sessions/refresh';
  status: 200;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/sessions/second-factor`. */
export interface PostV1SessionsSecondFactor {
  operation: 'POST /v1/sessions/second-factor';
  body: schemas.CompletionRequest;
}

/** The answer of 201 to `POST /v1/sessions/second-factor`. */
export interface PostV1SessionsSecondFactor201 {
  operation: 'POST /v1/sessions/second-factor';
  status: 201;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/superadmin/workspaces`. */
export interface PostV1SuperadminWorkspaces {
  operation: 'POST /v1/superadmin/workspaces';
  body: schemas.CreateOwnRequest;
}

/** The answer of 201 to `POST /v1/superadmin/workspaces`. */
export interface PostV1SuperadminWorkspaces201 {
  operation: 'POST /v1/superadmin/workspaces';
  status: 201;
  body: schemas.Workspace;
  etag?: string;
}

/** The parameters of the path of `POST /v1/superadmin/workspaces/{workspace_id}/transfer`. */
export interface PostV1SuperadminWorkspacesWorkspaceIdTransferPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `POST /v1/superadmin/workspaces/{workspace_id}/transfer`. */
export interface PostV1SuperadminWorkspacesWorkspaceIdTransfer {
  operation: 'POST /v1/superadmin/workspaces/{workspace_id}/transfer';
  path: PostV1SuperadminWorkspacesWorkspaceIdTransferPath;
  body: schemas.TransferAnyRequest;
}

/** The answer of 204 to `POST /v1/superadmin/workspaces/{workspace_id}/transfer`. */
export interface PostV1SuperadminWorkspacesWorkspaceIdTransfer204 {
  operation: 'POST /v1/superadmin/workspaces/{workspace_id}/transfer';
  status: 204;
  body: null;
}

/** A request of `POST /v1/users`. */
export interface PostV1Users {
  operation: 'POST /v1/users';
  body: schemas.RegistrationRequest;
}

/** The answer of 201 to `POST /v1/users`. */
export interface PostV1Users201 {
  operation: 'POST /v1/users';
  status: 201;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/users/me/email/change`. */
export interface PostV1UsersMeEmailChange {
  operation: 'POST /v1/users/me/email/change';
  body: schemas.ChangeRequest;
}

/** The answer of 202 to `POST /v1/users/me/email/change`. */
export interface PostV1UsersMeEmailChange202 {
  operation: 'POST /v1/users/me/email/change';
  status: 202;
  body: schemas.EmailChange;
}

/** A request of `POST /v1/users/me/email/change/confirm`. */
export interface PostV1UsersMeEmailChangeConfirm {
  operation: 'POST /v1/users/me/email/change/confirm';
  body: schemas.ChangeConfirmationRequest;
}

/** The answer of 200 to `POST /v1/users/me/email/change/confirm`. */
export interface PostV1UsersMeEmailChangeConfirm200 {
  operation: 'POST /v1/users/me/email/change/confirm';
  status: 200;
  body: schemas.Session;
}

/** A request of `POST /v1/users/me/email/verification`. */
export interface PostV1UsersMeEmailVerification {
  operation: 'POST /v1/users/me/email/verification';
}

/** The answer of 202 to `POST /v1/users/me/email/verification`. */
export interface PostV1UsersMeEmailVerification202 {
  operation: 'POST /v1/users/me/email/verification';
  status: 202;
  body: schemas.EmailVerification;
}

/** A request of `POST /v1/users/me/email/verification/confirm`. */
export interface PostV1UsersMeEmailVerificationConfirm {
  operation: 'POST /v1/users/me/email/verification/confirm';
  body: schemas.ConfirmationRequest;
}

/** The answer of 200 to `POST /v1/users/me/email/verification/confirm`. */
export interface PostV1UsersMeEmailVerificationConfirm200 {
  operation: 'POST /v1/users/me/email/verification/confirm';
  status: 200;
  body: schemas.Session;
}

/** A request of `POST /v1/users/me/exports`. */
export interface PostV1UsersMeExports {
  operation: 'POST /v1/users/me/exports';
}

/** The answer of 202 to `POST /v1/users/me/exports`. */
export interface PostV1UsersMeExports202 {
  operation: 'POST /v1/users/me/exports';
  status: 202;
  body: schemas.Export;
}

/** The parameters of the query of `POST /v1/users/me/files`. */
export interface PostV1UsersMeFilesQuery {
  visibility?: 'private' | 'public';
}

/** A request of `POST /v1/users/me/files`. */
export interface PostV1UsersMeFiles {
  operation: 'POST /v1/users/me/files';
  query?: PostV1UsersMeFilesQuery;
}

/** The answer of 201 to `POST /v1/users/me/files`. */
export interface PostV1UsersMeFiles201 {
  operation: 'POST /v1/users/me/files';
  status: 201;
  body: schemas.UserFile;
}

/** A request of `POST /v1/users/me/identities/password`. */
export interface PostV1UsersMeIdentitiesPassword {
  operation: 'POST /v1/users/me/identities/password';
  body: schemas.AddPasswordRequest;
}

/** The answer of 200 to `POST /v1/users/me/identities/password`. */
export interface PostV1UsersMeIdentitiesPassword200 {
  operation: 'POST /v1/users/me/identities/password';
  status: 200;
  body: schemas.Identities;
}

/** A request of `POST /v1/users/me/identities/provider`. */
export interface PostV1UsersMeIdentitiesProvider {
  operation: 'POST /v1/users/me/identities/provider';
  body: schemas.ProviderLinkRequest;
}

/** The answer of 200 to `POST /v1/users/me/identities/provider`. */
export interface PostV1UsersMeIdentitiesProvider200 {
  operation: 'POST /v1/users/me/identities/provider';
  status: 200;
  body: schemas.Identities;
}

/** The parameters of the path of `POST /v1/users/me/invitations/{invitation_id}/accept`. */
export interface PostV1UsersMeInvitationsInvitationIdAcceptPath {
  invitation_id: string;
}

/** A request of `POST /v1/users/me/invitations/{invitation_id}/accept`. */
export interface PostV1UsersMeInvitationsInvitationIdAccept {
  operation: 'POST /v1/users/me/invitations/{invitation_id}/accept';
  path: PostV1UsersMeInvitationsInvitationIdAcceptPath;
}

/** The answer of 200 to `POST /v1/users/me/invitations/{invitation_id}/accept`. */
export interface PostV1UsersMeInvitationsInvitationIdAccept200 {
  operation: 'POST /v1/users/me/invitations/{invitation_id}/accept';
  status: 200;
  body: schemas.Accepted;
}

/** The parameters of the path of `POST /v1/users/me/invitations/{invitation_id}/decline`. */
export interface PostV1UsersMeInvitationsInvitationIdDeclinePath {
  invitation_id: string;
}

/** A request of `POST /v1/users/me/invitations/{invitation_id}/decline`. */
export interface PostV1UsersMeInvitationsInvitationIdDecline {
  operation: 'POST /v1/users/me/invitations/{invitation_id}/decline';
  path: PostV1UsersMeInvitationsInvitationIdDeclinePath;
}

/** The answer of 204 to `POST /v1/users/me/invitations/{invitation_id}/decline`. */
export interface PostV1UsersMeInvitationsInvitationIdDecline204 {
  operation: 'POST /v1/users/me/invitations/{invitation_id}/decline';
  status: 204;
  body: null;
}

/** A request of `POST /v1/users/me/password/change`. */
export interface PostV1UsersMePasswordChange {
  operation: 'POST /v1/users/me/password/change';
  body: schemas.PasswordChangeRequest;
}

/** The answer of 200 to `POST /v1/users/me/password/change`. */
export interface PostV1UsersMePasswordChange200 {
  operation: 'POST /v1/users/me/password/change';
  status: 200;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/users/me/second-factors/recovery-codes`. */
export interface PostV1UsersMeSecondFactorsRecoveryCodes {
  operation: 'POST /v1/users/me/second-factors/recovery-codes';
}

/** The answer of 200 to `POST /v1/users/me/second-factors/recovery-codes`. */
export interface PostV1UsersMeSecondFactorsRecoveryCodes200 {
  operation: 'POST /v1/users/me/second-factors/recovery-codes';
  status: 200;
  body: schemas.RecoveryCodesResponse;
}

/** A request of `POST /v1/users/me/second-factors/totp/setup`. */
export interface PostV1UsersMeSecondFactorsTotpSetup {
  operation: 'POST /v1/users/me/second-factors/totp/setup';
}

/** The answer of 200 to `POST /v1/users/me/second-factors/totp/setup`. */
export interface PostV1UsersMeSecondFactorsTotpSetup200 {
  operation: 'POST /v1/users/me/second-factors/totp/setup';
  status: 200;
  body: schemas.SetupResponse;
}

/** A request of `POST /v1/users/me/second-factors/totp/setup/confirm`. */
export interface PostV1UsersMeSecondFactorsTotpSetupConfirm {
  operation: 'POST /v1/users/me/second-factors/totp/setup/confirm';
  body: schemas.SetupConfirmationRequest;
}

/** The answer of 200 to `POST /v1/users/me/second-factors/totp/setup/confirm`. */
export interface PostV1UsersMeSecondFactorsTotpSetupConfirm200 {
  operation: 'POST /v1/users/me/second-factors/totp/setup/confirm';
  status: 200;
  body: schemas.RecoveryCodesResponse;
}

/** A request of `POST /v1/users/me/sessions/current/reauthenticate`. */
export interface PostV1UsersMeSessionsCurrentReauthenticate {
  operation: 'POST /v1/users/me/sessions/current/reauthenticate';
  body: schemas.ReauthenticationRequest;
}

/** The answer of 200 to `POST /v1/users/me/sessions/current/reauthenticate`. */
export interface PostV1UsersMeSessionsCurrentReauthenticate200 {
  operation: 'POST /v1/users/me/sessions/current/reauthenticate';
  status: 200;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/users/me/sessions/current/reauthenticate/provider`. */
export interface PostV1UsersMeSessionsCurrentReauthenticateProvider {
  operation: 'POST /v1/users/me/sessions/current/reauthenticate/provider';
  body: schemas.ProviderReauthenticationRequest;
}

/** The answer of 200 to `POST /v1/users/me/sessions/current/reauthenticate/provider`. */
export interface PostV1UsersMeSessionsCurrentReauthenticateProvider200 {
  operation: 'POST /v1/users/me/sessions/current/reauthenticate/provider';
  status: 200;
  body: schemas.SessionResponse;
}

/** A request of `POST /v1/users/me/terms/accept`. */
export interface PostV1UsersMeTermsAccept {
  operation: 'POST /v1/users/me/terms/accept';
  body: schemas.TermsAcceptanceRequest;
}

/** The answer of 200 to `POST /v1/users/me/terms/accept`. */
export interface PostV1UsersMeTermsAccept200 {
  operation: 'POST /v1/users/me/terms/accept';
  status: 200;
  body: schemas.UserTerms;
}

/** A request of `POST /v1/workspaces`. */
export interface PostV1Workspaces {
  operation: 'POST /v1/workspaces';
  body: schemas.CreateRequest;
}

/** The answer of 201 to `POST /v1/workspaces`. */
export interface PostV1Workspaces201 {
  operation: 'POST /v1/workspaces';
  status: 201;
  body: schemas.Workspace;
  etag?: string;
}

/** The parameters of the path of `POST /v1/workspaces/{workspace_id}/files`. */
export interface PostV1WorkspacesWorkspaceIdFilesPath {
  workspace_id: schemas.WorkspaceId;
}

/** The parameters of the query of `POST /v1/workspaces/{workspace_id}/files`. */
export interface PostV1WorkspacesWorkspaceIdFilesQuery {
  visibility?: 'private' | 'public';
}

/** A request of `POST /v1/workspaces/{workspace_id}/files`. */
export interface PostV1WorkspacesWorkspaceIdFiles {
  operation: 'POST /v1/workspaces/{workspace_id}/files';
  path: PostV1WorkspacesWorkspaceIdFilesPath;
  query?: PostV1WorkspacesWorkspaceIdFilesQuery;
}

/** The answer of 201 to `POST /v1/workspaces/{workspace_id}/files`. */
export interface PostV1WorkspacesWorkspaceIdFiles201 {
  operation: 'POST /v1/workspaces/{workspace_id}/files';
  status: 201;
  body: schemas.File;
}

/** The parameters of the path of `POST /v1/workspaces/{workspace_id}/invitations`. */
export interface PostV1WorkspacesWorkspaceIdInvitationsPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `POST /v1/workspaces/{workspace_id}/invitations`. */
export interface PostV1WorkspacesWorkspaceIdInvitations {
  operation: 'POST /v1/workspaces/{workspace_id}/invitations';
  path: PostV1WorkspacesWorkspaceIdInvitationsPath;
  body: schemas.InviteRequest;
  if_match?: string;
}

/** The answer of 200 to `POST /v1/workspaces/{workspace_id}/invitations`. */
export interface PostV1WorkspacesWorkspaceIdInvitations200 {
  operation: 'POST /v1/workspaces/{workspace_id}/invitations';
  status: 200;
  body: schemas.Invitation;
  etag?: string;
}

/** The answer of 201 to `POST /v1/workspaces/{workspace_id}/invitations`. */
export interface PostV1WorkspacesWorkspaceIdInvitations201 {
  operation: 'POST /v1/workspaces/{workspace_id}/invitations';
  status: 201;
  body: schemas.Invitation;
  etag?: string;
}

/** The parameters of the path of `POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend`. */
export interface PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResendPath {
  workspace_id: schemas.WorkspaceId;
  invitation_id: string;
}

/** A request of `POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend`. */
export interface PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResend {
  operation: 'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend';
  path: PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResendPath;
}

/** The answer of 200 to `POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend`. */
export interface PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResend200 {
  operation: 'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend';
  status: 200;
  body: schemas.Invitation;
  etag?: string;
}

/** The parameters of the path of `POST /v1/workspaces/{workspace_id}/leave`. */
export interface PostV1WorkspacesWorkspaceIdLeavePath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `POST /v1/workspaces/{workspace_id}/leave`. */
export interface PostV1WorkspacesWorkspaceIdLeave {
  operation: 'POST /v1/workspaces/{workspace_id}/leave';
  path: PostV1WorkspacesWorkspaceIdLeavePath;
}

/** The answer of 204 to `POST /v1/workspaces/{workspace_id}/leave`. */
export interface PostV1WorkspacesWorkspaceIdLeave204 {
  operation: 'POST /v1/workspaces/{workspace_id}/leave';
  status: 204;
  body: null;
}

/** The parameters of the path of `POST /v1/workspaces/{workspace_id}/transfer`. */
export interface PostV1WorkspacesWorkspaceIdTransferPath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `POST /v1/workspaces/{workspace_id}/transfer`. */
export interface PostV1WorkspacesWorkspaceIdTransfer {
  operation: 'POST /v1/workspaces/{workspace_id}/transfer';
  path: PostV1WorkspacesWorkspaceIdTransferPath;
  body: schemas.TransferRequest;
}

/** The answer of 204 to `POST /v1/workspaces/{workspace_id}/transfer`. */
export interface PostV1WorkspacesWorkspaceIdTransfer204 {
  operation: 'POST /v1/workspaces/{workspace_id}/transfer';
  status: 204;
  body: null;
}

/** A request of `PUT /v1/users/me/avatar`. */
export interface PutV1UsersMeAvatar {
  operation: 'PUT /v1/users/me/avatar';
  if_match?: string;
}

/** The answer of 200 to `PUT /v1/users/me/avatar`. */
export interface PutV1UsersMeAvatar200 {
  operation: 'PUT /v1/users/me/avatar';
  status: 200;
  body: schemas.Profile;
  etag?: string;
}

/** A request of `PUT /v1/users/me/telemetry-consent`. */
export interface PutV1UsersMeTelemetryConsent {
  operation: 'PUT /v1/users/me/telemetry-consent';
  body: schemas.TelemetryConsentRequest;
  if_match?: string;
}

/** The answer of 200 to `PUT /v1/users/me/telemetry-consent`. */
export interface PutV1UsersMeTelemetryConsent200 {
  operation: 'PUT /v1/users/me/telemetry-consent';
  status: 200;
  body: schemas.TelemetryConsent;
  etag?: string;
}

/** The parameters of the path of `PUT /v1/workspaces/{workspace_id}/picture`. */
export interface PutV1WorkspacesWorkspaceIdPicturePath {
  workspace_id: schemas.WorkspaceId;
}

/** A request of `PUT /v1/workspaces/{workspace_id}/picture`. */
export interface PutV1WorkspacesWorkspaceIdPicture {
  operation: 'PUT /v1/workspaces/{workspace_id}/picture';
  path: PutV1WorkspacesWorkspaceIdPicturePath;
  if_match?: string;
}

/** The answer of 200 to `PUT /v1/workspaces/{workspace_id}/picture`. */
export interface PutV1WorkspacesWorkspaceIdPicture200 {
  operation: 'PUT /v1/workspaces/{workspace_id}/picture';
  status: 200;
  body: schemas.Workspace;
  etag?: string;
}

/** A request that the window sends through the shell. */
export type OperationRequest =
  | DeleteV1SuperadminWorkspacesWorkspaceId
  | DeleteV1UsersMe
  | DeleteV1UsersMeAvatar
  | DeleteV1UsersMeFilesFileId
  | DeleteV1UsersMeIdentitiesIdentityId
  | DeleteV1UsersMeSecondFactorsTotp
  | DeleteV1UsersMeSessionsCurrent
  | DeleteV1UsersMeSessionsOthers
  | DeleteV1UsersMeSessionsSessionId
  | DeleteV1WorkspacesWorkspaceId
  | DeleteV1WorkspacesWorkspaceIdFilesFileId
  | DeleteV1WorkspacesWorkspaceIdInvitationsInvitationId
  | DeleteV1WorkspacesWorkspaceIdMembersUserId
  | DeleteV1WorkspacesWorkspaceIdPicture
  | GetV1Capabilities
  | GetV1SuperadminWorkspaces
  | GetV1UsersMe
  | GetV1UsersMeAuditEntries
  | GetV1UsersMeExports
  | GetV1UsersMeExportsExportId
  | GetV1UsersMeFiles
  | GetV1UsersMeFilesFileId
  | GetV1UsersMeIdentities
  | GetV1UsersMeInvitations
  | GetV1UsersMeSecondFactors
  | GetV1UsersMeSessions
  | GetV1UsersMeSessionsCurrent
  | GetV1UsersMeSuperadmin
  | GetV1UsersMeTelemetryConsent
  | GetV1UsersMeTerms
  | GetV1Workspaces
  | GetV1WorkspacesWorkspaceId
  | GetV1WorkspacesWorkspaceIdAuditEntries
  | GetV1WorkspacesWorkspaceIdFiles
  | GetV1WorkspacesWorkspaceIdFilesFileId
  | GetV1WorkspacesWorkspaceIdInvitations
  | GetV1WorkspacesWorkspaceIdInvitationsInvitationId
  | GetV1WorkspacesWorkspaceIdMembers
  | GetV1WorkspacesWorkspaceIdMembersUserId
  | PatchV1UsersMe
  | PatchV1WorkspacesWorkspaceId
  | PatchV1WorkspacesWorkspaceIdInvitationsInvitationId
  | PatchV1WorkspacesWorkspaceIdMembersUserId
  | PostV1PasswordResets
  | PostV1PasswordResetsConfirm
  | PostV1Sessions
  | PostV1SessionsProvider
  | PostV1SessionsRefresh
  | PostV1SessionsSecondFactor
  | PostV1SuperadminWorkspaces
  | PostV1SuperadminWorkspacesWorkspaceIdTransfer
  | PostV1Users
  | PostV1UsersMeEmailChange
  | PostV1UsersMeEmailChangeConfirm
  | PostV1UsersMeEmailVerification
  | PostV1UsersMeEmailVerificationConfirm
  | PostV1UsersMeExports
  | PostV1UsersMeIdentitiesPassword
  | PostV1UsersMeIdentitiesProvider
  | PostV1UsersMeInvitationsInvitationIdAccept
  | PostV1UsersMeInvitationsInvitationIdDecline
  | PostV1UsersMePasswordChange
  | PostV1UsersMeSecondFactorsRecoveryCodes
  | PostV1UsersMeSecondFactorsTotpSetup
  | PostV1UsersMeSecondFactorsTotpSetupConfirm
  | PostV1UsersMeSessionsCurrentReauthenticate
  | PostV1UsersMeSessionsCurrentReauthenticateProvider
  | PostV1UsersMeTermsAccept
  | PostV1Workspaces
  | PostV1WorkspacesWorkspaceIdInvitations
  | PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResend
  | PostV1WorkspacesWorkspaceIdLeave
  | PostV1WorkspacesWorkspaceIdTransfer
  | PutV1UsersMeTelemetryConsent;

/** An upload that the window asks the shell for, whose body is a file that the person chose. */
export type UploadRequest =
  | PostV1UsersMeFiles
  | PostV1WorkspacesWorkspaceIdFiles
  | PutV1UsersMeAvatar
  | PutV1WorkspacesWorkspaceIdPicture;

/** A download that the window asks the shell for, whose answer is a file, which the shell saves. */
export type DownloadRequest =
  | GetV1UsersMeExportsExportIdContent
  | GetV1UsersMeFilesFileIdContent
  | GetV1WorkspacesWorkspaceIdFilesFileIdContent;

/** An answer that is no problem, as the shell gives it to the window. */
export type OperationAnswer =
  | DeleteV1SuperadminWorkspacesWorkspaceId204
  | DeleteV1UsersMe204
  | DeleteV1UsersMeAvatar204
  | DeleteV1UsersMeFilesFileId204
  | DeleteV1UsersMeIdentitiesIdentityId204
  | DeleteV1UsersMeSecondFactorsTotp204
  | DeleteV1UsersMeSessionsCurrent204
  | DeleteV1UsersMeSessionsOthers204
  | DeleteV1UsersMeSessionsSessionId204
  | DeleteV1WorkspacesWorkspaceId204
  | DeleteV1WorkspacesWorkspaceIdFilesFileId204
  | DeleteV1WorkspacesWorkspaceIdInvitationsInvitationId204
  | DeleteV1WorkspacesWorkspaceIdMembersUserId204
  | DeleteV1WorkspacesWorkspaceIdPicture204
  | GetV1Capabilities200
  | GetV1SuperadminWorkspaces200
  | GetV1UsersMe200
  | GetV1UsersMeAuditEntries200
  | GetV1UsersMeExports200
  | GetV1UsersMeExportsExportId200
  | GetV1UsersMeFiles200
  | GetV1UsersMeFilesFileId200
  | GetV1UsersMeIdentities200
  | GetV1UsersMeInvitations200
  | GetV1UsersMeSecondFactors200
  | GetV1UsersMeSessions200
  | GetV1UsersMeSessionsCurrent200
  | GetV1UsersMeSuperadmin200
  | GetV1UsersMeTelemetryConsent200
  | GetV1UsersMeTerms200
  | GetV1Workspaces200
  | GetV1WorkspacesWorkspaceId200
  | GetV1WorkspacesWorkspaceIdAuditEntries200
  | GetV1WorkspacesWorkspaceIdFiles200
  | GetV1WorkspacesWorkspaceIdFilesFileId200
  | GetV1WorkspacesWorkspaceIdInvitations200
  | GetV1WorkspacesWorkspaceIdInvitationsInvitationId200
  | GetV1WorkspacesWorkspaceIdMembers200
  | GetV1WorkspacesWorkspaceIdMembersUserId200
  | PatchV1UsersMe200
  | PatchV1WorkspacesWorkspaceId200
  | PatchV1WorkspacesWorkspaceIdInvitationsInvitationId200
  | PatchV1WorkspacesWorkspaceIdMembersUserId200
  | PostV1PasswordResets202
  | PostV1PasswordResetsConfirm204
  | PostV1Sessions200
  | PostV1Sessions201
  | PostV1SessionsProvider200
  | PostV1SessionsProvider201
  | PostV1SessionsRefresh200
  | PostV1SessionsSecondFactor201
  | PostV1SuperadminWorkspaces201
  | PostV1SuperadminWorkspacesWorkspaceIdTransfer204
  | PostV1Users201
  | PostV1UsersMeEmailChange202
  | PostV1UsersMeEmailChangeConfirm200
  | PostV1UsersMeEmailVerification202
  | PostV1UsersMeEmailVerificationConfirm200
  | PostV1UsersMeExports202
  | PostV1UsersMeFiles201
  | PostV1UsersMeIdentitiesPassword200
  | PostV1UsersMeIdentitiesProvider200
  | PostV1UsersMeInvitationsInvitationIdAccept200
  | PostV1UsersMeInvitationsInvitationIdDecline204
  | PostV1UsersMePasswordChange200
  | PostV1UsersMeSecondFactorsRecoveryCodes200
  | PostV1UsersMeSecondFactorsTotpSetup200
  | PostV1UsersMeSecondFactorsTotpSetupConfirm200
  | PostV1UsersMeSessionsCurrentReauthenticate200
  | PostV1UsersMeSessionsCurrentReauthenticateProvider200
  | PostV1UsersMeTermsAccept200
  | PostV1Workspaces201
  | PostV1WorkspacesWorkspaceIdFiles201
  | PostV1WorkspacesWorkspaceIdInvitations200
  | PostV1WorkspacesWorkspaceIdInvitations201
  | PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResend200
  | PostV1WorkspacesWorkspaceIdLeave204
  | PostV1WorkspacesWorkspaceIdTransfer204
  | PutV1UsersMeAvatar200
  | PutV1UsersMeTelemetryConsent200
  | PutV1WorkspacesWorkspaceIdPicture200;

/** The answers that are no problem to a request of the operation `O`. */
export type AnswerTo<O extends (OperationRequest | UploadRequest)['operation']> = Extract<
  OperationAnswer,
  { operation: O }
>;
