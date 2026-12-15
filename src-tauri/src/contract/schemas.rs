//! The schemas of the copy of the contract, as `just contract` makes them (ARCH-04). Each type
//! and each field names the schema or the field that it is made from, which the copy says the
//! meaning of.

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{Fields, Json, NonNegative32, NonNegative64, Secret, Uuid};

/// A page of a list: each schema of the copy whose name starts with `List_`, of the schema that
/// the rest of its name names.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct List<T> {
    /// `items`.
    pub items: Vec<T>,
    /// `next_cursor`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub next_cursor: Option<String>,
}

/// The schema `Accepted`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Accepted {
    /// `role`.
    pub role: Role,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `Access`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Access {
    /// `superadmin`.
    #[serde(rename = "superadmin")]
    Superadmin,
}

/// The schema `AccessDeniedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AccessDeniedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: Denial,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: AccessDeniedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `AccessDeniedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AccessDeniedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
    /// `deployment`.
    #[serde(rename = "deployment")]
    Deployment,
}

/// The schema `Acted`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Acted {
    /// `access`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access: Option<Access>,
}

/// The schema `AddPasswordRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AddPasswordRequest {
    /// `password`.
    pub password: Password,
}

/// The schema `AddressedInvitation`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AddressedInvitation {
    /// `invitation_id`.
    pub invitation_id: Uuid,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `AppCode`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct AppCode(pub String);

/// The schema `AppResponse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AppResponse {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `last_used_at`.
    pub last_used_at: Timestamp,
}

