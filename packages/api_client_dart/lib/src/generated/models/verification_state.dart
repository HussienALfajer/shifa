// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'pending_verification.dart';
import 'verification_action.dart';
import 'verification_details.dart';
import 'verification_paper.dart';
import 'verification_state_key.dart';

part 'verification_state.g.dart';

@JsonSerializable()
class VerificationState {
  const VerificationState({
    required this.allowed,
    required this.approved,
    required this.licenceEndsIn,
    required this.papers,
    required this.pending,
    required this.reason,
    required this.state,
    required this.submittedAt,
    required this.verifiedAt,
    required this.version,
  });

  factory VerificationState.fromJson(Map<String, Object?> json) =>
      _$VerificationStateFromJson(json);

  final List<VerificationAction> allowed;
  @JsonKey(includeIfNull: true)
  final VerificationDetails? approved;
  @JsonKey(includeIfNull: true)
  final int? licenceEndsIn;
  final List<VerificationPaper> papers;
  @JsonKey(includeIfNull: true)
  final PendingVerification? pending;
  @JsonKey(includeIfNull: true)
  final String? reason;
  final VerificationStateKey state;
  @JsonKey(includeIfNull: true)
  final DateTime? submittedAt;
  @JsonKey(includeIfNull: true)
  final DateTime? verifiedAt;
  final int version;

  Map<String, Object?> toJson() => _$VerificationStateToJson(this);
}
