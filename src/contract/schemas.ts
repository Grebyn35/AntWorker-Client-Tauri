// The schemas of the copy of the contract, as `just contract` makes them (ARCH-04). Each type
// names the schema that it is made from, which the copy says the meaning of.

/** A page of a list: each schema of the copy whose name starts with `List_`, of the schema that the rest of its name names. */
export interface List<T> {
  items: T[];
  next_cursor: string | null;
}

/** The schema `Accepted`. */
export interface Accepted {
  role: Role;
  workspace_id: WorkspaceId;
}

/** The schema `Access`. */
export type Access = 'superadmin';

/** The schema `AccessDeniedEntry`. */
export interface AccessDeniedEntry {
  action: 'access.denied';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: Denial;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace' | 'deployment';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Acted`. */
export interface Acted {
  access?: Access;
}

/** The schema `AddPasswordRequest`. */
export interface AddPasswordRequest {
  password: Password;
}

/** The schema `AddressedInvitation`. */
export interface AddressedInvitation {
  invitation_id: string;
  workspace_id: WorkspaceId;
}

/** The schema `AppCode`. */
export type AppCode = string;

/** The schema `AppResponse`. */
export interface AppResponse {
  created_at: Timestamp;
  last_used_at: Timestamp;
}

/** The schema `AuditEntry`, by the value of its field `action`. */
export type AuditEntry =
  | AccessDeniedEntry
  | AvatarCopiedEntry
  | AvatarDeletedEntry
  | AvatarUploadedEntry
  | DeviceTokenIssuedEntry
  | EmailChangedEntry
  | EmailVerifiedEntry
  | EmailChangeCodeIssuedEntry
  | ExportCompletedEntry
  | ExportDownloadedEntry
  | ExportFailedEntry
  | ExportRequestedEntry
  | FileDeletedEntry
  | FileUploadedEntry
  | IdentityCheckFailedEntry
  | InvitationAcceptedEntry
  | InvitationCancelledEntry
  | InvitationCreatedEntry
  | InvitationDeclinedEntry
  | InvitationResentEntry
  | InvitationRoleChangedEntry
  | InvitationUpdatedEntry
  | MemberLeftEntry
  | MemberRemovedEntry
  | MemberRoleChangedEntry
  | PasswordAddedEntry
  | PasswordChangedEntry
  | PasswordCheckFailedEntry
  | PasswordRehashedEntry
  | PasswordRemovedEntry
  | PasswordResetEntry
  | PasswordResetFailedEntry
  | PasswordResetCodeIssuedEntry
  | PictureDeletedEntry
  | PictureUploadedEntry
  | ProviderLinkedEntry
  | ProviderUnlinkedEntry
  | RecoveryCodeUsedEntry
  | RecoveryCodesIssuedEntry
  | SecondFactorCheckFailedEntry
  | SecondFactorEnabledEntry
  | SecondFactorRemovedEntry
  | SecondFactorSetupStartedEntry
  | SessionCreatedEntry
  | SessionEndedEntry
  | SessionReauthenticatedEntry
  | SessionRefreshedEntry
  | SessionReuseDetectedEntry
  | SignInChallengedEntry
  | SignInFailedEntry
  | SuperadminAddedEntry
  | SuperadminRemovedEntry
  | TelemetryConsentUpdatedEntry
  | TermsAcceptedEntry
  | UserCreatedEntry
  | UserRegisteredEntry
  | UserRenamedEntry
  | UserFileDeletedEntry
  | UserFileUploadedEntry
  | VerificationCodeCheckFailedEntry
  | VerificationCodeIssuedEntry
  | WorkspaceCreatedEntry
  | WorkspaceDeletedEntry
  | WorkspaceRenamedEntry
  | WorkspaceTransferredEntry;

/** The schema `AvatarCopiedEntry`. */
export interface AvatarCopiedEntry {
  action: 'avatar.copied';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'avatar';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `AvatarDeletedEntry`. */
export interface AvatarDeletedEntry {
  action: 'avatar.deleted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'avatar';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `AvatarUploadedEntry`. */
export interface AvatarUploadedEntry {
  action: 'avatar.uploaded';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'avatar';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `BatchJson`. */
export type BatchJson = Record<string, never>;

/** The schema `BatchTakenJson`. */
export type BatchTakenJson = Record<string, never>;

/** The schema `Capabilities`. */
export interface Capabilities {
  features: Features;
  sign_in_providers: SignInProvider[];
  terms_of_service: TermsOfService | null;
}

/** The schema `ChallengeResponse`. */
export interface ChallengeResponse {
  challenge?: string;
  expires_at: Timestamp;
}

/** The schema `ChangeCode`. */
export type ChangeCode = string;

/** The schema `ChangeConfirmationRequest`. */
export interface ChangeConfirmationRequest {
  code: ChangeCode;
  email: EmailAddress;
}

/** The schema `ChangeInvitationRoleRequest`. */
export interface ChangeInvitationRoleRequest {
  role: Role;
}

/** The schema `ChangeRequest`. */
export interface ChangeRequest {
  email: EmailAddress;
}

/** The schema `ChangeRoleRequest`. */
export interface ChangeRoleRequest {
  role: Role;
}

/** The schema `ChangedRole`. */
export interface ChangedRole {
  from: Role;
  to: Role;
}

/** The schema `CloseReason`. */
export type CloseReason = 'session_ended' | 'access_changed' | 'lagging' | 'shutdown' | 'interrupted';

/** The schema `CompletionRequest`. */
export interface CompletionRequest {
  challenge?: string;
  code?: AppCode;
  recovery_code?: RecoveryCode;
}

/** The schema `ConfirmationRequest`. */
export interface ConfirmationRequest {
  code: VerificationCode;
}

/** The schema `CreateOwnRequest`. */
export interface CreateOwnRequest {
  name: WorkspaceName;
}

/** The schema `CreateRequest`. */
export interface CreateRequest {
  name: WorkspaceName;
}

/** The schema `Denial`. */
export interface Denial {
  access?: Access;
  permission?: string;
}

/** The schema `DeviceId`. */
export type DeviceId = string;

/** The schema `DeviceName`. */
export type DeviceName = string;

/** The schema `DeviceTokenIssuedEntry`. */
export interface DeviceTokenIssuedEntry {
  action: 'device_token.issued';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'device_token';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `DisplayName`. */
export type DisplayName = string;

/** The schema `EmailAddress`. */
export type EmailAddress = string;

/** The schema `EmailChange`. */
export interface EmailChange {
  email: EmailAddress;
}

/** The schema `EmailChangeCodeIssuedEntry`. */
export interface EmailChangeCodeIssuedEntry {
  action: 'email_change_code.issued';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'verification_code';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `EmailChangedEntry`. */
export interface EmailChangedEntry {
  action: 'email.changed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `EmailVerification`. */
export interface EmailVerification {
  email: EmailAddress;
}

/** The schema `EmailVerifiedEntry`. */
export interface EmailVerifiedEntry {
  action: 'email.verified';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `EntryClient`. */
export interface EntryClient {
  ip: string;
  user_agent: string | null;
}

/** The schema `Export`. */
export interface Export {
  created_at: Timestamp;
  expires_at: Timestamp;
  id: string;
  ready_at: Timestamp | null;
  size_bytes: number | null;
  state: ExportState;
}

/** The schema `ExportChanged`. */
export interface ExportChanged {
  export_id: string;
}

/** The schema `ExportCompletedEntry`. */
export interface ExportCompletedEntry {
  action: 'export.completed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'export';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ExportDownloadedEntry`. */
export interface ExportDownloadedEntry {
  action: 'export.downloaded';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'export';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ExportFailedEntry`. */
export interface ExportFailedEntry {
  action: 'export.failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'export';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ExportRequestedEntry`. */
export interface ExportRequestedEntry {
  action: 'export.requested';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'export';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ExportState`. */
export type ExportState = 'pending' | 'ready' | 'failed';

/** The schema `Features`. */
export interface Features {
  client_telemetry?: boolean;
  email: boolean;
  files?: boolean;
  invitations?: boolean;
  superadmins?: boolean;
  workspace_creation?: boolean;
}

/** The schema `FieldError`. */
export interface FieldError {
  code: string;
  field: string;
  message: string;
}

/** The schema `File`. */
export interface File {
  content_url: string;
  content_url_expires_at: Timestamp | null;
  created_at: Timestamp;
  id: string;
  media_type: string;
  name: FileName;
  size_bytes: number;
  uploader_id: UserId | null;
  visibility: Visibility;
  workspace_id: WorkspaceId;
}

/** The schema `FileBytes`. */
export type FileBytes = string;

/** The schema `FileChanged`. */
export interface FileChanged {
  file_id: string;
  workspace_id: WorkspaceId;
}

/** The schema `FileDeletedEntry`. */
export interface FileDeletedEntry {
  action: 'file.deleted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'file';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `FileName`. */
export type FileName = string;

/** The schema `FileUploadedEntry`. */
export interface FileUploadedEntry {
  action: 'file.uploaded';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'file';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Identities`. */
export interface Identities {
  password: PasswordIdentity | null;
  providers: ProviderIdentity[];
}

/** The schema `IdentityChanged`. */
export interface IdentityChanged {
  identity_id: string;
}

/** The schema `IdentityCheckFailedEntry`. */
export interface IdentityCheckFailedEntry {
  action: 'identity.check_failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: LinkedProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Invitation`. */
export interface Invitation {
  created_at: Timestamp;
  email: EmailAddress;
  expires_at: Timestamp;
  id: string;
  inviter_id: UserId | null;
  role: Role;
  workspace_id: WorkspaceId;
}

/** The schema `InvitationAcceptedEntry`. */
export interface InvitationAcceptedEntry {
  action: 'invitation.accepted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationCancelledEntry`. */
export interface InvitationCancelledEntry {
  action: 'invitation.cancelled';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationChanged`. */
export interface InvitationChanged {
  invitation_id: string;
  workspace_id: WorkspaceId;
}

/** The schema `InvitationCreatedEntry`. */
export interface InvitationCreatedEntry {
  action: 'invitation.created';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: OfferedRole;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationDeclinedEntry`. */
export interface InvitationDeclinedEntry {
  action: 'invitation.declined';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationResentEntry`. */
export interface InvitationResentEntry {
  action: 'invitation.resent';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationRoleChangedEntry`. */
export interface InvitationRoleChangedEntry {
  action: 'invitation.role_changed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ChangedRole;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InvitationUpdatedEntry`. */
export interface InvitationUpdatedEntry {
  action: 'invitation.updated';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: OfferedRole;
  id: string;
  resource_id: string | null;
  resource_type: 'invitation';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `InviteRequest`. */
export interface InviteRequest {
  email: EmailAddress;
  role: Role;
}

/** The schema `LinkedProvider`. */
export interface LinkedProvider {
  provider: string;
}

/** The schema `LoggedEntry`. */
export interface LoggedEntry {
  action: string;
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: Record<string, unknown>;
  id: string;
  resource_id: string | null;
  resource_type: string;
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Member`. */
export interface Member {
  avatar_url?: string;
  email: EmailAddress;
  joined_at: Timestamp;
  name: DisplayName;
  role: Role;
  user_id: UserId;
}

/** The schema `MemberId`. */
export type MemberId = string;

/** The schema `MemberJoined`. */
export interface MemberJoined {
  user_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `MemberLeft`. */
export interface MemberLeft {
  user_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `MemberLeftEntry`. */
export interface MemberLeftEntry {
  action: 'member.left';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `MemberRemoved`. */
export interface MemberRemoved {
  user_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `MemberRemovedEntry`. */
export interface MemberRemovedEntry {
  action: 'member.removed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `MemberRoleChanged`. */
export interface MemberRoleChanged {
  role: Role;
  user_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `MemberRoleChangedEntry`. */
export interface MemberRoleChangedEntry {
  action: 'member.role_changed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ChangedRole;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `MemberUpdated`. */
export interface MemberUpdated {
  user_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `MembershipCreated`. */
export interface MembershipCreated {
  session_id: SessionId;
  workspace_id: WorkspaceId;
}

/** The schema `NoDetails`. */
export type NoDetails = Record<string, never>;

/** The schema `OfferedRole`. */
export interface OfferedRole {
  role: Role;
}

/** The schema `Password`. */
export type Password = string;

/** The schema `PasswordAddedEntry`. */
export interface PasswordAddedEntry {
  action: 'password.added';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordChangeRequest`. */
export interface PasswordChangeRequest {
  code?: AppCode;
  current_password: string;
  password: Password;
  recovery_code?: RecoveryCode;
}

/** The schema `PasswordChangedEntry`. */
export interface PasswordChangedEntry {
  action: 'password.changed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordCheckFailedEntry`. */
export interface PasswordCheckFailedEntry {
  action: 'password.check_failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordIdentity`. */
export interface PasswordIdentity {
  created_at: Timestamp;
  id: string;
}

/** The schema `PasswordRehashedEntry`. */
export interface PasswordRehashedEntry {
  action: 'password.rehashed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordRemovedEntry`. */
export interface PasswordRemovedEntry {
  action: 'password.removed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordResetCodeIssuedEntry`. */
export interface PasswordResetCodeIssuedEntry {
  action: 'password_reset_code.issued';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'verification_code';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordResetEntry`. */
export interface PasswordResetEntry {
  action: 'password.reset';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PasswordResetFailedEntry`. */
export interface PasswordResetFailedEntry {
  action: 'password_reset.failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PictureDeletedEntry`. */
export interface PictureDeletedEntry {
  action: 'picture.deleted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'picture';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `PictureUploadedEntry`. */
export interface PictureUploadedEntry {
  action: 'picture.uploaded';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'picture';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Problem`. */
export interface Problem {
  code: string;
  detail?: string;
  errors?: FieldError[];
  status: number;
  title: string;
  trace_id: string;
  type: string;
}

/** The schema `Profile`. */
export interface Profile {
  avatar_url?: string;
  email: EmailAddress;
  email_verified: boolean;
  id: UserId;
  name: DisplayName;
}

/** The schema `ProviderIdentity`. */
export interface ProviderIdentity {
  created_at: Timestamp;
  id: string;
  provider: string;
}

/** The schema `ProviderLinkRequest`. */
export interface ProviderLinkRequest {
  code: string;
  code_verifier: string;
  provider: string;
  redirect_uri: string;
}

/** The schema `ProviderLinkedEntry`. */
export interface ProviderLinkedEntry {
  action: 'provider.linked';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: LinkedProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ProviderReauthenticationRequest`. */
export interface ProviderReauthenticationRequest {
  code: string;
  code_verifier: string;
  provider: string;
  recovery_code?: RecoveryCode;
  redirect_uri: string;
  second_factor_code?: AppCode;
}

/** The schema `ProviderSignInRequest`. */
export interface ProviderSignInRequest {
  code: string;
  code_verifier: string;
  device_id?: DeviceId;
  device_name?: DeviceName;
  device_tokens?: string[];
  provider: string;
  redirect_uri: string;
  terms_version?: TermsVersion;
}

/** The schema `ProviderUnlinkedEntry`. */
export interface ProviderUnlinkedEntry {
  action: 'provider.unlinked';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: LinkedProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'identity';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `ReauthenticationRequest`. */
export interface ReauthenticationRequest {
  code?: AppCode;
  password: string;
  recovery_code?: RecoveryCode;
}

/** The schema `ReceivedInvitation`. */
export interface ReceivedInvitation {
  expires_at: Timestamp;
  id: string;
  inviter_name: DisplayName | null;
  role: Role;
  workspace_id: WorkspaceId;
  workspace_name: WorkspaceName;
}

/** The schema `RecoveryCode`. */
export type RecoveryCode = string;

/** The schema `RecoveryCodeUsedEntry`. */
export interface RecoveryCodeUsedEntry {
  action: 'recovery_code.used';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'recovery_code';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `RecoveryCodesIssuedEntry`. */
export interface RecoveryCodesIssuedEntry {
  action: 'recovery_codes.issued';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `RecoveryCodesResponse`. */
export interface RecoveryCodesResponse {
  recovery_codes: string[];
}

/** The schema `RefreshRequest`. */
export interface RefreshRequest {
  refresh_token?: string;
}

/** The schema `RegistrationRequest`. */
export interface RegistrationRequest {
  device_id?: DeviceId;
  device_name?: DeviceName;
  email: EmailAddress;
  name: DisplayName;
  password: Password;
  terms_version?: TermsVersion;
}

/** The schema `RenameRequest`. */
export interface RenameRequest {
  name: WorkspaceName;
}

/** The schema `ResetCode`. */
export type ResetCode = string;

/** The schema `ResetConfirmationRequest`. */
export interface ResetConfirmationRequest {
  code: ResetCode;
  email: EmailAddress;
  password: Password;
  recovery_code?: RecoveryCode;
  second_factor_code?: AppCode;
  terms_version?: TermsVersion;
}

/** The schema `ResetRequest`. */
export interface ResetRequest {
  email: EmailAddress;
}

/** The schema `Role`. */
export type Role = 'owner' | 'admin' | 'member';

/** The schema `SecondFactorCheckFailedEntry`. */
export interface SecondFactorCheckFailedEntry {
  action: 'second_factor.check_failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SecondFactorEnabledEntry`. */
export interface SecondFactorEnabledEntry {
  action: 'second_factor.enabled';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'second_factor';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SecondFactorRemovedEntry`. */
export interface SecondFactorRemovedEntry {
  action: 'second_factor.removed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'second_factor';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SecondFactorSetupStartedEntry`. */
export interface SecondFactorSetupStartedEntry {
  action: 'second_factor.setup_started';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'second_factor';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SecondFactorsChanged`. */
export interface SecondFactorsChanged {
  user_id: UserId;
}

/** The schema `SecondFactorsResponse`. */
export interface SecondFactorsResponse {
  recovery_codes_left: number;
  totp: AppResponse | null;
}

/** The schema `Session`. */
export interface Session {
  access_token_expires_at: Timestamp;
  authenticated_at: Timestamp;
  created_at: Timestamp;
  device_id: DeviceId | null;
  device_name: DeviceName | null;
  email_verification_required: boolean;
  expires_at: Timestamp;
  id: SessionId;
  provider: string | null;
  refresh_token_expires_at: Timestamp;
  second_factor_setup_required: boolean;
  terms_acceptance_due: boolean;
  user_id: UserId;
}

/** The schema `SessionChanged`. */
export interface SessionChanged {
  session_id: SessionId;
}

/** The schema `SessionCreatedEntry`. */
export interface SessionCreatedEntry {
  action: 'session.created';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ThroughProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'session';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SessionEndedEntry`. */
export interface SessionEndedEntry {
  action: 'session.ended';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'session';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SessionId`. */
export type SessionId = string;

/** The schema `SessionItem`. */
export interface SessionItem {
  access_token_expires_at: Timestamp;
  authenticated_at: Timestamp;
  created_at: Timestamp;
  current: boolean;
  device_id: DeviceId | null;
  device_name: DeviceName | null;
  expires_at: Timestamp;
  id: SessionId;
  provider: string | null;
  refresh_token_expires_at: Timestamp;
}

/** The schema `SessionReauthenticatedEntry`. */
export interface SessionReauthenticatedEntry {
  action: 'session.reauthenticated';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ThroughProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'session';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SessionRefreshedEntry`. */
export interface SessionRefreshedEntry {
  action: 'session.refreshed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'session';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SessionResponse`. */
export interface SessionResponse {
  access_token?: string;
  access_token_expires_at: Timestamp;
  authenticated_at: Timestamp;
  created_at: Timestamp;
  device_id: DeviceId | null;
  device_name: DeviceName | null;
  device_token?: string;
  email_verification_required: boolean;
  expires_at: Timestamp;
  id: SessionId;
  provider: string | null;
  refresh_token?: string;
  refresh_token_expires_at: Timestamp;
  second_factor_setup_required: boolean;
  terms_acceptance_due: boolean;
  user_id: UserId;
}

/** The schema `SessionReuseDetectedEntry`. */
export interface SessionReuseDetectedEntry {
  action: 'session.reuse_detected';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'session';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SetupConfirmationRequest`. */
export interface SetupConfirmationRequest {
  code: AppCode;
}

/** The schema `SetupResponse`. */
export interface SetupResponse {
  expires_at: Timestamp;
  secret: string;
  uri: string;
}

/** The schema `SignInChallengedEntry`. */
export interface SignInChallengedEntry {
  action: 'sign_in.challenged';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ThroughProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SignInClient`. */
export interface SignInClient {
  client_id: string;
  redirect_uris: string[];
}

/** The schema `SignInFailedEntry`. */
export interface SignInFailedEntry {
  action: 'sign_in.failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SignInProvider`. */
export interface SignInProvider {
  authorization_endpoint: string;
  clients: SignInClient[];
  name: string;
  provider: string;
  scopes: string[];
}

/** The schema `SignInRequest`. */
export interface SignInRequest {
  device_id?: DeviceId;
  device_name?: DeviceName;
  device_token?: string;
  email: EmailAddress;
  password: string;
}

/** The schema `StreamBeat`. */
export type StreamBeat = Record<string, never>;

/** The schema `StreamClosed`. */
export interface StreamClosed {
  reason: CloseReason;
}

/** The schema `StreamOpened`. */
export interface StreamOpened {
  heartbeat_seconds: number;
  truncated: boolean;
}

/** The schema `SuperadminAddedEntry`. */
export interface SuperadminAddedEntry {
  action: 'superadmin.added';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SuperadminChanged`. */
export interface SuperadminChanged {
  user_id: UserId;
}

/** The schema `SuperadminRemovedEntry`. */
export interface SuperadminRemovedEntry {
  action: 'superadmin.removed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `SuperadminStanding`. */
export interface SuperadminStanding {
  superadmin: boolean;
}

/** The schema `TelemetryConsent`. */
export interface TelemetryConsent {
  consented: boolean;
}

/** The schema `TelemetryConsentChoice`. */
export interface TelemetryConsentChoice {
  consented: boolean;
}

/** The schema `TelemetryConsentRequest`. */
export interface TelemetryConsentRequest {
  consented: boolean;
}

/** The schema `TelemetryConsentUpdated`. */
export interface TelemetryConsentUpdated {
  consented: boolean;
}

/** The schema `TelemetryConsentUpdatedEntry`. */
export interface TelemetryConsentUpdatedEntry {
  action: 'telemetry_consent.updated';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: TelemetryConsentChoice;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `TermsAcceptance`. */
export interface TermsAcceptance {
  version: TermsVersion;
}

/** The schema `TermsAcceptanceRequest`. */
export interface TermsAcceptanceRequest {
  version: TermsVersion;
}

/** The schema `TermsAccepted`. */
export interface TermsAccepted {
  version: TermsVersion;
}

/** The schema `TermsAcceptedEntry`. */
export interface TermsAcceptedEntry {
  action: 'terms.accepted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: TermsAcceptance;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `TermsOfService`. */
export interface TermsOfService {
  url: string;
  version: string;
}

/** The schema `TermsVersion`. */
export type TermsVersion = string;

/** The schema `ThroughProvider`. */
export interface ThroughProvider {
  provider?: string;
}

/** The schema `Timestamp`. */
export type Timestamp = string;

/** The schema `TransferAnyRequest`. */
export interface TransferAnyRequest {
  email: EmailAddress;
}

/** The schema `TransferRequest`. */
export interface TransferRequest {
  user_id: MemberId;
}

/** The schema `UserCreatedEntry`. */
export interface UserCreatedEntry {
  action: 'user.created';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `UserFile`. */
export interface UserFile {
  content_url: string;
  content_url_expires_at: Timestamp | null;
  created_at: Timestamp;
  id: string;
  media_type: string;
  name: FileName;
  size_bytes: number;
  user_id: UserId;
  visibility: Visibility;
}

/** The schema `UserFileChanged`. */
export interface UserFileChanged {
  file_id: string;
}

/** The schema `UserFileDeletedEntry`. */
export interface UserFileDeletedEntry {
  action: 'user_file.deleted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user_file';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `UserFileUploadedEntry`. */
export interface UserFileUploadedEntry {
  action: 'user_file.uploaded';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user_file';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `UserId`. */
export type UserId = string;

/** The schema `UserRegisteredEntry`. */
export interface UserRegisteredEntry {
  action: 'user.registered';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: ThroughProvider;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `UserRenameRequest`. */
export interface UserRenameRequest {
  name: DisplayName;
}

/** The schema `UserRenamedEntry`. */
export interface UserRenamedEntry {
  action: 'user.renamed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'user';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `UserTerms`. */
export interface UserTerms {
  accepted_at: Timestamp | null;
  url: string;
  version: TermsVersion;
}

/** The schema `UserUpdated`. */
export interface UserUpdated {
  user_id: UserId;
}

/** The schema `VerificationCode`. */
export type VerificationCode = string;

/** The schema `VerificationCodeCheckFailedEntry`. */
export interface VerificationCodeCheckFailedEntry {
  action: 'verification_code.check_failed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'verification_code';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `VerificationCodeIssuedEntry`. */
export interface VerificationCodeIssuedEntry {
  action: 'verification_code.issued';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'verification_code';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `Visibility`. */
export type Visibility = 'private' | 'public';

/** The schema `Workspace`. */
export interface Workspace {
  created_at: Timestamp;
  id: WorkspaceId;
  name: WorkspaceName;
  permissions: string[];
  picture_url?: string;
  role: Role;
}

/** The schema `WorkspaceCreatedEntry`. */
export interface WorkspaceCreatedEntry {
  action: 'workspace.created';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: Acted;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `WorkspaceDeletedEntry`. */
export interface WorkspaceDeletedEntry {
  action: 'workspace.deleted';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: Acted;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `WorkspaceId`. */
export type WorkspaceId = string;

/** The schema `WorkspaceItem`. */
export interface WorkspaceItem {
  id: WorkspaceId;
  joined_at: Timestamp;
  name: WorkspaceName;
  permissions: string[];
  picture_url?: string;
  role: Role;
}

/** The schema `WorkspaceName`. */
export type WorkspaceName = string;

/** The schema `WorkspaceOverview`. */
export interface WorkspaceOverview {
  created_at: Timestamp;
  id: WorkspaceId;
  member_count: number;
  name: WorkspaceName;
  owner: WorkspaceOwner;
}

/** The schema `WorkspaceOwner`. */
export interface WorkspaceOwner {
  email: EmailAddress;
  name: DisplayName;
  user_id: UserId;
}

/** The schema `WorkspaceRenamedEntry`. */
export interface WorkspaceRenamedEntry {
  action: 'workspace.renamed';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: NoDetails;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `WorkspaceTransferred`. */
export interface WorkspaceTransferred {
  owner_id: UserId;
  previous_owner_id: UserId;
  workspace_id: WorkspaceId;
}

/** The schema `WorkspaceTransferredEntry`. */
export interface WorkspaceTransferredEntry {
  action: 'workspace.transferred';
  actor_user_id: UserId | null;
  client: EntryClient | null;
  created_at: Timestamp;
  details: Acted;
  id: string;
  resource_id: string | null;
  resource_type: 'workspace';
  target_user_id: UserId | null;
  trace_id: string | null;
  workspace_id: WorkspaceId | null;
}

/** The schema `WorkspaceUpdated`. */
export interface WorkspaceUpdated {
  workspace_id: WorkspaceId;
}