/// The schema `AuditEntry`, by the value of its field `action`. It is read from an object alone
/// (`union` of `objects.rs`), and each member through `object`, where serde reads a union from a
/// list too.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(remote = "Self", tag = "action")]
pub enum AuditEntry {
    /// `access.denied`.
    #[serde(rename = "access.denied")]
    #[serde(deserialize_with = "super::object")]
    AccessDenied(AccessDeniedEntry),
    /// `avatar.copied`.
    #[serde(rename = "avatar.copied")]
    #[serde(deserialize_with = "super::object")]
    AvatarCopied(AvatarCopiedEntry),
    /// `avatar.deleted`.
    #[serde(rename = "avatar.deleted")]
    #[serde(deserialize_with = "super::object")]
    AvatarDeleted(AvatarDeletedEntry),
    /// `avatar.uploaded`.
    #[serde(rename = "avatar.uploaded")]
    #[serde(deserialize_with = "super::object")]
    AvatarUploaded(AvatarUploadedEntry),
    /// `device_token.issued`.
    #[serde(rename = "device_token.issued")]
    #[serde(deserialize_with = "super::object")]
    DeviceTokenIssued(DeviceTokenIssuedEntry),
    /// `email.changed`.
    #[serde(rename = "email.changed")]
    #[serde(deserialize_with = "super::object")]
    EmailChanged(EmailChangedEntry),
    /// `email.verified`.
    #[serde(rename = "email.verified")]
    #[serde(deserialize_with = "super::object")]
    EmailVerified(EmailVerifiedEntry),
    /// `email_change_code.issued`.
    #[serde(rename = "email_change_code.issued")]
    #[serde(deserialize_with = "super::object")]
    EmailChangeCodeIssued(EmailChangeCodeIssuedEntry),
    /// `export.completed`.
    #[serde(rename = "export.completed")]
    #[serde(deserialize_with = "super::object")]
    ExportCompleted(ExportCompletedEntry),
    /// `export.downloaded`.
    #[serde(rename = "export.downloaded")]
    #[serde(deserialize_with = "super::object")]
    ExportDownloaded(ExportDownloadedEntry),
    /// `export.failed`.
    #[serde(rename = "export.failed")]
    #[serde(deserialize_with = "super::object")]
    ExportFailed(ExportFailedEntry),
    /// `export.requested`.
    #[serde(rename = "export.requested")]
    #[serde(deserialize_with = "super::object")]
    ExportRequested(ExportRequestedEntry),
    /// `file.deleted`.
    #[serde(rename = "file.deleted")]
    #[serde(deserialize_with = "super::object")]
    FileDeleted(FileDeletedEntry),
    /// `file.uploaded`.
    #[serde(rename = "file.uploaded")]
    #[serde(deserialize_with = "super::object")]
    FileUploaded(FileUploadedEntry),
    /// `identity.check_failed`.
    #[serde(rename = "identity.check_failed")]
    #[serde(deserialize_with = "super::object")]
    IdentityCheckFailed(IdentityCheckFailedEntry),
    /// `invitation.accepted`.
    #[serde(rename = "invitation.accepted")]
    #[serde(deserialize_with = "super::object")]
    InvitationAccepted(InvitationAcceptedEntry),
    /// `invitation.cancelled`.
    #[serde(rename = "invitation.cancelled")]
    #[serde(deserialize_with = "super::object")]
    InvitationCancelled(InvitationCancelledEntry),
    /// `invitation.created`.
    #[serde(rename = "invitation.created")]
    #[serde(deserialize_with = "super::object")]
    InvitationCreated(InvitationCreatedEntry),
    /// `invitation.declined`.
    #[serde(rename = "invitation.declined")]
    #[serde(deserialize_with = "super::object")]
    InvitationDeclined(InvitationDeclinedEntry),
    /// `invitation.resent`.
    #[serde(rename = "invitation.resent")]
    #[serde(deserialize_with = "super::object")]
    InvitationResent(InvitationResentEntry),
    /// `invitation.role_changed`.
    #[serde(rename = "invitation.role_changed")]
    #[serde(deserialize_with = "super::object")]
    InvitationRoleChanged(InvitationRoleChangedEntry),
    /// `invitation.updated`.
    #[serde(rename = "invitation.updated")]
    #[serde(deserialize_with = "super::object")]
    InvitationUpdated(InvitationUpdatedEntry),
    /// `member.left`.
    #[serde(rename = "member.left")]
    #[serde(deserialize_with = "super::object")]
    MemberLeft(MemberLeftEntry),
    /// `member.removed`.
    #[serde(rename = "member.removed")]
    #[serde(deserialize_with = "super::object")]
    MemberRemoved(MemberRemovedEntry),
    /// `member.role_changed`.
    #[serde(rename = "member.role_changed")]
    #[serde(deserialize_with = "super::object")]
    MemberRoleChanged(MemberRoleChangedEntry),
    /// `password.added`.
    #[serde(rename = "password.added")]
    #[serde(deserialize_with = "super::object")]
    PasswordAdded(PasswordAddedEntry),
    /// `password.changed`.
    #[serde(rename = "password.changed")]
    #[serde(deserialize_with = "super::object")]
    PasswordChanged(PasswordChangedEntry),
    /// `password.check_failed`.
    #[serde(rename = "password.check_failed")]
    #[serde(deserialize_with = "super::object")]
    PasswordCheckFailed(PasswordCheckFailedEntry),
    /// `password.rehashed`.
    #[serde(rename = "password.rehashed")]
    #[serde(deserialize_with = "super::object")]
    PasswordRehashed(PasswordRehashedEntry),
    /// `password.removed`.
    #[serde(rename = "password.removed")]
    #[serde(deserialize_with = "super::object")]
    PasswordRemoved(PasswordRemovedEntry),
    /// `password.reset`.
    #[serde(rename = "password.reset")]
    #[serde(deserialize_with = "super::object")]
    PasswordReset(PasswordResetEntry),
    /// `password_reset.failed`.
    #[serde(rename = "password_reset.failed")]
    #[serde(deserialize_with = "super::object")]
    PasswordResetFailed(PasswordResetFailedEntry),
    /// `password_reset_code.issued`.
    #[serde(rename = "password_reset_code.issued")]
    #[serde(deserialize_with = "super::object")]
    PasswordResetCodeIssued(PasswordResetCodeIssuedEntry),
    /// `picture.deleted`.
    #[serde(rename = "picture.deleted")]
    #[serde(deserialize_with = "super::object")]
    PictureDeleted(PictureDeletedEntry),
    /// `picture.uploaded`.
    #[serde(rename = "picture.uploaded")]
    #[serde(deserialize_with = "super::object")]
    PictureUploaded(PictureUploadedEntry),
    /// `provider.linked`.
    #[serde(rename = "provider.linked")]
    #[serde(deserialize_with = "super::object")]
    ProviderLinked(ProviderLinkedEntry),
    /// `provider.unlinked`.
    #[serde(rename = "provider.unlinked")]
    #[serde(deserialize_with = "super::object")]
    ProviderUnlinked(ProviderUnlinkedEntry),
    /// `recovery_code.used`.
    #[serde(rename = "recovery_code.used")]
    #[serde(deserialize_with = "super::object")]
    RecoveryCodeUsed(RecoveryCodeUsedEntry),
    /// `recovery_codes.issued`.
    #[serde(rename = "recovery_codes.issued")]
    #[serde(deserialize_with = "super::object")]
    RecoveryCodesIssued(RecoveryCodesIssuedEntry),
    /// `second_factor.check_failed`.
    #[serde(rename = "second_factor.check_failed")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorCheckFailed(SecondFactorCheckFailedEntry),
    /// `second_factor.enabled`.
    #[serde(rename = "second_factor.enabled")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorEnabled(SecondFactorEnabledEntry),
    /// `second_factor.removed`.
    #[serde(rename = "second_factor.removed")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorRemoved(SecondFactorRemovedEntry),
    /// `second_factor.setup_started`.
    #[serde(rename = "second_factor.setup_started")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorSetupStarted(SecondFactorSetupStartedEntry),
    /// `session.created`.
    #[serde(rename = "session.created")]
    #[serde(deserialize_with = "super::object")]
    SessionCreated(SessionCreatedEntry),
    /// `session.ended`.
    #[serde(rename = "session.ended")]
    #[serde(deserialize_with = "super::object")]
    SessionEnded(SessionEndedEntry),
    /// `session.reauthenticated`.
    #[serde(rename = "session.reauthenticated")]
    #[serde(deserialize_with = "super::object")]
    SessionReauthenticated(SessionReauthenticatedEntry),
    /// `session.refreshed`.
    #[serde(rename = "session.refreshed")]
    #[serde(deserialize_with = "super::object")]
    SessionRefreshed(SessionRefreshedEntry),
    /// `session.reuse_detected`.
    #[serde(rename = "session.reuse_detected")]
    #[serde(deserialize_with = "super::object")]
    SessionReuseDetected(SessionReuseDetectedEntry),
    /// `sign_in.challenged`.
    #[serde(rename = "sign_in.challenged")]
    #[serde(deserialize_with = "super::object")]
    SignInChallenged(SignInChallengedEntry),
    /// `sign_in.failed`.
    #[serde(rename = "sign_in.failed")]
    #[serde(deserialize_with = "super::object")]
    SignInFailed(SignInFailedEntry),
    /// `superadmin.added`.
    #[serde(rename = "superadmin.added")]
    #[serde(deserialize_with = "super::object")]
    SuperadminAdded(SuperadminAddedEntry),
    /// `superadmin.removed`.
    #[serde(rename = "superadmin.removed")]
    #[serde(deserialize_with = "super::object")]
    SuperadminRemoved(SuperadminRemovedEntry),
    /// `telemetry_consent.updated`.
    #[serde(rename = "telemetry_consent.updated")]
    #[serde(deserialize_with = "super::object")]
    TelemetryConsentUpdated(TelemetryConsentUpdatedEntry),
    /// `terms.accepted`.
    #[serde(rename = "terms.accepted")]
    #[serde(deserialize_with = "super::object")]
    TermsAccepted(TermsAcceptedEntry),
    /// `user.created`.
    #[serde(rename = "user.created")]
    #[serde(deserialize_with = "super::object")]
    UserCreated(UserCreatedEntry),
    /// `user.registered`.
    #[serde(rename = "user.registered")]
    #[serde(deserialize_with = "super::object")]
    UserRegistered(UserRegisteredEntry),
    /// `user.renamed`.
    #[serde(rename = "user.renamed")]
    #[serde(deserialize_with = "super::object")]
    UserRenamed(UserRenamedEntry),
    /// `user_file.deleted`.
    #[serde(rename = "user_file.deleted")]
    #[serde(deserialize_with = "super::object")]
    UserFileDeleted(UserFileDeletedEntry),
    /// `user_file.uploaded`.
    #[serde(rename = "user_file.uploaded")]
    #[serde(deserialize_with = "super::object")]
    UserFileUploaded(UserFileUploadedEntry),
    /// `verification_code.check_failed`.
    #[serde(rename = "verification_code.check_failed")]
    #[serde(deserialize_with = "super::object")]
    VerificationCodeCheckFailed(VerificationCodeCheckFailedEntry),
    /// `verification_code.issued`.
    #[serde(rename = "verification_code.issued")]
    #[serde(deserialize_with = "super::object")]
    VerificationCodeIssued(VerificationCodeIssuedEntry),
    /// `workspace.created`.
    #[serde(rename = "workspace.created")]
    #[serde(deserialize_with = "super::object")]
    WorkspaceCreated(WorkspaceCreatedEntry),
    /// `workspace.deleted`.
    #[serde(rename = "workspace.deleted")]
    #[serde(deserialize_with = "super::object")]
    WorkspaceDeleted(WorkspaceDeletedEntry),
    /// `workspace.renamed`.
    #[serde(rename = "workspace.renamed")]
    #[serde(deserialize_with = "super::object")]
    WorkspaceRenamed(WorkspaceRenamedEntry),
    /// `workspace.transferred`.
    #[serde(rename = "workspace.transferred")]
    #[serde(deserialize_with = "super::object")]
    WorkspaceTransferred(WorkspaceTransferredEntry),
}

