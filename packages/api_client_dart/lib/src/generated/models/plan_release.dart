// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';
import 'patient_app_account.dart';
import 'release_action.dart';
import 'release_how.dart';
import 'release_state.dart';

part 'plan_release.g.dart';

@JsonSerializable()
class PlanRelease {
  const PlanRelease({
    required this.account,
    required this.allowed,
    required this.at,
    required this.byName,
    required this.earlierOpenedAt,
    required this.how,
    required this.openedAt,
    required this.sentOffer,
    required this.state,
    required this.version,
  });

  factory PlanRelease.fromJson(Map<String, Object?> json) =>
      _$PlanReleaseFromJson(json);

  final PatientAppAccount account;
  final List<ReleaseAction> allowed;
  @JsonKey(includeIfNull: true)
  final DateTime? at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final DateTime? earlierOpenedAt;
  @JsonKey(includeIfNull: true)
  final ReleaseHow? how;
  @JsonKey(includeIfNull: true)
  final DateTime? openedAt;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? sentOffer;
  final ReleaseState state;
  final int version;

  Map<String, Object?> toJson() => _$PlanReleaseToJson(this);
}
