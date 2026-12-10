// The frames of the stream of the copy of the contract, as `just contract` makes them (ARCH-04):
// each frame with the name of its event, its `id` where it has one, and the `data` and the `trace_id`
// that its data holds.

import type * as schemas from './schemas.ts';

/** A frame of the stream: each schema that the schema `Frame` of the copy refers to. */
export type Frame =
  | ExportCompletedFrame
  | ExportFailedFrame
  | ExportRequestedFrame
  | FileDeletedFrame
  | FileUploadedFrame
  | IdentityAddedFrame
  | IdentityRemovedFrame
  | InvitationCancelledFrame
  | InvitationCreatedFrame
  | InvitationDeclinedFrame
  | InvitationReceivedFrame
  | InvitationRevisedFrame
  | InvitationTurnedDownFrame
  | InvitationUpdatedFrame
  | InvitationWithdrawnFrame
  | MemberJoinedFrame
  | MemberLeftFrame
  | MemberRemovedFrame
  | MemberRoleChangedFrame
  | MemberUpdatedFrame
  | MembershipCreatedFrame
  | RecoveryCodesIssuedFrame
  | SecondFactorEnabledFrame
  | SecondFactorRemovedFrame
  | SessionCreatedFrame
  | SessionEndedFrame
  | StreamBeatFrame
  | StreamClosedFrame
  | StreamOpenedFrame
  | SuperadminAddedFrame
  | SuperadminRemovedFrame
  | TelemetryConsentUpdatedFrame
  | TermsAcceptedFrame
  | UserUpdatedFrame
  | UserFileDeletedFrame
  | UserFileUploadedFrame
  | WorkspaceTransferredFrame
  | WorkspaceUpdatedFrame;

/** The schema `ExportCompletedFrame`. */
export interface ExportCompletedFrame {
  event: 'export.completed';
  id: string;
  data: schemas.ExportChanged;
  trace_id: string | null;
}

/** The schema `ExportFailedFrame`. */
export interface ExportFailedFrame {
  event: 'export.failed';
  id: string;
  data: schemas.ExportChanged;
  trace_id: string | null;
}

/** The schema `ExportRequestedFrame`. */
export interface ExportRequestedFrame {
  event: 'export.requested';
  id: string;
  data: schemas.ExportChanged;
  trace_id: string | null;
}

/** The schema `FileDeletedFrame`. */
export interface FileDeletedFrame {
  event: 'file.deleted';
  id: string;
  data: schemas.FileChanged;
  trace_id: string | null;
}

/** The schema `FileUploadedFrame`. */
export interface FileUploadedFrame {
  event: 'file.uploaded';
  id: string;
  data: schemas.FileChanged;
  trace_id: string | null;
}

/** The schema `IdentityAddedFrame`. */
export interface IdentityAddedFrame {
  event: 'identity.added';
  id: string;
  data: schemas.IdentityChanged;
  trace_id: string | null;
}

/** The schema `IdentityRemovedFrame`. */
export interface IdentityRemovedFrame {
  event: 'identity.removed';
  id: string;
  data: schemas.IdentityChanged;
  trace_id: string | null;
}

/** The schema `InvitationCancelledFrame`. */
export interface InvitationCancelledFrame {
  event: 'invitation.cancelled';
  id: string;
  data: schemas.InvitationChanged;
  trace_id: string | null;
}

/** The schema `InvitationCreatedFrame`. */
export interface InvitationCreatedFrame {
  event: 'invitation.created';
  id: string;
  data: schemas.InvitationChanged;
  trace_id: string | null;
}

/** The schema `InvitationDeclinedFrame`. */
export interface InvitationDeclinedFrame {
  event: 'invitation.declined';
  id: string;
  data: schemas.InvitationChanged;
  trace_id: string | null;
}

/** The schema `InvitationReceivedFrame`. */
export interface InvitationReceivedFrame {
  event: 'invitation.received';
  id: string;
  data: schemas.AddressedInvitation;
  trace_id: string | null;
}

/** The schema `InvitationRevisedFrame`. */
export interface InvitationRevisedFrame {
  event: 'invitation.revised';
  id: string;
  data: schemas.AddressedInvitation;
  trace_id: string | null;
}

/** The schema `InvitationTurnedDownFrame`. */
export interface InvitationTurnedDownFrame {
  event: 'invitation.turned_down';
  id: string;
  data: schemas.AddressedInvitation;
  trace_id: string | null;
}

/** The schema `InvitationUpdatedFrame`. */
export interface InvitationUpdatedFrame {
  event: 'invitation.updated';
  id: string;
  data: schemas.InvitationChanged;
  trace_id: string | null;
}

/** The schema `InvitationWithdrawnFrame`. */
export interface InvitationWithdrawnFrame {
  event: 'invitation.withdrawn';
  id: string;
  data: schemas.AddressedInvitation;
  trace_id: string | null;
}