impl<'de> Deserialize<'de> for AuditEntry {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        super::union(deserializer, Self::deserialize)
    }
}

impl Serialize for AuditEntry {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        Self::serialize(self, serializer)
    }
}

/// The schema `AvatarCopiedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AvatarCopiedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: AvatarCopiedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `AvatarCopiedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AvatarCopiedEntryResourceType {
    /// `avatar`.
    #[serde(rename = "avatar")]
    Avatar,
}

/// The schema `AvatarDeletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AvatarDeletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: AvatarDeletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `AvatarDeletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AvatarDeletedEntryResourceType {
    /// `avatar`.
    #[serde(rename = "avatar")]
    Avatar,
}

/// The schema `AvatarUploadedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AvatarUploadedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: AvatarUploadedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `AvatarUploadedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AvatarUploadedEntryResourceType {
    /// `avatar`.
    #[serde(rename = "avatar")]
    Avatar,
}

/// The schema `BatchJson`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BatchJson {}

/// The schema `BatchTakenJson`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BatchTakenJson {}

/// The schema `Capabilities`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Capabilities {
    /// `features`.
    pub features: Features,
    /// `sign_in_providers`.
    pub sign_in_providers: Vec<SignInProvider>,
    /// `terms_of_service`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub terms_of_service: Option<TermsOfService>,
}

/// The schema `ChallengeResponse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ChallengeResponse {
    /// `challenge`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub challenge: Option<String>,
    /// `expires_at`.
    pub expires_at: Timestamp,
}

/// The schema `ChangeCode`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct ChangeCode(pub String);

/// The schema `ChangeConfirmationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ChangeConfirmationRequest {
    /// `code`.
    pub code: ChangeCode,
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `ChangeInvitationRoleRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ChangeInvitationRoleRequest {
    /// `role`.
    pub role: Role,
}

/// The schema `ChangeRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ChangeRequest {
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `ChangeRoleRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ChangeRoleRequest {
    /// `role`.
    pub role: Role,
}

/// The schema `ChangedRole`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ChangedRole {
    /// `from`.
    pub from: Role,
    /// `to`.
    pub to: Role,
}

/// The schema `CloseReason`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum CloseReason {
    /// `session_ended`.
    #[serde(rename = "session_ended")]
    SessionEnded,
    /// `access_changed`.
    #[serde(rename = "access_changed")]
    AccessChanged,
    /// `lagging`.
    #[serde(rename = "lagging")]
    Lagging,
    /// `shutdown`.
    #[serde(rename = "shutdown")]
    Shutdown,
    /// `interrupted`.
    #[serde(rename = "interrupted")]
    Interrupted,
}

/// The schema `CompletionRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CompletionRequest {
    /// `challenge`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub challenge: Option<String>,
    /// `code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<AppCode>,
    /// `recovery_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code: Option<RecoveryCode>,
}

/// The schema `ConfirmationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ConfirmationRequest {
    /// `code`.
    pub code: VerificationCode,
}

/// The schema `CreateOwnRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateOwnRequest {
    /// `name`.
    pub name: WorkspaceName,
}

/// The schema `CreateRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateRequest {
    /// `name`.
    pub name: WorkspaceName,
}

/// The schema `Denial`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Denial {
    /// `access`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access: Option<Access>,
    /// `permission`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permission: Option<String>,
}

/// The schema `DeviceId`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct DeviceId(pub String);

/// The schema `DeviceName`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct DeviceName(pub String);

