// The error codes of the team, its branches and a member's own account, a part of `ErrorCode`
// (errors.ts).

export const TEAM_ERRORS = [
  // team and invitations (A-01-04)
  'last_owner',
  'phone_in_team',
  'account_shared',
  'permission_not_sensitive',
  // branches (A-01-05)
  'last_branch',
  'branch_archived',
  // clinic switcher (A-01-05)
  'clinic_suspended',
  'no_clinic',
  'branch_not_held',
  // account API gaps (A-01-09)
  'password_unchanged',
  'branch_required',
  'owner_mfa_platform',
  'mfa_already_enrolled',
  'mfa_not_started',
  'mfa_not_owed',
  'mfa_not_enrolled',
  'owner_role_protected',
  'owner_link_platform',
  // account and platform API gaps (A-01-11)
  'owner_account_exists',
  // team and branch API gaps (A-01-12)
  'member_deactivated',
  'member_not_deactivated',
  'member_account_exists',
  'self_action',
  'invitation_other_phone',
  'branch_not_archived',
] as const;
