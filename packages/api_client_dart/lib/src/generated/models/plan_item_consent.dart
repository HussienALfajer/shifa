// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_word.dart';

part 'plan_item_consent.g.dart';

@JsonSerializable()
class PlanItemConsent {
  const PlanItemConsent({required this.onValue, required this.word});

  factory PlanItemConsent.fromJson(Map<String, Object?> json) =>
      _$PlanItemConsentFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  final ConsentWord word;

  Map<String, Object?> toJson() => _$PlanItemConsentToJson(this);
}