/// The schema `DeviceTokenIssuedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DeviceTokenIssuedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: DeviceTokenIssuedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `DeviceTokenIssuedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum DeviceTokenIssuedEntryResourceType {
    /// `device_token`.
    #[serde(rename = "device_token")]
    DeviceToken,
}

/// The schema `DisplayName`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct DisplayName(pub String);

/// The schema `EmailAddress`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct EmailAddress(pub String);

/// The schema `EmailChange`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailChange {
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `EmailChangeCodeIssuedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailChangeCodeIssuedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: EmailChangeCodeIssuedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `EmailChangeCodeIssuedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum EmailChangeCodeIssuedEntryResourceType {
    /// `verification_code`.
    #[serde(rename = "verification_code")]
    VerificationCode,
}

/// The schema `EmailChangedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailChangedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: EmailChangedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `EmailChangedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum EmailChangedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `EmailVerification`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailVerification {
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `EmailVerifiedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailVerifiedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: EmailVerifiedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `EmailVerifiedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum EmailVerifiedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `EntryClient`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EntryClient {
    /// `ip`.
    pub ip: String,
    /// `user_agent`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub user_agent: Option<String>,
}

/// The schema `Export`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Export {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `ready_at`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub ready_at: Option<Timestamp>,
    /// `size_bytes`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub size_bytes: Option<NonNegative64>,
    /// `state`.
    pub state: ExportState,
}

/// The schema `ExportChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportChanged {
    /// `export_id`.
    pub export_id: Uuid,
}

/// The schema `ExportCompletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportCompletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ExportCompletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ExportCompletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ExportCompletedEntryResourceType {
    /// `export`.
    #[serde(rename = "export")]
    Export,
}

/// The schema `ExportDownloadedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportDownloadedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ExportDownloadedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ExportDownloadedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ExportDownloadedEntryResourceType {
    /// `export`.
    #[serde(rename = "export")]
    Export,
}

/// The schema `ExportFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ExportFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ExportFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ExportFailedEntryResourceType {
    /// `export`.
    #[serde(rename = "export")]
    Export,
}

/// The schema `ExportRequestedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportRequestedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ExportRequestedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ExportRequestedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ExportRequestedEntryResourceType {
    /// `export`.
    #[serde(rename = "export")]
    Export,
}

/// The schema `ExportState`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ExportState {
    /// `pending`.
    #[serde(rename = "pending")]
    Pending,
    /// `ready`.
    #[serde(rename = "ready")]
    Ready,
    /// `failed`.
    #[serde(rename = "failed")]
    Failed,
}

/// The schema `Features`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Features {
    /// `client_telemetry`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_telemetry: Option<bool>,
    /// `email`.
    pub email: bool,
    /// `files`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files: Option<bool>,
    /// `invitations`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub invitations: Option<bool>,
    /// `superadmins`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub superadmins: Option<bool>,
    /// `workspace_creation`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub workspace_creation: Option<bool>,
}

/// The schema `FieldError`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FieldError {
    /// `code`.
    pub code: String,
    /// `field`.
    pub field: String,
    /// `message`.
    pub message: String,
}

/// The schema `File`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct File {
    /// `content_url`.
    pub content_url: String,
    /// `content_url_expires_at`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub content_url_expires_at: Option<Timestamp>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `media_type`.
    pub media_type: String,
    /// `name`.
    pub name: FileName,
    /// `size_bytes`.
    pub size_bytes: NonNegative64,
    /// `uploader_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub uploader_id: Option<UserId>,
    /// `visibility`.
    pub visibility: Visibility,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `FileBytes`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct FileBytes(pub String);

/// The schema `FileChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileChanged {
    /// `file_id`.
    pub file_id: Uuid,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `FileDeletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileDeletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: FileDeletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `FileDeletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum FileDeletedEntryResourceType {
    /// `file`.
    #[serde(rename = "file")]
    File,
}

/// The schema `FileName`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct FileName(pub String);

/// The schema `FileUploadedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileUploadedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: FileUploadedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `FileUploadedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum FileUploadedEntryResourceType {
    /// `file`.
    #[serde(rename = "file")]
    File,
}

/// The schema `Identities`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Identities {
    /// `password`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub password: Option<PasswordIdentity>,
    /// `providers`.
    pub providers: Vec<ProviderIdentity>,
}

/// The schema `IdentityChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IdentityChanged {
    /// `identity_id`.
    pub identity_id: Uuid,
}

/// The schema `IdentityCheckFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IdentityCheckFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: LinkedProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: IdentityCheckFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `IdentityCheckFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum IdentityCheckFailedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `Invitation`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Invitation {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `email`.
    pub email: EmailAddress,
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `inviter_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub inviter_id: Option<UserId>,
    /// `role`.
    pub role: Role,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `InvitationAcceptedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationAcceptedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationAcceptedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationAcceptedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationAcceptedEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationCancelledEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationCancelledEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationCancelledEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationCancelledEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationCancelledEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationChanged {
    /// `invitation_id`.
    pub invitation_id: Uuid,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `InvitationCreatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationCreatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: OfferedRole,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationCreatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationCreatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationCreatedEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationDeclinedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationDeclinedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationDeclinedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationDeclinedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationDeclinedEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationResentEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationResentEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationResentEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationResentEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationResentEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationRoleChangedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationRoleChangedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ChangedRole,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationRoleChangedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationRoleChangedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationRoleChangedEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InvitationUpdatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationUpdatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: OfferedRole,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: InvitationUpdatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `InvitationUpdatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum InvitationUpdatedEntryResourceType {
    /// `invitation`.
    #[serde(rename = "invitation")]
    Invitation,
}

/// The schema `InviteRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct InviteRequest {
    /// `email`.
    pub email: EmailAddress,
    /// `role`.
    pub role: Role,
}

