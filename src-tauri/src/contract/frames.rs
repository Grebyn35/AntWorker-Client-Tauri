//! The frames of the stream of the copy of the contract, as `just contract` makes them
//! (ARCH-04): each frame with its `id` where it has one, and the `data` and the `trace_id` that
//! its data holds.

use serde::{Deserialize, Serialize};

use super::{Uuid, schemas};

/// A frame of the stream: each schema that the schema `Frame` of the copy refers to, by the name
/// of its event. Each is read through `object`, since serde reads it from what it holds of the
/// frame apart from the deserializer.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "event")]
pub enum Frame {
    /// `export.completed`.
    #[serde(rename = "export.completed")]
    #[serde(deserialize_with = "super::object")]
    ExportCompleted(ExportCompletedFrame),
    /// `export.failed`.
    #[serde(rename = "export.failed")]
    #[serde(deserialize_with = "super::object")]
    ExportFailed(ExportFailedFrame),
    /// `export.requested`.
    #[serde(rename = "export.requested")]
    #[serde(deserialize_with = "super::object")]
    ExportRequested(ExportRequestedFrame),
    /// `file.deleted`.
    #[serde(rename = "file.deleted")]
    #[serde(deserialize_with = "super::object")]
    FileDeleted(FileDeletedFrame),
    /// `file.uploaded`.
    #[serde(rename = "file.uploaded")]
    #[serde(deserialize_with = "super::object")]
    FileUploaded(FileUploadedFrame),
    /// `identity.added`.
    #[serde(rename = "identity.added")]
    #[serde(deserialize_with = "super::object")]
    IdentityAdded(IdentityAddedFrame),
    /// `identity.removed`.
    #[serde(rename = "identity.removed")]
    #[serde(deserialize_with = "super::object")]
    IdentityRemoved(IdentityRemovedFrame),
    /// `invitation.cancelled`.
    #[serde(rename = "invitation.cancelled")]
    #[serde(deserialize_with = "super::object")]
    InvitationCancelled(InvitationCancelledFrame),
    /// `invitation.created`.
    #[serde(rename = "invitation.created")]
    #[serde(deserialize_with = "super::object")]
    InvitationCreated(InvitationCreatedFrame),
    /// `invitation.declined`.
    #[serde(rename = "invitation.declined")]
    #[serde(deserialize_with = "super::object")]
    InvitationDeclined(InvitationDeclinedFrame),
    /// `invitation.received`.
    #[serde(rename = "invitation.received")]
    #[serde(deserialize_with = "super::object")]
    InvitationReceived(InvitationReceivedFrame),
    /// `invitation.revised`.
    #[serde(rename = "invitation.revised")]
    #[serde(deserialize_with = "super::object")]
    InvitationRevised(InvitationRevisedFrame),
    /// `invitation.turned_down`.
    #[serde(rename = "invitation.turned_down")]
    #[serde(deserialize_with = "super::object")]
    InvitationTurnedDown(InvitationTurnedDownFrame),
    /// `invitation.updated`.
    #[serde(rename = "invitation.updated")]
    #[serde(deserialize_with = "super::object")]
    InvitationUpdated(InvitationUpdatedFrame),
    /// `invitation.withdrawn`.
    #[serde(rename = "invitation.withdrawn")]
    #[serde(deserialize_with = "super::object")]
    InvitationWithdrawn(InvitationWithdrawnFrame),
    /// `member.joined`.
    #[serde(rename = "member.joined")]
    #[serde(deserialize_with = "super::object")]
    MemberJoined(MemberJoinedFrame),
    /// `member.left`.
    #[serde(rename = "member.left")]
    #[serde(deserialize_with = "super::object")]
    MemberLeft(MemberLeftFrame),
    /// `member.removed`.
    #[serde(rename = "member.removed")]
    #[serde(deserialize_with = "super::object")]
    MemberRemoved(MemberRemovedFrame),
    /// `member.role_changed`.
    #[serde(rename = "member.role_changed")]
    #[serde(deserialize_with = "super::object")]
    MemberRoleChanged(MemberRoleChangedFrame),
    /// `member.updated`.
    #[serde(rename = "member.updated")]
    #[serde(deserialize_with = "super::object")]
    MemberUpdated(MemberUpdatedFrame),
    /// `membership.created`.
    #[serde(rename = "membership.created")]
    #[serde(deserialize_with = "super::object")]
    MembershipCreated(MembershipCreatedFrame),
    /// `recovery_codes.issued`.
    #[serde(rename = "recovery_codes.issued")]
    #[serde(deserialize_with = "super::object")]
    RecoveryCodesIssued(RecoveryCodesIssuedFrame),
    /// `second_factor.enabled`.
    #[serde(rename = "second_factor.enabled")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorEnabled(SecondFactorEnabledFrame),
    /// `second_factor.removed`.
    #[serde(rename = "second_factor.removed")]
    #[serde(deserialize_with = "super::object")]
    SecondFactorRemoved(SecondFactorRemovedFrame),
    /// `session.created`.
    #[serde(rename = "session.created")]
    #[serde(deserialize_with = "super::object")]
    SessionCreated(SessionCreatedFrame),
    /// `session.ended`.
    #[serde(rename = "session.ended")]
    #[serde(deserialize_with = "super::object")]
    SessionEnded(SessionEndedFrame),
    /// `stream.beat`.
    #[serde(rename = "stream.beat")]
    #[serde(deserialize_with = "super::object")]
    StreamBeat(StreamBeatFrame),
    /// `stream.closed`.
    #[serde(rename = "stream.closed")]
    #[serde(deserialize_with = "super::object")]
    StreamClosed(StreamClosedFrame),
    /// `stream.opened`.
    #[serde(rename = "stream.opened")]
    #[serde(deserialize_with = "super::object")]
    StreamOpened(StreamOpenedFrame),
    /// `superadmin.added`.
    #[serde(rename = "superadmin.added")]
    #[serde(deserialize_with = "super::object")]
    SuperadminAdded(SuperadminAddedFrame),
    /// `superadmin.removed`.
    #[serde(rename = "superadmin.removed")]
    #[serde(deserialize_with = "super::object")]
    SuperadminRemoved(SuperadminRemovedFrame),
    /// `telemetry_consent.updated`.
    #[serde(rename = "telemetry_consent.updated")]
    #[serde(deserialize_with = "super::object")]
    TelemetryConsentUpdated(TelemetryConsentUpdatedFrame),
    /// `terms.accepted`.
    #[serde(rename = "terms.accepted")]
    #[serde(deserialize_with = "super::object")]
    TermsAccepted(TermsAcceptedFrame),
    /// `user.updated`.
    #[serde(rename = "user.updated")]
    #[serde(deserialize_with = "super::object")]
    UserUpdated(UserUpdatedFrame),
    /// `user_file.deleted`.
    #[serde(rename = "user_file.deleted")]
    #[serde(deserialize_with = "super::object")]
    UserFileDeleted(UserFileDeletedFrame),
    /// `user_file.uploaded`.
    #[serde(rename = "user_file.uploaded")]
    #[serde(deserialize_with = "super::object")]
    UserFileUploaded(UserFileUploadedFrame),
    /// `workspace.transferred`.
    #[serde(rename = "workspace.transferred")]
    #[serde(deserialize_with = "super::object")]
    WorkspaceTransferred(WorkspaceTransferredFrame),
    /// `workspace.updated`.
    #[serde(rename = "workspace.updated")]
    #[serde(deserialize_with = "super::object")]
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
