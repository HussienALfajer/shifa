// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'consent_word.dart';
import 'mouth_area.dart';
import 'tooth_number.dart';

part 'consent_need.g.dart';

@JsonSerializable()
class ConsentNeed {
  const ConsentNeed({
    required this.area,
    required this.consentId,
    required this.kind,
    required this.name,
    required this.onValue,
    required this.planItemId,
    required this.planName,
    required this.recordIds,
    required this.teeth,
    required this.word,
  });

  factory ConsentNeed.fromJson(Map<String, Object?> json) =>
      _$ConsentNeedFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: true)
  final String? consentId;
  final ConsentKind kind;
  final String name;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  @JsonKey(includeIfNull: true)
  final String? planItemId;
  @JsonKey(includeIfNull: true)
  final String? planName;
  final List<String> recordIds;
  final List<ToothNumber> teeth;
  final ConsentWord word;

  Map<String, Object?> toJson() => _$ConsentNeedToJson(this);
}
