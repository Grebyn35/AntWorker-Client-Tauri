//! The requests that the window sends through the shell, and the bodies of their answers that
//! are no problem, as `just contract` makes them (ARCH-04): each operation of the copy whose
//! request's body, where it takes one, is JSON or the bytes of a file, and whose answers that are no
//! problem have no body or one of JSON, and each that gives a signed-in person the bytes of a file,
//! whose request alone is here.

use serde::de::Error as _;
use serde::{Deserialize, Serialize};

use super::{NonNegative64, Time, Uuid, from_json, schemas};

/// A request that the window sends through the shell: the operation that it names, by its method
/// and its path, with the parameters of its path and of its query, its body, and the `etag` that
/// its header `If-Match` carries, each where the operation takes it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "operation", deny_unknown_fields)]
pub enum OperationRequest {
    /// `DELETE /v1/superadmin/workspaces/{workspace_id}`.
    #[serde(rename = "DELETE /v1/superadmin/workspaces/{workspace_id}")]
    DeleteV1SuperadminWorkspacesWorkspaceId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1SuperadminWorkspacesWorkspaceIdPath,
    },
    /// `DELETE /v1/users/me`.
    #[serde(rename = "DELETE /v1/users/me")]
    DeleteV1UsersMe {},
    /// `DELETE /v1/users/me/avatar`.
    #[serde(rename = "DELETE /v1/users/me/avatar")]
    DeleteV1UsersMeAvatar {
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `DELETE /v1/users/me/files/{file_id}`.
    #[serde(rename = "DELETE /v1/users/me/files/{file_id}")]
    DeleteV1UsersMeFilesFileId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1UsersMeFilesFileIdPath,
    },
    /// `DELETE /v1/users/me/identities/{identity_id}`.
    #[serde(rename = "DELETE /v1/users/me/identities/{identity_id}")]
    DeleteV1UsersMeIdentitiesIdentityId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1UsersMeIdentitiesIdentityIdPath,
    },
    /// `DELETE /v1/users/me/second-factors/totp`.
    #[serde(rename = "DELETE /v1/users/me/second-factors/totp")]
    DeleteV1UsersMeSecondFactorsTotp {},
    /// `DELETE /v1/users/me/sessions/current`.
    #[serde(rename = "DELETE /v1/users/me/sessions/current")]
    DeleteV1UsersMeSessionsCurrent {},
    /// `DELETE /v1/users/me/sessions/others`.
    #[serde(rename = "DELETE /v1/users/me/sessions/others")]
    DeleteV1UsersMeSessionsOthers {},
    /// `DELETE /v1/users/me/sessions/{session_id}`.
    #[serde(rename = "DELETE /v1/users/me/sessions/{session_id}")]
    DeleteV1UsersMeSessionsSessionId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1UsersMeSessionsSessionIdPath,
    },
    /// `DELETE /v1/workspaces/{workspace_id}`.
    #[serde(rename = "DELETE /v1/workspaces/{workspace_id}")]
    DeleteV1WorkspacesWorkspaceId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1WorkspacesWorkspaceIdPath,
    },
    /// `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`.
    #[serde(rename = "DELETE /v1/workspaces/{workspace_id}/files/{file_id}")]
    DeleteV1WorkspacesWorkspaceIdFilesFileId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1WorkspacesWorkspaceIdFilesFileIdPath,
    },
    /// `DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
    #[serde(rename = "DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}")]
    DeleteV1WorkspacesWorkspaceIdInvitationsInvitationId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1WorkspacesWorkspaceIdInvitationsInvitationIdPath,
    },
    /// `DELETE /v1/workspaces/{workspace_id}/members/{user_id}`.
    #[serde(rename = "DELETE /v1/workspaces/{workspace_id}/members/{user_id}")]
    DeleteV1WorkspacesWorkspaceIdMembersUserId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1WorkspacesWorkspaceIdMembersUserIdPath,
    },
    /// `DELETE /v1/workspaces/{workspace_id}/picture`.
    #[serde(rename = "DELETE /v1/workspaces/{workspace_id}/picture")]
    DeleteV1WorkspacesWorkspaceIdPicture {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: DeleteV1WorkspacesWorkspaceIdPicturePath,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `GET /v1/capabilities`.
    #[serde(rename = "GET /v1/capabilities")]
    GetV1Capabilities {},
    /// `GET /v1/superadmin/workspaces`.
    #[serde(rename = "GET /v1/superadmin/workspaces")]
    GetV1SuperadminWorkspaces {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1SuperadminWorkspacesQuery>,
    },
    /// `GET /v1/users/me`.
    #[serde(rename = "GET /v1/users/me")]
    GetV1UsersMe {},
    /// `GET /v1/users/me/audit-entries`.
    #[serde(rename = "GET /v1/users/me/audit-entries")]
    GetV1UsersMeAuditEntries {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1UsersMeAuditEntriesQuery>,
    },
    /// `GET /v1/users/me/exports`.
    #[serde(rename = "GET /v1/users/me/exports")]
    GetV1UsersMeExports {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1UsersMeExportsQuery>,
    },
    /// `GET /v1/users/me/exports/{export_id}`.
    #[serde(rename = "GET /v1/users/me/exports/{export_id}")]
    GetV1UsersMeExportsExportId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1UsersMeExportsExportIdPath,
    },
    /// `GET /v1/users/me/files`.
    #[serde(rename = "GET /v1/users/me/files")]
    GetV1UsersMeFiles {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1UsersMeFilesQuery>,
    },
    /// `GET /v1/users/me/files/{file_id}`.
    #[serde(rename = "GET /v1/users/me/files/{file_id}")]
    GetV1UsersMeFilesFileId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1UsersMeFilesFileIdPath,
    },
    /// `GET /v1/users/me/identities`.
    #[serde(rename = "GET /v1/users/me/identities")]
    GetV1UsersMeIdentities {},
    /// `GET /v1/users/me/invitations`.
    #[serde(rename = "GET /v1/users/me/invitations")]
    GetV1UsersMeInvitations {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1UsersMeInvitationsQuery>,
    },
    /// `GET /v1/users/me/second-factors`.
    #[serde(rename = "GET /v1/users/me/second-factors")]
    GetV1UsersMeSecondFactors {},
    /// `GET /v1/users/me/sessions`.
    #[serde(rename = "GET /v1/users/me/sessions")]
    GetV1UsersMeSessions {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1UsersMeSessionsQuery>,
    },
    /// `GET /v1/users/me/sessions/current`.
    #[serde(rename = "GET /v1/users/me/sessions/current")]
    GetV1UsersMeSessionsCurrent {},
    /// `GET /v1/users/me/superadmin`.
    #[serde(rename = "GET /v1/users/me/superadmin")]
    GetV1UsersMeSuperadmin {},
    /// `GET /v1/users/me/telemetry-consent`.
    #[serde(rename = "GET /v1/users/me/telemetry-consent")]
    GetV1UsersMeTelemetryConsent {},
    /// `GET /v1/users/me/terms`.
    #[serde(rename = "GET /v1/users/me/terms")]
    GetV1UsersMeTerms {},
    /// `GET /v1/workspaces`.
    #[serde(rename = "GET /v1/workspaces")]
    GetV1Workspaces {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1WorkspacesQuery>,
    },
    /// `GET /v1/workspaces/{workspace_id}`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}")]
    GetV1WorkspacesWorkspaceId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdPath,
    },
    /// `GET /v1/workspaces/{workspace_id}/audit-entries`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/audit-entries")]
    GetV1WorkspacesWorkspaceIdAuditEntries {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdAuditEntriesPath,
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1WorkspacesWorkspaceIdAuditEntriesQuery>,
    },
    /// `GET /v1/workspaces/{workspace_id}/files`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/files")]
    GetV1WorkspacesWorkspaceIdFiles {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdFilesPath,
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1WorkspacesWorkspaceIdFilesQuery>,
    },
    /// `GET /v1/workspaces/{workspace_id}/files/{file_id}`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/files/{file_id}")]
    GetV1WorkspacesWorkspaceIdFilesFileId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdFilesFileIdPath,
    },
    /// `GET /v1/workspaces/{workspace_id}/invitations`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/invitations")]
    GetV1WorkspacesWorkspaceIdInvitations {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdInvitationsPath,
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1WorkspacesWorkspaceIdInvitationsQuery>,
    },
    /// `GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}")]
    GetV1WorkspacesWorkspaceIdInvitationsInvitationId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdInvitationsInvitationIdPath,
    },
    /// `GET /v1/workspaces/{workspace_id}/members`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/members")]
    GetV1WorkspacesWorkspaceIdMembers {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdMembersPath,
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<GetV1WorkspacesWorkspaceIdMembersQuery>,
    },
    /// `GET /v1/workspaces/{workspace_id}/members/{user_id}`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/members/{user_id}")]
    GetV1WorkspacesWorkspaceIdMembersUserId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdMembersUserIdPath,
    },
    /// `PATCH /v1/users/me`.
    #[serde(rename = "PATCH /v1/users/me")]
    PatchV1UsersMe {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::UserRenameRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `PATCH /v1/workspaces/{workspace_id}`.
    #[serde(rename = "PATCH /v1/workspaces/{workspace_id}")]
    PatchV1WorkspacesWorkspaceId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PatchV1WorkspacesWorkspaceIdPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::RenameRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
    #[serde(rename = "PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}")]
    PatchV1WorkspacesWorkspaceIdInvitationsInvitationId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PatchV1WorkspacesWorkspaceIdInvitationsInvitationIdPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ChangeInvitationRoleRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `PATCH /v1/workspaces/{workspace_id}/members/{user_id}`.
    #[serde(rename = "PATCH /v1/workspaces/{workspace_id}/members/{user_id}")]
    PatchV1WorkspacesWorkspaceIdMembersUserId {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PatchV1WorkspacesWorkspaceIdMembersUserIdPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ChangeRoleRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `POST /v1/password-resets`.
    #[serde(rename = "POST /v1/password-resets")]
    PostV1PasswordResets {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ResetRequest,
    },
    /// `POST /v1/password-resets/confirm`.
    #[serde(rename = "POST /v1/password-resets/confirm")]
    PostV1PasswordResetsConfirm {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ResetConfirmationRequest,
    },
    /// `POST /v1/sessions`.
    #[serde(rename = "POST /v1/sessions")]
    PostV1Sessions {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::SignInRequest,
    },
    /// `POST /v1/sessions/provider`.
    #[serde(rename = "POST /v1/sessions/provider")]
    PostV1SessionsProvider {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ProviderSignInRequest,
    },
    /// `POST /v1/sessions/refresh`.
    #[serde(rename = "POST /v1/sessions/refresh")]
    PostV1SessionsRefresh {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::RefreshRequest,
    },
    /// `POST /v1/sessions/second-factor`.
    #[serde(rename = "POST /v1/sessions/second-factor")]
    PostV1SessionsSecondFactor {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::CompletionRequest,
    },
    /// `POST /v1/superadmin/workspaces`.
    #[serde(rename = "POST /v1/superadmin/workspaces")]
    PostV1SuperadminWorkspaces {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::CreateOwnRequest,
    },
    /// `POST /v1/superadmin/workspaces/{workspace_id}/transfer`.
    #[serde(rename = "POST /v1/superadmin/workspaces/{workspace_id}/transfer")]
    PostV1SuperadminWorkspacesWorkspaceIdTransfer {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1SuperadminWorkspacesWorkspaceIdTransferPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::TransferAnyRequest,
    },
    /// `POST /v1/users`.
    #[serde(rename = "POST /v1/users")]
    PostV1Users {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::RegistrationRequest,
    },
    /// `POST /v1/users/me/email/change`.
    #[serde(rename = "POST /v1/users/me/email/change")]
    PostV1UsersMeEmailChange {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ChangeRequest,
    },
    /// `POST /v1/users/me/email/change/confirm`.
    #[serde(rename = "POST /v1/users/me/email/change/confirm")]
    PostV1UsersMeEmailChangeConfirm {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ChangeConfirmationRequest,
    },
    /// `POST /v1/users/me/email/verification`.
    #[serde(rename = "POST /v1/users/me/email/verification")]
    PostV1UsersMeEmailVerification {},
    /// `POST /v1/users/me/email/verification/confirm`.
    #[serde(rename = "POST /v1/users/me/email/verification/confirm")]
    PostV1UsersMeEmailVerificationConfirm {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ConfirmationRequest,
    },
    /// `POST /v1/users/me/exports`.
    #[serde(rename = "POST /v1/users/me/exports")]
    PostV1UsersMeExports {},
    /// `POST /v1/users/me/identities/password`.
    #[serde(rename = "POST /v1/users/me/identities/password")]
    PostV1UsersMeIdentitiesPassword {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::AddPasswordRequest,
    },
    /// `POST /v1/users/me/identities/provider`.
    #[serde(rename = "POST /v1/users/me/identities/provider")]
    PostV1UsersMeIdentitiesProvider {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ProviderLinkRequest,
    },
    /// `POST /v1/users/me/invitations/{invitation_id}/accept`.
    #[serde(rename = "POST /v1/users/me/invitations/{invitation_id}/accept")]
    PostV1UsersMeInvitationsInvitationIdAccept {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1UsersMeInvitationsInvitationIdAcceptPath,
    },
    /// `POST /v1/users/me/invitations/{invitation_id}/decline`.
    #[serde(rename = "POST /v1/users/me/invitations/{invitation_id}/decline")]
    PostV1UsersMeInvitationsInvitationIdDecline {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1UsersMeInvitationsInvitationIdDeclinePath,
    },
    /// `POST /v1/users/me/password/change`.
    #[serde(rename = "POST /v1/users/me/password/change")]
    PostV1UsersMePasswordChange {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::PasswordChangeRequest,
    },
    /// `POST /v1/users/me/second-factors/recovery-codes`.
    #[serde(rename = "POST /v1/users/me/second-factors/recovery-codes")]
    PostV1UsersMeSecondFactorsRecoveryCodes {},
    /// `POST /v1/users/me/second-factors/totp/setup`.
    #[serde(rename = "POST /v1/users/me/second-factors/totp/setup")]
    PostV1UsersMeSecondFactorsTotpSetup {},
    /// `POST /v1/users/me/second-factors/totp/setup/confirm`.
    #[serde(rename = "POST /v1/users/me/second-factors/totp/setup/confirm")]
    PostV1UsersMeSecondFactorsTotpSetupConfirm {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::SetupConfirmationRequest,
    },
    /// `POST /v1/users/me/sessions/current/reauthenticate`.
    #[serde(rename = "POST /v1/users/me/sessions/current/reauthenticate")]
    PostV1UsersMeSessionsCurrentReauthenticate {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ReauthenticationRequest,
    },
    /// `POST /v1/users/me/sessions/current/reauthenticate/provider`.
    #[serde(rename = "POST /v1/users/me/sessions/current/reauthenticate/provider")]
    PostV1UsersMeSessionsCurrentReauthenticateProvider {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::ProviderReauthenticationRequest,
    },
    /// `POST /v1/users/me/terms/accept`.
    #[serde(rename = "POST /v1/users/me/terms/accept")]
    PostV1UsersMeTermsAccept {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::TermsAcceptanceRequest,
    },
    /// `POST /v1/workspaces`.
    #[serde(rename = "POST /v1/workspaces")]
    PostV1Workspaces {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::CreateRequest,
    },
    /// `POST /v1/workspaces/{workspace_id}/invitations`.
    #[serde(rename = "POST /v1/workspaces/{workspace_id}/invitations")]
    PostV1WorkspacesWorkspaceIdInvitations {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1WorkspacesWorkspaceIdInvitationsPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::InviteRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend`.
    #[serde(rename = "POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend")]
    PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResend {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResendPath,
    },
    /// `POST /v1/workspaces/{workspace_id}/leave`.
    #[serde(rename = "POST /v1/workspaces/{workspace_id}/leave")]
    PostV1WorkspacesWorkspaceIdLeave {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1WorkspacesWorkspaceIdLeavePath,
    },
    /// `POST /v1/workspaces/{workspace_id}/transfer`.
    #[serde(rename = "POST /v1/workspaces/{workspace_id}/transfer")]
    PostV1WorkspacesWorkspaceIdTransfer {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1WorkspacesWorkspaceIdTransferPath,
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::TransferRequest,
    },
    /// `PUT /v1/users/me/telemetry-consent`.
    #[serde(rename = "PUT /v1/users/me/telemetry-consent")]
    PutV1UsersMeTelemetryConsent {
        /// Its body.
        #[serde(deserialize_with = "super::object")]
        body: schemas::TelemetryConsentRequest,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
}

/// An upload that the window asks the shell for: the operation that it names, as
/// [`OperationRequest`] holds one, whose request's body is the bytes of a file that the person chose,
/// which the shell reads.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "operation", deny_unknown_fields)]
pub enum UploadRequest {
    /// `POST /v1/users/me/files`.
    #[serde(rename = "POST /v1/users/me/files")]
    PostV1UsersMeFiles {
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<PostV1UsersMeFilesQuery>,
    },
    /// `POST /v1/workspaces/{workspace_id}/files`.
    #[serde(rename = "POST /v1/workspaces/{workspace_id}/files")]
    PostV1WorkspacesWorkspaceIdFiles {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PostV1WorkspacesWorkspaceIdFilesPath,
        /// The parameters of its query.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        query: Option<PostV1WorkspacesWorkspaceIdFilesQuery>,
    },
    /// `PUT /v1/users/me/avatar`.
    #[serde(rename = "PUT /v1/users/me/avatar")]
    PutV1UsersMeAvatar {
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
    /// `PUT /v1/workspaces/{workspace_id}/picture`.
    #[serde(rename = "PUT /v1/workspaces/{workspace_id}/picture")]
    PutV1WorkspacesWorkspaceIdPicture {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: PutV1WorkspacesWorkspaceIdPicturePath,
        /// The `etag` that its header `If-Match` carries.
        #[serde(default, deserialize_with = "super::some")]
        #[serde(skip_serializing_if = "Option::is_none")]
        if_match: Option<String>,
    },
}

/// A download that the window asks the shell for: the operation that it names, as
/// [`OperationRequest`] holds one, whose answer is the bytes of a file, which the shell saves.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "operation", deny_unknown_fields)]
pub enum DownloadRequest {
    /// `GET /v1/users/me/exports/{export_id}/content`.
    #[serde(rename = "GET /v1/users/me/exports/{export_id}/content")]
    GetV1UsersMeExportsExportIdContent {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1UsersMeExportsExportIdContentPath,
    },
    /// `GET /v1/users/me/files/{file_id}/content`.
    #[serde(rename = "GET /v1/users/me/files/{file_id}/content")]
    GetV1UsersMeFilesFileIdContent {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1UsersMeFilesFileIdContentPath,
    },
    /// `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`.
    #[serde(rename = "GET /v1/workspaces/{workspace_id}/files/{file_id}/content")]
    GetV1WorkspacesWorkspaceIdFilesFileIdContent {
        /// The parameters of its path.
        #[serde(deserialize_with = "super::object")]
        path: GetV1WorkspacesWorkspaceIdFilesFileIdContentPath,
    },
}

/// The body of an answer that is no problem, as the shell gives it to the window, which is
/// `null` where the answer has none.
#[derive(Debug, Clone, Serialize)]
#[serde(untagged)]
pub enum AnswerBody {
    /// No body.
    None,
    /// `schemas::Capabilities`.
    Capabilities(schemas::Capabilities),
    /// `schemas::List<schemas::WorkspaceOverview>`.
    ListWorkspaceOverview(schemas::List<schemas::WorkspaceOverview>),
    /// `schemas::Profile`.
    Profile(schemas::Profile),
    /// `schemas::List<schemas::LoggedEntry>`.
    ListLoggedEntry(schemas::List<schemas::LoggedEntry>),
    /// `schemas::List<schemas::Export>`.
    ListExport(schemas::List<schemas::Export>),
    /// `schemas::Export`.
    Export(schemas::Export),
    /// `schemas::List<schemas::UserFile>`.
    ListUserFile(schemas::List<schemas::UserFile>),
    /// `schemas::UserFile`.
    UserFile(schemas::UserFile),
    /// `schemas::Identities`.
    Identities(schemas::Identities),
    /// `schemas::List<schemas::ReceivedInvitation>`.
    ListReceivedInvitation(schemas::List<schemas::ReceivedInvitation>),
    /// `schemas::SecondFactorsResponse`.
    SecondFactorsResponse(schemas::SecondFactorsResponse),
    /// `schemas::List<schemas::SessionItem>`.
    ListSessionItem(schemas::List<schemas::SessionItem>),
    /// `schemas::Session`.
    Session(schemas::Session),
    /// `schemas::SuperadminStanding`.
    SuperadminStanding(schemas::SuperadminStanding),
    /// `schemas::TelemetryConsent`.
    TelemetryConsent(schemas::TelemetryConsent),
    /// `schemas::UserTerms`.
    UserTerms(schemas::UserTerms),
    /// `schemas::List<schemas::WorkspaceItem>`.
    ListWorkspaceItem(schemas::List<schemas::WorkspaceItem>),
    /// `schemas::Workspace`.
    Workspace(schemas::Workspace),
    /// `schemas::List<schemas::File>`.
    ListFile(schemas::List<schemas::File>),
    /// `schemas::File`.
    File(schemas::File),
    /// `schemas::List<schemas::Invitation>`.
    ListInvitation(schemas::List<schemas::Invitation>),
    /// `schemas::Invitation`.
    Invitation(schemas::Invitation),
    /// `schemas::List<schemas::Member>`.
    ListMember(schemas::List<schemas::Member>),
    /// `schemas::Member`.
    Member(schemas::Member),
    /// `schemas::ChallengeResponse`.
    ChallengeResponse(schemas::ChallengeResponse),
    /// `schemas::SessionResponse`.
    SessionResponse(schemas::SessionResponse),
    /// `schemas::EmailChange`.
    EmailChange(schemas::EmailChange),
    /// `schemas::EmailVerification`.
    EmailVerification(schemas::EmailVerification),
    /// `schemas::Accepted`.
    Accepted(schemas::Accepted),
    /// `schemas::RecoveryCodesResponse`.
    RecoveryCodesResponse(schemas::RecoveryCodesResponse),
    /// `schemas::SetupResponse`.
    SetupResponse(schemas::SetupResponse),
}

/// How the body of an answer is read.
type Reader = fn(&[u8]) -> serde_json::Result<AnswerBody>;

/// Each answer that is no problem of an operation that the window sends: the operation's name,
/// the answer's status, and how its body is read.
const ANSWERS: [(&str, u16, Reader); 81] = [
    ("DELETE /v1/superadmin/workspaces/{workspace_id}", 204, none),
    ("DELETE /v1/users/me", 204, none),
    ("DELETE /v1/users/me/avatar", 204, none),
    ("DELETE /v1/users/me/files/{file_id}", 204, none),
    ("DELETE /v1/users/me/identities/{identity_id}", 204, none),
    ("DELETE /v1/users/me/second-factors/totp", 204, none),
    ("DELETE /v1/users/me/sessions/current", 204, none),
    ("DELETE /v1/users/me/sessions/others", 204, none),
    ("DELETE /v1/users/me/sessions/{session_id}", 204, none),
    ("DELETE /v1/workspaces/{workspace_id}", 204, none),
    (
        "DELETE /v1/workspaces/{workspace_id}/files/{file_id}",
        204,
        none,
    ),
    (
        "DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}",
        204,
        none,
    ),
    (
        "DELETE /v1/workspaces/{workspace_id}/members/{user_id}",
        204,
        none,
    ),
    ("DELETE /v1/workspaces/{workspace_id}/picture", 204, none),
    ("GET /v1/capabilities", 200, capabilities),
    (
        "GET /v1/superadmin/workspaces",
        200,
        list_workspace_overview,
    ),
    ("GET /v1/users/me", 200, profile),
    ("GET /v1/users/me/audit-entries", 200, list_logged_entry),
    ("GET /v1/users/me/exports", 200, list_export),
    ("GET /v1/users/me/exports/{export_id}", 200, export),
    ("GET /v1/users/me/files", 200, list_user_file),
    ("GET /v1/users/me/files/{file_id}", 200, user_file),
    ("GET /v1/users/me/identities", 200, identities),
    (
        "GET /v1/users/me/invitations",
        200,
        list_received_invitation,
    ),
    (
        "GET /v1/users/me/second-factors",
        200,
        second_factors_response,
    ),
    ("GET /v1/users/me/sessions", 200, list_session_item),
    ("GET /v1/users/me/sessions/current", 200, session),
    ("GET /v1/users/me/superadmin", 200, superadmin_standing),
    ("GET /v1/users/me/telemetry-consent", 200, telemetry_consent),
    ("GET /v1/users/me/terms", 200, user_terms),
    ("GET /v1/workspaces", 200, list_workspace_item),
    ("GET /v1/workspaces/{workspace_id}", 200, workspace),
    (
        "GET /v1/workspaces/{workspace_id}/audit-entries",
        200,
        list_logged_entry,
    ),
    ("GET /v1/workspaces/{workspace_id}/files", 200, list_file),
    (
        "GET /v1/workspaces/{workspace_id}/files/{file_id}",
        200,
        file,
    ),
    (
        "GET /v1/workspaces/{workspace_id}/invitations",
        200,
        list_invitation,
    ),
    (
        "GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}",
        200,
        invitation,
    ),
    (
        "GET /v1/workspaces/{workspace_id}/members",
        200,
        list_member,
    ),
    (
        "GET /v1/workspaces/{workspace_id}/members/{user_id}",
        200,
        member,
    ),
    ("PATCH /v1/users/me", 200, profile),
    ("PATCH /v1/workspaces/{workspace_id}", 200, workspace),
    (
        "PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}",
        200,
        invitation,
    ),
    (
        "PATCH /v1/workspaces/{workspace_id}/members/{user_id}",
        200,
        member,
    ),
    ("POST /v1/password-resets", 202, none),
    ("POST /v1/password-resets/confirm", 204, none),
    ("POST /v1/sessions", 200, challenge_response),
    ("POST /v1/sessions", 201, session_response),
    ("POST /v1/sessions/provider", 200, challenge_response),
    ("POST /v1/sessions/provider", 201, session_response),
    ("POST /v1/sessions/refresh", 200, session_response),
    ("POST /v1/sessions/second-factor", 201, session_response),
    ("POST /v1/superadmin/workspaces", 201, workspace),
    (
        "POST /v1/superadmin/workspaces/{workspace_id}/transfer",
        204,
        none,
    ),
    ("POST /v1/users", 201, session_response),
    ("POST /v1/users/me/email/change", 202, email_change),
    ("POST /v1/users/me/email/change/confirm", 200, session),
    (
        "POST /v1/users/me/email/verification",
        202,
        email_verification,
    ),
    ("POST /v1/users/me/email/verification/confirm", 200, session),
    ("POST /v1/users/me/exports", 202, export),
    ("POST /v1/users/me/files", 201, user_file),
    ("POST /v1/users/me/identities/password", 200, identities),
    ("POST /v1/users/me/identities/provider", 200, identities),
    (
        "POST /v1/users/me/invitations/{invitation_id}/accept",
        200,
        accepted,
    ),
    (
        "POST /v1/users/me/invitations/{invitation_id}/decline",
        204,
        none,
    ),
    ("POST /v1/users/me/password/change", 200, session_response),
    (
        "POST /v1/users/me/second-factors/recovery-codes",
        200,
        recovery_codes_response,
    ),
    (
        "POST /v1/users/me/second-factors/totp/setup",
        200,
        setup_response,
    ),
    (
        "POST /v1/users/me/second-factors/totp/setup/confirm",
        200,
        recovery_codes_response,
    ),
    (
        "POST /v1/users/me/sessions/current/reauthenticate",
        200,
        session_response,
    ),
    (
        "POST /v1/users/me/sessions/current/reauthenticate/provider",
        200,
        session_response,
    ),
    ("POST /v1/users/me/terms/accept", 200, user_terms),
    ("POST /v1/workspaces", 201, workspace),
    ("POST /v1/workspaces/{workspace_id}/files", 201, file),
    (
        "POST /v1/workspaces/{workspace_id}/invitations",
        200,
        invitation,
    ),
    (
        "POST /v1/workspaces/{workspace_id}/invitations",
        201,
        invitation,
    ),
    (
        "POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend",
        200,
        invitation,
    ),
    ("POST /v1/workspaces/{workspace_id}/leave", 204, none),
    ("POST /v1/workspaces/{workspace_id}/transfer", 204, none),
    ("PUT /v1/users/me/avatar", 200, profile),
    ("PUT /v1/users/me/telemetry-consent", 200, telemetry_consent),
    ("PUT /v1/workspaces/{workspace_id}/picture", 200, workspace),
];

/// Reads `body`, the body of the answer of `status` to the operation named `operation`, as the
/// copy documents that answer. It is `None` where the copy documents no answer of `status` that is
/// no problem for an operation of that name that the window sends.
#[must_use]
pub fn answer(operation: &str, status: u16, body: &[u8]) -> Option<serde_json::Result<AnswerBody>> {
    ANSWERS
        .iter()
        .find(|(name, answered, _)| *name == operation && *answered == status)
        .map(|(_, _, read)| read(body))
}

/// Reads `body`, the body of an answer that the copy documents with none, which is empty.
fn none(body: &[u8]) -> serde_json::Result<AnswerBody> {
    if body.is_empty() {
        Ok(AnswerBody::None)
    } else {
        Err(serde_json::Error::custom(
            "a body where the copy of the contract documents none",
        ))
    }
}

/// Reads `body` as a `schemas::Capabilities`.
fn capabilities(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Capabilities)
}

/// Reads `body` as a `schemas::List<schemas::WorkspaceOverview>`.
fn list_workspace_overview(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListWorkspaceOverview)
}

/// Reads `body` as a `schemas::Profile`.
fn profile(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Profile)
}

/// Reads `body` as a `schemas::List<schemas::LoggedEntry>`.
fn list_logged_entry(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListLoggedEntry)
}

/// Reads `body` as a `schemas::List<schemas::Export>`.
fn list_export(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListExport)
}

/// Reads `body` as a `schemas::Export`.
fn export(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Export)
}

/// Reads `body` as a `schemas::List<schemas::UserFile>`.
fn list_user_file(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListUserFile)
}

/// Reads `body` as a `schemas::UserFile`.
fn user_file(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::UserFile)
}

/// Reads `body` as a `schemas::Identities`.
fn identities(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Identities)
}

/// Reads `body` as a `schemas::List<schemas::ReceivedInvitation>`.
fn list_received_invitation(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListReceivedInvitation)
}

/// Reads `body` as a `schemas::SecondFactorsResponse`.
fn second_factors_response(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::SecondFactorsResponse)
}

/// Reads `body` as a `schemas::List<schemas::SessionItem>`.
fn list_session_item(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListSessionItem)
}

/// Reads `body` as a `schemas::Session`.
fn session(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Session)
}

/// Reads `body` as a `schemas::SuperadminStanding`.
fn superadmin_standing(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::SuperadminStanding)
}

/// Reads `body` as a `schemas::TelemetryConsent`.
fn telemetry_consent(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::TelemetryConsent)
}

/// Reads `body` as a `schemas::UserTerms`.
fn user_terms(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::UserTerms)
}

/// Reads `body` as a `schemas::List<schemas::WorkspaceItem>`.
fn list_workspace_item(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListWorkspaceItem)
}

/// Reads `body` as a `schemas::Workspace`.
fn workspace(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Workspace)
}

/// Reads `body` as a `schemas::List<schemas::File>`.
fn list_file(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListFile)
}

/// Reads `body` as a `schemas::File`.
fn file(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::File)
}

/// Reads `body` as a `schemas::List<schemas::Invitation>`.
fn list_invitation(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListInvitation)
}

/// Reads `body` as a `schemas::Invitation`.
fn invitation(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Invitation)
}

/// Reads `body` as a `schemas::List<schemas::Member>`.
fn list_member(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ListMember)
}

/// Reads `body` as a `schemas::Member`.
fn member(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Member)
}

/// Reads `body` as a `schemas::ChallengeResponse`.
fn challenge_response(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::ChallengeResponse)
}

/// Reads `body` as a `schemas::SessionResponse`.
fn session_response(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::SessionResponse)
}

/// Reads `body` as a `schemas::EmailChange`.
fn email_change(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::EmailChange)
}

/// Reads `body` as a `schemas::EmailVerification`.
fn email_verification(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::EmailVerification)
}

/// Reads `body` as a `schemas::Accepted`.
fn accepted(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::Accepted)
}

/// Reads `body` as a `schemas::RecoveryCodesResponse`.
fn recovery_codes_response(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::RecoveryCodesResponse)
}

/// Reads `body` as a `schemas::SetupResponse`.
fn setup_response(body: &[u8]) -> serde_json::Result<AnswerBody> {
    from_json(body).map(AnswerBody::SetupResponse)
}

/// The parameters of the path of `DELETE /v1/superadmin/workspaces/{workspace_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1SuperadminWorkspacesWorkspaceIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `DELETE /v1/users/me/files/{file_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1UsersMeFilesFileIdPath {
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the path of `DELETE /v1/users/me/identities/{identity_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1UsersMeIdentitiesIdentityIdPath {
    /// `identity_id`.
    pub identity_id: Uuid,
}

/// The parameters of the path of `DELETE /v1/users/me/sessions/{session_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1UsersMeSessionsSessionIdPath {
    /// `session_id`.
    pub session_id: Uuid,
}

/// The parameters of the path of `DELETE /v1/workspaces/{workspace_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1WorkspacesWorkspaceIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1WorkspacesWorkspaceIdFilesFileIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/members/{user_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1WorkspacesWorkspaceIdMembersUserIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `user_id`.
    pub user_id: schemas::UserId,
}

/// The parameters of the path of `DELETE /v1/workspaces/{workspace_id}/picture`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DeleteV1WorkspacesWorkspaceIdPicturePath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `GET /v1/superadmin/workspaces`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1SuperadminWorkspacesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the query of `GET /v1/users/me/audit-entries`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeAuditEntriesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `action`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<Vec<String>>,
    /// `resource_type`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resource_type: Option<Vec<String>>,
    /// `resource_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resource_id: Option<Vec<Uuid>>,
    /// `actor_user_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actor_user_id: Option<Vec<Uuid>>,
    /// `target_user_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_user_id: Option<Vec<Uuid>>,
    /// `from`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from: Option<Time>,
    /// `to`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub to: Option<Time>,
}

/// The parameters of the query of `GET /v1/users/me/exports`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeExportsQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
}

/// The parameters of the path of `GET /v1/users/me/exports/{export_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeExportsExportIdPath {
    /// `export_id`.
    pub export_id: Uuid,
}