/** The schema `MemberJoinedFrame`. */
export interface MemberJoinedFrame {
  event: 'member.joined';
  id: string;
  data: schemas.MemberJoined;
  trace_id: string | null;
}

/** The schema `MemberLeftFrame`. */
export interface MemberLeftFrame {
  event: 'member.left';
  id: string;
  data: schemas.MemberLeft;
  trace_id: string | null;
}

/** The schema `MemberRemovedFrame`. */
export interface MemberRemovedFrame {
  event: 'member.removed';
  id: string;
  data: schemas.MemberRemoved;
  trace_id: string | null;
}

/** The schema `MemberRoleChangedFrame`. */
export interface MemberRoleChangedFrame {
  event: 'member.role_changed';
  id: string;
  data: schemas.MemberRoleChanged;
  trace_id: string | null;
}

/** The schema `MemberUpdatedFrame`. */
export interface MemberUpdatedFrame {
  event: 'member.updated';
  id: string;
  data: schemas.MemberUpdated;
  trace_id: string | null;
}

/** The schema `MembershipCreatedFrame`. */
export interface MembershipCreatedFrame {
  event: 'membership.created';
  id: string;
  data: schemas.MembershipCreated;
  trace_id: string | null;
}

/** The schema `RecoveryCodesIssuedFrame`. */
export interface RecoveryCodesIssuedFrame {
  event: 'recovery_codes.issued';
  id: string;
  data: schemas.SecondFactorsChanged;
  trace_id: string | null;
}

/** The schema `SecondFactorEnabledFrame`. */
export interface SecondFactorEnabledFrame {
  event: 'second_factor.enabled';
  id: string;
  data: schemas.SecondFactorsChanged;
  trace_id: string | null;
}

/** The schema `SecondFactorRemovedFrame`. */
export interface SecondFactorRemovedFrame {
  event: 'second_factor.removed';
  id: string;
  data: schemas.SecondFactorsChanged;
  trace_id: string | null;
}

/** The schema `SessionCreatedFrame`. */
export interface SessionCreatedFrame {
  event: 'session.created';
  id: string;
  data: schemas.SessionChanged;
  trace_id: string | null;
}

/** The schema `SessionEndedFrame`. */
export interface SessionEndedFrame {
  event: 'session.ended';
  id: string;
  data: schemas.SessionChanged;
  trace_id: string | null;
}

/** The schema `StreamBeatFrame`. */
export interface StreamBeatFrame {
  event: 'stream.beat';
  data: schemas.StreamBeat;
  trace_id: string | null;
}

/** The schema `StreamClosedFrame`. */
export interface StreamClosedFrame {
  event: 'stream.closed';
  data: schemas.StreamClosed;
  trace_id: string | null;
}

/** The schema `StreamOpenedFrame`. */
export interface StreamOpenedFrame {
  event: 'stream.opened';
  id?: string;
  data: schemas.StreamOpened;
  trace_id: string | null;
}

/** The schema `SuperadminAddedFrame`. */
export interface SuperadminAddedFrame {
  event: 'superadmin.added';
  id: string;
  data: schemas.SuperadminChanged;
  trace_id: string | null;
}

/** The schema `SuperadminRemovedFrame`. */
export interface SuperadminRemovedFrame {
  event: 'superadmin.removed';
  id: string;
  data: schemas.SuperadminChanged;
  trace_id: string | null;
}

/** The schema `TelemetryConsentUpdatedFrame`. */
export interface TelemetryConsentUpdatedFrame {
  event: 'telemetry_consent.updated';
  id: string;
  data: schemas.TelemetryConsentUpdated;
  trace_id: string | null;
}

/** The schema `TermsAcceptedFrame`. */
export interface TermsAcceptedFrame {
  event: 'terms.accepted';
  id: string;
  data: schemas.TermsAccepted;
  trace_id: string | null;
}

/** The schema `UserUpdatedFrame`. */
export interface UserUpdatedFrame {
  event: 'user.updated';
  id: string;
  data: schemas.UserUpdated;
  trace_id: string | null;
}

/** The schema `UserFileDeletedFrame`. */
export interface UserFileDeletedFrame {
  event: 'user_file.deleted';
  id: string;
  data: schemas.UserFileChanged;
  trace_id: string | null;
}

/** The schema `UserFileUploadedFrame`. */
export interface UserFileUploadedFrame {
  event: 'user_file.uploaded';
  id: string;
  data: schemas.UserFileChanged;
  trace_id: string | null;
}

/** The schema `WorkspaceTransferredFrame`. */
export interface WorkspaceTransferredFrame {
  event: 'workspace.transferred';
  id: string;
  data: schemas.WorkspaceTransferred;
  trace_id: string | null;
}

/** The schema `WorkspaceUpdatedFrame`. */
export interface WorkspaceUpdatedFrame {
  event: 'workspace.updated';
  id: string;
  data: schemas.WorkspaceUpdated;
  trace_id: string | null;
}
