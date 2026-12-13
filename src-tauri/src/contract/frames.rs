//! The frames of the stream of the copy of the contract, as `just contract` makes them
//! (ARCH-04): each frame with its `id` where it has one, and the `data` and the `trace_id` that
//! its data holds.

use serde::{Deserialize, Serialize};

use super::{Uuid, schemas};

/// A frame of the stream: each schema that the schema `Frame` of the copy refers to, by the name
/// of its event.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "event")]
pub enum Frame {
    /// `export.completed`.
    #[serde(rename = "export.completed")]
    ExportCompleted(ExportCompletedFrame),
    /// `export.failed`.
    #[serde(rename = "export.failed")]
    ExportFailed(ExportFailedFrame),
    /// `export.requested`.
    #[serde(rename = "export.requested")]
    ExportRequested(ExportRequestedFrame),
    /// `file.deleted`.
    #[serde(rename = "file.deleted")]
    FileDeleted(FileDeletedFrame),
    /// `file.uploaded`.
    #[serde(rename = "file.uploaded")]
    FileUploaded(FileUploadedFrame),
    /// `identity.added`.
    #[serde(rename = "identity.added")]
    IdentityAdded(IdentityAddedFrame),
    /// `identity.removed`.
    #[serde(rename = "identity.removed")]
    IdentityRemoved(IdentityRemovedFrame),
    /// `invitation.cancelled`.
    #[serde(rename = "invitation.cancelled")]
    InvitationCancelled(InvitationCancelledFrame),
    /// `invitation.created`.
    #[serde(rename = "invitation.created")]
    InvitationCreated(InvitationCreatedFrame),
    /// `invitation.declined`.
    #[serde(rename = "invitation.declined")]
    InvitationDeclined(InvitationDeclinedFrame),
    /// `invitation.received`.
    #[serde(rename = "invitation.received")]
    InvitationReceived(InvitationReceivedFrame),
    /// `invitation.revised`.
    #[serde(rename = "invitation.revised")]
    InvitationRevised(InvitationRevisedFrame),
    /// `invitation.turned_down`.
    #[serde(rename = "invitation.turned_down")]
    InvitationTurnedDown(InvitationTurnedDownFrame),
    /// `invitation.updated`.
    #[serde(rename = "invitation.updated")]
    InvitationUpdated(InvitationUpdatedFrame),
    /// `invitation.withdrawn`.
    #[serde(rename = "invitation.withdrawn")]
    InvitationWithdrawn(InvitationWithdrawnFrame),
    /// `member.joined`.
    #[serde(rename = "member.joined")]
    MemberJoined(MemberJoinedFrame),
    /// `member.left`.
    #[serde(rename = "member.left")]
    MemberLeft(MemberLeftFrame),
    /// `member.removed`.
    #[serde(rename = "member.removed")]
    MemberRemoved(MemberRemovedFrame),
    /// `member.role_changed`.
    #[serde(rename = "member.role_changed")]
    MemberRoleChanged(MemberRoleChangedFrame),
    /// `member.updated`.
    #[serde(rename = "member.updated")]
    MemberUpdated(MemberUpdatedFrame),
    /// `membership.created`.
    #[serde(rename = "membership.created")]
    MembershipCreated(MembershipCreatedFrame),
    /// `recovery_codes.issued`.
    #[serde(rename = "recovery_codes.issued")]
    RecoveryCodesIssued(RecoveryCodesIssuedFrame),
    /// `second_factor.enabled`.
    #[serde(rename = "second_factor.enabled")]
    SecondFactorEnabled(SecondFactorEnabledFrame),
    /// `second_factor.removed`.
    #[serde(rename = "second_factor.removed")]
    SecondFactorRemoved(SecondFactorRemovedFrame),
    /// `session.created`.
    #[serde(rename = "session.created")]
    SessionCreated(SessionCreatedFrame),
    /// `session.ended`.
    #[serde(rename = "session.ended")]
    SessionEnded(SessionEndedFrame),
    /// `stream.beat`.
    #[serde(rename = "stream.beat")]
    StreamBeat(StreamBeatFrame),
    /// `stream.closed`.
    #[serde(rename = "stream.closed")]
    StreamClosed(StreamClosedFrame),
    /// `stream.opened`.
    #[serde(rename = "stream.opened")]
    StreamOpened(StreamOpenedFrame),
    /// `superadmin.added`.
    #[serde(rename = "superadmin.added")]
    SuperadminAdded(SuperadminAddedFrame),
    /// `superadmin.removed`.
    #[serde(rename = "superadmin.removed")]
    SuperadminRemoved(SuperadminRemovedFrame),
    /// `telemetry_consent.updated`.
    #[serde(rename = "telemetry_consent.updated")]
    TelemetryConsentUpdated(TelemetryConsentUpdatedFrame),
    /// `terms.accepted`.
    #[serde(rename = "terms.accepted")]
    TermsAccepted(TermsAcceptedFrame),
    /// `user.updated`.
    #[serde(rename = "user.updated")]
    UserUpdated(UserUpdatedFrame),
    /// `user_file.deleted`.
    #[serde(rename = "user_file.deleted")]
    UserFileDeleted(UserFileDeletedFrame),
    /// `user_file.uploaded`.
    #[serde(rename = "user_file.uploaded")]
    UserFileUploaded(UserFileUploadedFrame),
    /// `workspace.transferred`.
    #[serde(rename = "workspace.transferred")]
    WorkspaceTransferred(WorkspaceTransferredFrame),
    /// `workspace.updated`.
    #[serde(rename = "workspace.updated")]
    WorkspaceUpdated(WorkspaceUpdatedFrame),
}