/// The parameters of the path of `GET /v1/users/me/exports/{export_id}/content`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeExportsExportIdContentPath {
    /// `export_id`.
    pub export_id: Uuid,
}

/// The parameters of the query of `GET /v1/users/me/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeFilesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the path of `GET /v1/users/me/files/{file_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeFilesFileIdPath {
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the path of `GET /v1/users/me/files/{file_id}/content`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeFilesFileIdContentPath {
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the query of `GET /v1/users/me/invitations`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeInvitationsQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the query of `GET /v1/users/me/sessions`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1UsersMeSessionsQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the query of `GET /v1/workspaces`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/audit-entries`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdAuditEntriesPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `GET /v1/workspaces/{workspace_id}/audit-entries`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdAuditEntriesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `action`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<Vec<String>>,
    /// `resource_type`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resource_type: Option<Vec<String>>,
    /// `resource_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resource_id: Option<Vec<Uuid>>,
    /// `actor_user_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actor_user_id: Option<Vec<Uuid>>,
    /// `target_user_id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_user_id: Option<Vec<Uuid>>,
    /// `from`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from: Option<Time>,
    /// `to`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub to: Option<Time>,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdFilesPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `GET /v1/workspaces/{workspace_id}/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdFilesQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/files/{file_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdFilesFileIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/files/{file_id}/content`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdFilesFileIdContentPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `file_id`.
    pub file_id: Uuid,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/invitations`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdInvitationsPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `GET /v1/workspaces/{workspace_id}/invitations`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdInvitationsQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/members`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdMembersPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `GET /v1/workspaces/{workspace_id}/members`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdMembersQuery {
    /// `limit`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<NonNegative64>,
    /// `cursor`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cursor: Option<String>,
    /// `search`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
    /// `role`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub role: Option<schemas::Role>,
}

/// The parameters of the path of `GET /v1/workspaces/{workspace_id}/members/{user_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GetV1WorkspacesWorkspaceIdMembersUserIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `user_id`.
    pub user_id: schemas::UserId,
}

