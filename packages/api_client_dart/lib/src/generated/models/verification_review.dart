// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'already_decided.dart';
import 'opened_by.dart';
import 'review_clinic.dart';
import 'review_paper.dart';
import 'same_licence.dart';
import 'verification_details.dart';
import 'verification_item_kind.dart';
import 'verification_state_key.dart';

part 'verification_review.g.dart';

@JsonSerializable()
class VerificationReview {
  const VerificationReview({
    required this.approved,
    required this.clinics,
    required this.decided,
    required this.id,
    required this.kind,
    required this.onlineBookings,
    required this.openedBy,
    required this.papers,
    required this.reason,
    required this.sameLicence,
    required this.sent,
    required this.sentAt,
    required this.state,
    required this.verifiedAt,
    required this.version,
  });

  factory VerificationReview.fromJson(Map<String, Object?> json) =>
      _$VerificationReviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final VerificationDetails? approved;
  final List<ReviewClinic> clinics;
  @JsonKey(includeIfNull: true)
  final AlreadyDecided? decided;
  final String id;
  final VerificationItemKind kind;
  final int onlineBookings;
  @JsonKey(includeIfNull: true)
  final OpenedBy? openedBy;
  final List<ReviewPaper> papers;
  @JsonKey(includeIfNull: true)
  final String? reason;
  final List<SameLicence> sameLicence;
  @JsonKey(includeIfNull: true)
  final VerificationDetails? sent;
  @JsonKey(includeIfNull: true)
  final DateTime? sentAt;
  final VerificationStateKey state;
  @JsonKey(includeIfNull: true)
  final DateTime? verifiedAt;
  final int version;

  Map<String, Object?> toJson() => _$VerificationReviewToJson(this);
}