/// The schema `LinkedProvider`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LinkedProvider {
    /// `provider`.
    pub provider: String,
}

/// The schema `LoggedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LoggedEntry {
    /// `action`.
    pub action: String,
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: Fields<Json>,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: String,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// The schema `Member`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Member {
    /// `avatar_url`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    /// `email`.
    pub email: EmailAddress,
    /// `joined_at`.
    pub joined_at: Timestamp,
    /// `name`.
    pub name: DisplayName,
    /// `role`.
    pub role: Role,
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `MemberId`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct MemberId(pub Uuid);

/// The schema `MemberJoined`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberJoined {
    /// `user_id`.
    pub user_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `MemberLeft`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberLeft {
    /// `user_id`.
    pub user_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `MemberLeftEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberLeftEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: MemberLeftEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `MemberLeftEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum MemberLeftEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `MemberRemoved`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRemoved {
    /// `user_id`.
    pub user_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `MemberRemovedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRemovedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: MemberRemovedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `MemberRemovedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum MemberRemovedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `MemberRoleChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRoleChanged {
    /// `role`.
    pub role: Role,
    /// `user_id`.
    pub user_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `MemberRoleChangedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRoleChangedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ChangedRole,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: MemberRoleChangedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `MemberRoleChangedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum MemberRoleChangedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `MemberUpdated`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberUpdated {
    /// `user_id`.
    pub user_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `MembershipCreated`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MembershipCreated {
    /// `session_id`.
    pub session_id: SessionId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `NoDetails`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct NoDetails {}

/// The schema `OfferedRole`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct OfferedRole {
    /// `role`.
    pub role: Role,
}

/// The schema `Password`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Password(pub String);

/// The schema `PasswordAddedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordAddedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordAddedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordAddedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordAddedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `PasswordChangeRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PasswordChangeRequest {
    /// `code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<AppCode>,
    /// `current_password`.
    pub current_password: String,
    /// `password`.
    pub password: Password,
    /// `recovery_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code: Option<RecoveryCode>,
}

/// The schema `PasswordChangedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordChangedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordChangedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordChangedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordChangedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `PasswordCheckFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordCheckFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordCheckFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordCheckFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordCheckFailedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `PasswordIdentity`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordIdentity {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: Uuid,
}

/// The schema `PasswordRehashedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordRehashedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordRehashedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordRehashedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordRehashedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `PasswordRemovedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordRemovedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordRemovedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordRemovedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordRemovedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `PasswordResetCodeIssuedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordResetCodeIssuedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordResetCodeIssuedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordResetCodeIssuedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordResetCodeIssuedEntryResourceType {
    /// `verification_code`.
    #[serde(rename = "verification_code")]
    VerificationCode,
}

/// The schema `PasswordResetEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordResetEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordResetEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordResetEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordResetEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `PasswordResetFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PasswordResetFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PasswordResetFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PasswordResetFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PasswordResetFailedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `PictureDeletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PictureDeletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PictureDeletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PictureDeletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PictureDeletedEntryResourceType {
    /// `picture`.
    #[serde(rename = "picture")]
    Picture,
}

/// The schema `PictureUploadedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PictureUploadedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: PictureUploadedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `PictureUploadedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PictureUploadedEntryResourceType {
    /// `picture`.
    #[serde(rename = "picture")]
    Picture,
}

/// The schema `Problem`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Problem {
    /// `code`.
    pub code: String,
    /// `detail`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    /// `errors`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub errors: Option<Vec<FieldError>>,
    /// `status`.
    pub status: NonNegative32,
    /// `title`.
    pub title: String,
    /// `trace_id`.
    pub trace_id: String,
    /// `type`.
    pub r#type: String,
}

/// The schema `Profile`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Profile {
    /// `avatar_url`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    /// `email`.
    pub email: EmailAddress,
    /// `email_verified`.
    pub email_verified: bool,
    /// `id`.
    pub id: UserId,
    /// `name`.
    pub name: DisplayName,
}

/// The schema `ProviderIdentity`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ProviderIdentity {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `provider`.
    pub provider: String,
}

/// The schema `ProviderLinkRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProviderLinkRequest {
    /// `code`.
    pub code: String,
    /// `code_verifier`.
    pub code_verifier: String,
    /// `provider`.
    pub provider: String,
    /// `redirect_uri`.
    pub redirect_uri: String,
}

/// The schema `ProviderLinkedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ProviderLinkedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: LinkedProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ProviderLinkedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ProviderLinkedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ProviderLinkedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `ProviderReauthenticationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProviderReauthenticationRequest {
    /// `code`.
    pub code: String,
    /// `code_verifier`.
    pub code_verifier: String,
    /// `provider`.
    pub provider: String,
    /// `recovery_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code: Option<RecoveryCode>,
    /// `redirect_uri`.
    pub redirect_uri: String,
    /// `second_factor_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub second_factor_code: Option<AppCode>,
}

/// The schema `ProviderSignInRequest`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProviderSignInRequest {
    /// `code`.
    pub code: String,
    /// `code_verifier`.
    pub code_verifier: String,
    /// `device_id`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_name: Option<DeviceName>,
    /// `device_tokens`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(serialize_with = "super::expose")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_tokens: Option<Vec<Secret>>,
    /// `provider`.
    pub provider: String,
    /// `redirect_uri`.
    pub redirect_uri: String,
    /// `terms_version`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub terms_version: Option<TermsVersion>,
}

/// The schema `ProviderUnlinkedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ProviderUnlinkedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: LinkedProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: ProviderUnlinkedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `ProviderUnlinkedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ProviderUnlinkedEntryResourceType {
    /// `identity`.
    #[serde(rename = "identity")]
    Identity,
}