/// The event of each frame of [`Frame`], in the order of its variants.
pub const EVENTS: [&str; 38] = [
    "export.completed",
    "export.failed",
    "export.requested",
    "file.deleted",
    "file.uploaded",
    "identity.added",
    "identity.removed",
    "invitation.cancelled",
    "invitation.created",
    "invitation.declined",
    "invitation.received",
    "invitation.revised",
    "invitation.turned_down",
    "invitation.updated",
    "invitation.withdrawn",
    "member.joined",
    "member.left",
    "member.removed",
    "member.role_changed",
    "member.updated",
    "membership.created",
    "recovery_codes.issued",
    "second_factor.enabled",
    "second_factor.removed",
    "session.created",
    "session.ended",
    "stream.beat",
    "stream.closed",
    "stream.opened",
    "superadmin.added",
    "superadmin.removed",
    "telemetry_consent.updated",
    "terms.accepted",
    "user.updated",
    "user_file.deleted",
    "user_file.uploaded",
    "workspace.transferred",
    "workspace.updated",
];

/// The schema `ExportCompletedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportCompletedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::ExportChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `ExportFailedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportFailedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::ExportChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `ExportRequestedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportRequestedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::ExportChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `FileDeletedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileDeletedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::FileChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `FileUploadedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileUploadedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::FileChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `IdentityAddedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IdentityAddedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::IdentityChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `IdentityRemovedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IdentityRemovedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::IdentityChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationCancelledFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationCancelledFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::InvitationChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationCreatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationCreatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::InvitationChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationDeclinedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationDeclinedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::InvitationChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationReceivedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationReceivedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::AddressedInvitation,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationRevisedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationRevisedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::AddressedInvitation,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationTurnedDownFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationTurnedDownFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::AddressedInvitation,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationUpdatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationUpdatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::InvitationChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `InvitationWithdrawnFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvitationWithdrawnFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::AddressedInvitation,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MemberJoinedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberJoinedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MemberJoined,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MemberLeftFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberLeftFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MemberLeft,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MemberRemovedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRemovedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MemberRemoved,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MemberRoleChangedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberRoleChangedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MemberRoleChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MemberUpdatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MemberUpdatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MemberUpdated,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `MembershipCreatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MembershipCreatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::MembershipCreated,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `RecoveryCodesIssuedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RecoveryCodesIssuedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SecondFactorsChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SecondFactorEnabledFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorEnabledFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SecondFactorsChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SecondFactorRemovedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SecondFactorRemovedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SecondFactorsChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SessionCreatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionCreatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SessionChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SessionEndedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SessionEndedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SessionChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `StreamBeatFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamBeatFrame {
    /// The `data` of its `data`.
    pub data: schemas::StreamBeat,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `StreamClosedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamClosedFrame {
    /// The `data` of its `data`.
    pub data: schemas::StreamClosed,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `StreamOpenedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StreamOpenedFrame {
    /// `id`.
    #[serde(default, deserialize_with = "super::some")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<Uuid>,
    /// The `data` of its `data`.
    pub data: schemas::StreamOpened,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SuperadminAddedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminAddedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SuperadminChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `SuperadminRemovedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SuperadminRemovedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::SuperadminChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `TelemetryConsentUpdatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryConsentUpdatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::TelemetryConsentUpdated,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `TermsAcceptedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TermsAcceptedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::TermsAccepted,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `UserUpdatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserUpdatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::UserUpdated,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `UserFileDeletedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFileDeletedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::UserFileChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `UserFileUploadedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserFileUploadedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::UserFileChanged,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `WorkspaceTransferredFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceTransferredFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::WorkspaceTransferred,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}

/// The schema `WorkspaceUpdatedFrame`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WorkspaceUpdatedFrame {
    /// `id`.
    pub id: Uuid,
    /// The `data` of its `data`.
    pub data: schemas::WorkspaceUpdated,
    /// The `trace_id` of its `data`.
    #[serde(deserialize_with = "Option::deserialize")]
    pub trace_id: Option<String>,
}
