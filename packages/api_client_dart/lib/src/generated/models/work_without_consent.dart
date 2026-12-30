// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_standing.dart';

part 'work_without_consent.g.dart';

@JsonSerializable()
class WorkWithoutConsent {
  const WorkWithoutConsent({
    required this.at,
    required this.byName,
    required this.onValue,
    required this.recordIds,
    required this.wentOn,
    required this.word,
  });

  factory WorkWithoutConsent.fromJson(Map<String, Object?> json) =>
      _$WorkWithoutConsentFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  final List<String> recordIds;
  final bool wentOn;
  final ConsentStanding word;

  Map<String, Object?> toJson() => _$WorkWithoutConsentToJson(this);
}