/// The schema `ReauthenticationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReauthenticationRequest {
    /// `code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<AppCode>,
    /// `password`.
    pub password: String,
    /// `recovery_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code: Option<RecoveryCode>,
}

/// The schema `ReceivedInvitation`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ReceivedInvitation {
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `inviter_name`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub inviter_name: Option<DisplayName>,
    /// `role`.
    pub role: Role,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
    /// `workspace_name`.
    pub workspace_name: WorkspaceName,
}

/// The schema `RecoveryCode`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct RecoveryCode(pub String);

/// The schema `RecoveryCodeUsedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RecoveryCodeUsedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: RecoveryCodeUsedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `RecoveryCodeUsedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum RecoveryCodeUsedEntryResourceType {
    /// `recovery_code`.
    #[serde(rename = "recovery_code")]
    RecoveryCode,
}

/// The schema `RecoveryCodesIssuedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RecoveryCodesIssuedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: RecoveryCodesIssuedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `RecoveryCodesIssuedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum RecoveryCodesIssuedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `RecoveryCodesResponse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RecoveryCodesResponse {
    /// `recovery_codes`.
    pub recovery_codes: Vec<String>,
}

/// The schema `RefreshRequest`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RefreshRequest {
    /// `refresh_token`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(serialize_with = "super::expose")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub refresh_token: Option<Secret>,
}

/// The schema `RegistrationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RegistrationRequest {
    /// `device_id`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_name: Option<DeviceName>,
    /// `email`.
    pub email: EmailAddress,
    /// `name`.
    pub name: DisplayName,
    /// `password`.
    pub password: Password,
    /// `terms_version`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub terms_version: Option<TermsVersion>,
}

/// The schema `RenameRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RenameRequest {
    /// `name`.
    pub name: WorkspaceName,
}

/// The schema `ResetCode`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct ResetCode(pub String);

/// The schema `ResetConfirmationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ResetConfirmationRequest {
    /// `code`.
    pub code: ResetCode,
    /// `email`.
    pub email: EmailAddress,
    /// `password`.
    pub password: Password,
    /// `recovery_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code: Option<RecoveryCode>,
    /// `second_factor_code`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub second_factor_code: Option<AppCode>,
    /// `terms_version`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub terms_version: Option<TermsVersion>,
}

/// The schema `ResetRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ResetRequest {
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `Role`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Role {
    /// `owner`.
    #[serde(rename = "owner")]
    Owner,
    /// `admin`.
    #[serde(rename = "admin")]
    Admin,
    /// `member`.
    #[serde(rename = "member")]
    Member,
}

/// The schema `SecondFactorCheckFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorCheckFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SecondFactorCheckFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SecondFactorCheckFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SecondFactorCheckFailedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `SecondFactorEnabledEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorEnabledEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SecondFactorEnabledEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SecondFactorEnabledEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SecondFactorEnabledEntryResourceType {
    /// `second_factor`.
    #[serde(rename = "second_factor")]
    SecondFactor,
}

/// The schema `SecondFactorRemovedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorRemovedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SecondFactorRemovedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SecondFactorRemovedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SecondFactorRemovedEntryResourceType {
    /// `second_factor`.
    #[serde(rename = "second_factor")]
    SecondFactor,
}

/// The schema `SecondFactorSetupStartedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorSetupStartedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SecondFactorSetupStartedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SecondFactorSetupStartedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SecondFactorSetupStartedEntryResourceType {
    /// `second_factor`.
    #[serde(rename = "second_factor")]
    SecondFactor,
}

/// The schema `SecondFactorsChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorsChanged {
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `SecondFactorsResponse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorsResponse {
    /// `recovery_codes_left`.
    pub recovery_codes_left: i64,
    /// `totp`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub totp: Option<AppResponse>,
}

/// The schema `Session`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Session {
    /// `access_token_expires_at`.
    pub access_token_expires_at: Timestamp,
    /// `authenticated_at`.
    pub authenticated_at: Timestamp,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `device_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_name: Option<DeviceName>,
    /// `email_to_verify`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub email_to_verify: Option<EmailAddress>,
    /// `email_verification_required`.
    pub email_verification_required: bool,
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: SessionId,
    /// `provider`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub provider: Option<String>,
    /// `refresh_token_expires_at`.
    pub refresh_token_expires_at: Timestamp,
    /// `second_factor_setup_required`.
    pub second_factor_setup_required: bool,
    /// `terms_acceptance_due`.
    pub terms_acceptance_due: bool,
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `SessionChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionChanged {
    /// `session_id`.
    pub session_id: SessionId,
}

/// The schema `SessionCreatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionCreatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ThroughProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SessionCreatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SessionCreatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SessionCreatedEntryResourceType {
    /// `session`.
    #[serde(rename = "session")]
    Session,
}

/// The schema `SessionEndedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionEndedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SessionEndedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SessionEndedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SessionEndedEntryResourceType {
    /// `session`.
    #[serde(rename = "session")]
    Session,
}

/// The schema `SessionId`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct SessionId(pub Uuid);

/// The schema `SessionItem`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionItem {
    /// `access_token_expires_at`.
    pub access_token_expires_at: Timestamp,
    /// `authenticated_at`.
    pub authenticated_at: Timestamp,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `current`.
    pub current: bool,
    /// `device_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_name: Option<DeviceName>,
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: SessionId,
    /// `provider`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub provider: Option<String>,
    /// `refresh_token_expires_at`.
    pub refresh_token_expires_at: Timestamp,
}

/// The schema `SessionReauthenticatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionReauthenticatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ThroughProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SessionReauthenticatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SessionReauthenticatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SessionReauthenticatedEntryResourceType {
    /// `session`.
    #[serde(rename = "session")]
    Session,
}