/// The parameters of the path of `PATCH /v1/workspaces/{workspace_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PatchV1WorkspacesWorkspaceIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PatchV1WorkspacesWorkspaceIdInvitationsInvitationIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `PATCH /v1/workspaces/{workspace_id}/members/{user_id}`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PatchV1WorkspacesWorkspaceIdMembersUserIdPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `user_id`.
    pub user_id: schemas::UserId,
}

/// The parameters of the path of `POST /v1/superadmin/workspaces/{workspace_id}/transfer`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1SuperadminWorkspacesWorkspaceIdTransferPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `POST /v1/users/me/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1UsersMeFilesQuery {
    /// `visibility`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub visibility: Option<PostV1UsersMeFilesQueryVisibility>,
}

/// A value of the field of `PostV1UsersMeFilesQuery` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PostV1UsersMeFilesQueryVisibility {
    /// `private`.
    #[serde(rename = "private")]
    Private,
    /// `public`.
    #[serde(rename = "public")]
    Public,
}

/// The parameters of the path of `POST /v1/users/me/invitations/{invitation_id}/accept`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1UsersMeInvitationsInvitationIdAcceptPath {
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `POST /v1/users/me/invitations/{invitation_id}/decline`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1UsersMeInvitationsInvitationIdDeclinePath {
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `POST /v1/workspaces/{workspace_id}/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdFilesPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the query of `POST /v1/workspaces/{workspace_id}/files`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdFilesQuery {
    /// `visibility`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub visibility: Option<PostV1WorkspacesWorkspaceIdFilesQueryVisibility>,
}

/// A value of the field of `PostV1WorkspacesWorkspaceIdFilesQuery` that the name names.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PostV1WorkspacesWorkspaceIdFilesQueryVisibility {
    /// `private`.
    #[serde(rename = "private")]
    Private,
    /// `public`.
    #[serde(rename = "public")]
    Public,
}

/// The parameters of the path of `POST /v1/workspaces/{workspace_id}/invitations`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdInvitationsPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdInvitationsInvitationIdResendPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
    /// `invitation_id`.
    pub invitation_id: Uuid,
}

/// The parameters of the path of `POST /v1/workspaces/{workspace_id}/leave`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdLeavePath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `POST /v1/workspaces/{workspace_id}/transfer`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PostV1WorkspacesWorkspaceIdTransferPath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}

/// The parameters of the path of `PUT /v1/workspaces/{workspace_id}/picture`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PutV1WorkspacesWorkspaceIdPicturePath {
    /// `workspace_id`.
    pub workspace_id: schemas::WorkspaceId,
}
