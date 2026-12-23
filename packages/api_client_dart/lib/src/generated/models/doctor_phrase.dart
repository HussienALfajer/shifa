// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'doctor_phrase.g.dart';

@JsonSerializable()
class DoctorPhrase {
  const DoctorPhrase({
    required this.id,
    required this.label,
    required this.lastUsedAt,
    required this.linkId,
    required this.position,
    required this.text,
    required this.useCount,
    required this.version,
  });

  factory DoctorPhrase.fromJson(Map<String, Object?> json) =>
      _$DoctorPhraseFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final String? label;
  @JsonKey(includeIfNull: true)
  final DateTime? lastUsedAt;
  final String linkId;
  final int position;
  final String text;
  final int useCount;
  final int version;

  Map<String, Object?> toJson() => _$DoctorPhraseToJson(this);
}