/// The schema `SessionRefreshedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionRefreshedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SessionRefreshedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SessionRefreshedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SessionRefreshedEntryResourceType {
    /// `session`.
    #[serde(rename = "session")]
    Session,
}

/// The schema `SessionResponse`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionResponse {
    /// `access_token`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing)]
    pub access_token: Option<Secret>,
    /// `access_token_expires_at`.
    pub access_token_expires_at: Timestamp,
    /// `authenticated_at`.
    pub authenticated_at: Timestamp,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `device_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub device_name: Option<DeviceName>,
    /// `device_token`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing)]
    pub device_token: Option<Secret>,
    /// `email_to_verify`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub email_to_verify: Option<EmailAddress>,
    /// `email_verification_required`.
    pub email_verification_required: bool,
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `id`.
    pub id: SessionId,
    /// `provider`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub provider: Option<String>,
    /// `refresh_token`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing)]
    pub refresh_token: Option<Secret>,
    /// `refresh_token_expires_at`.
    pub refresh_token_expires_at: Timestamp,
    /// `second_factor_setup_required`.
    pub second_factor_setup_required: bool,
    /// `terms_acceptance_due`.
    pub terms_acceptance_due: bool,
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `SessionReuseDetectedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionReuseDetectedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SessionReuseDetectedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SessionReuseDetectedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SessionReuseDetectedEntryResourceType {
    /// `session`.
    #[serde(rename = "session")]
    Session,
}

/// The schema `SetupConfirmationRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SetupConfirmationRequest {
    /// `code`.
    pub code: AppCode,
}

/// The schema `SetupResponse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SetupResponse {
    /// `expires_at`.
    pub expires_at: Timestamp,
    /// `secret`.
    pub secret: String,
    /// `uri`.
    pub uri: String,
}

/// The schema `SignInChallengedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SignInChallengedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ThroughProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SignInChallengedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SignInChallengedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SignInChallengedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `SignInClient`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SignInClient {
    /// `client_id`.
    pub client_id: String,
    /// `redirect_uris`.
    pub redirect_uris: Vec<String>,
}

/// The schema `SignInFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SignInFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SignInFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SignInFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SignInFailedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `SignInProvider`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SignInProvider {
    /// `authorization_endpoint`.
    pub authorization_endpoint: String,
    /// `clients`.
    pub clients: Vec<SignInClient>,
    /// `name`.
    pub name: String,
    /// `provider`.
    pub provider: String,
    /// `scopes`.
    pub scopes: Vec<String>,
}

/// The schema `SignInRequest`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SignInRequest {
    /// `device_id`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_id: Option<DeviceId>,
    /// `device_name`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_name: Option<DeviceName>,
    /// `device_token`.
    #[serde(default, deserialize_with = "super::passed_over")]
    #[serde(serialize_with = "super::expose")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_token: Option<Secret>,
    /// `email`.
    pub email: EmailAddress,
    /// `password`.
    pub password: String,
}

/// The schema `StreamBeat`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamBeat {}

/// The schema `StreamClosed`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamClosed {
    /// `reason`.
    pub reason: CloseReason,
}

/// The schema `StreamOpened`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamOpened {
    /// `heartbeat_seconds`.
    pub heartbeat_seconds: NonNegative64,
    /// `truncated`.
    pub truncated: bool,
}

/// The schema `SuperadminAddedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminAddedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SuperadminAddedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SuperadminAddedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SuperadminAddedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `SuperadminChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminChanged {
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `SuperadminRemovedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminRemovedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: SuperadminRemovedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `SuperadminRemovedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum SuperadminRemovedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `SuperadminStanding`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminStanding {
    /// `superadmin`.
    pub superadmin: bool,
}

/// The schema `TelemetryConsent`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryConsent {
    /// `consented`.
    pub consented: bool,
}

/// The schema `TelemetryConsentChoice`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryConsentChoice {
    /// `consented`.
    pub consented: bool,
}

/// The schema `TelemetryConsentRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TelemetryConsentRequest {
    /// `consented`.
    pub consented: bool,
}

/// The schema `TelemetryConsentUpdated`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryConsentUpdated {
    /// `consented`.
    pub consented: bool,
}

/// The schema `TelemetryConsentUpdatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryConsentUpdatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: TelemetryConsentChoice,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: TelemetryConsentUpdatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `TelemetryConsentUpdatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum TelemetryConsentUpdatedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `TermsAcceptance`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TermsAcceptance {
    /// `version`.
    pub version: TermsVersion,
}

/// The schema `TermsAcceptanceRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TermsAcceptanceRequest {
    /// `version`.
    pub version: TermsVersion,
}

/// The schema `TermsAccepted`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TermsAccepted {
    /// `version`.
    pub version: TermsVersion,
}

/// The schema `TermsAcceptedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TermsAcceptedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: TermsAcceptance,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: TermsAcceptedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `TermsAcceptedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum TermsAcceptedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `TermsOfService`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TermsOfService {
    /// `url`.
    pub url: String,
    /// `version`.
    pub version: String,
}

/// The schema `TermsVersion`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct TermsVersion(pub String);

/// The schema `ThroughProvider`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ThroughProvider {
    /// `provider`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub provider: Option<String>,
}

/// The schema `Timestamp`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Timestamp(#[serde(with = "time::serde::rfc3339")] pub OffsetDateTime);

/// The schema `TransferAnyRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TransferAnyRequest {
    /// `email`.
    pub email: EmailAddress,
}

/// The schema `TransferRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TransferRequest {
    /// `user_id`.
    pub user_id: MemberId,
}

/// The schema `UserCreatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserCreatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: UserCreatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `UserCreatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum UserCreatedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `UserFile`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFile {
    /// `content_url`.
    pub content_url: String,
    /// `content_url_expires_at`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub content_url_expires_at: Option<Timestamp>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: Uuid,
    /// `media_type`.
    pub media_type: String,
    /// `name`.
    pub name: FileName,
    /// `size_bytes`.
    pub size_bytes: NonNegative64,
    /// `user_id`.
    pub user_id: UserId,
    /// `visibility`.
    pub visibility: Visibility,
}

/// The schema `UserFileChanged`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFileChanged {
    /// `file_id`.
    pub file_id: Uuid,
}

/// The schema `UserFileDeletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFileDeletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: UserFileDeletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `UserFileDeletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum UserFileDeletedEntryResourceType {
    /// `user_file`.
    #[serde(rename = "user_file")]
    UserFile,
}

/// The schema `UserFileUploadedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFileUploadedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: UserFileUploadedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `UserFileUploadedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum UserFileUploadedEntryResourceType {
    /// `user_file`.
    #[serde(rename = "user_file")]
    UserFile,
}

/// The schema `UserId`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct UserId(pub Uuid);

/// The schema `UserRegisteredEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserRegisteredEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: ThroughProvider,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: UserRegisteredEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `UserRegisteredEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum UserRegisteredEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `UserRenameRequest`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UserRenameRequest {
    /// `name`.
    pub name: DisplayName,
}

/// The schema `UserRenamedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserRenamedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: UserRenamedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `UserRenamedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum UserRenamedEntryResourceType {
    /// `user`.
    #[serde(rename = "user")]
    User,
}

/// The schema `UserTerms`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserTerms {
    /// `accepted_at`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub accepted_at: Option<Timestamp>,
    /// `url`.
    pub url: String,
    /// `version`.
    pub version: TermsVersion,
}

/// The schema `UserUpdated`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserUpdated {
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `VerificationCode`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct VerificationCode(pub String);

/// The schema `VerificationCodeCheckFailedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct VerificationCodeCheckFailedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: VerificationCodeCheckFailedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `VerificationCodeCheckFailedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum VerificationCodeCheckFailedEntryResourceType {
    /// `verification_code`.
    #[serde(rename = "verification_code")]
    VerificationCode,
}

/// The schema `VerificationCodeIssuedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct VerificationCodeIssuedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: VerificationCodeIssuedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `VerificationCodeIssuedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum VerificationCodeIssuedEntryResourceType {
    /// `verification_code`.
    #[serde(rename = "verification_code")]
    VerificationCode,
}

/// The schema `Visibility`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Visibility {
    /// `private`.
    #[serde(rename = "private")]
    Private,
    /// `public`.
    #[serde(rename = "public")]
    Public,
}

/// The schema `Workspace`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Workspace {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: WorkspaceId,
    /// `name`.
    pub name: WorkspaceName,
    /// `permissions`.
    pub permissions: Vec<String>,
    /// `picture_url`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture_url: Option<String>,
    /// `role`.
    pub role: Role,
}

/// The schema `WorkspaceCreatedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceCreatedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: Acted,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: WorkspaceCreatedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `WorkspaceCreatedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum WorkspaceCreatedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `WorkspaceDeletedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceDeletedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: Acted,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: WorkspaceDeletedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `WorkspaceDeletedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum WorkspaceDeletedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `WorkspaceId`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct WorkspaceId(pub Uuid);

/// The schema `WorkspaceItem`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceItem {
    /// `id`.
    pub id: WorkspaceId,
    /// `joined_at`.
    pub joined_at: Timestamp,
    /// `name`.
    pub name: WorkspaceName,
    /// `permissions`.
    pub permissions: Vec<String>,
    /// `picture_url`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture_url: Option<String>,
    /// `role`.
    pub role: Role,
}

/// The schema `WorkspaceName`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct WorkspaceName(pub String);

/// The schema `WorkspaceOverview`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceOverview {
    /// `created_at`.
    pub created_at: Timestamp,
    /// `id`.
    pub id: WorkspaceId,
    /// `member_count`.
    pub member_count: i64,
    /// `name`.
    pub name: WorkspaceName,
    /// `owner`.
    pub owner: WorkspaceOwner,
}

/// The schema `WorkspaceOwner`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceOwner {
    /// `email`.
    pub email: EmailAddress,
    /// `name`.
    pub name: DisplayName,
    /// `user_id`.
    pub user_id: UserId,
}

/// The schema `WorkspaceRenamedEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceRenamedEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: NoDetails,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: WorkspaceRenamedEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `WorkspaceRenamedEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum WorkspaceRenamedEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `WorkspaceTransferred`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceTransferred {
    /// `owner_id`.
    pub owner_id: UserId,
    /// `previous_owner_id`.
    pub previous_owner_id: UserId,
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}

/// The schema `WorkspaceTransferredEntry`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceTransferredEntry {
    /// `actor_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub actor_user_id: Option<UserId>,
    /// `client`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub client: Option<EntryClient>,
    /// `created_at`.
    pub created_at: Timestamp,
    /// `details`.
    pub details: Acted,
    /// `id`.
    pub id: Uuid,
    /// `resource_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub resource_id: Option<Uuid>,
    /// `resource_type`.
    pub resource_type: WorkspaceTransferredEntryResourceType,
    /// `target_user_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub target_user_id: Option<UserId>,
    /// `trace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
    /// `workspace_id`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub workspace_id: Option<WorkspaceId>,
}

/// A value of the field of `WorkspaceTransferredEntry` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum WorkspaceTransferredEntryResourceType {
    /// `workspace`.
    #[serde(rename = "workspace")]
    Workspace,
}

/// The schema `WorkspaceUpdated`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceUpdated {
    /// `workspace_id`.
    pub workspace_id: WorkspaceId,
}
