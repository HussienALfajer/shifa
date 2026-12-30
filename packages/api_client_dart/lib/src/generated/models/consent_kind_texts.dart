// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_consent_text.dart';
import 'consent_kind.dart';
import 'consent_words.dart';

part 'consent_kind_texts.g.dart';

@JsonSerializable()
class ConsentKindTexts {
  const ConsentKindTexts({
    required this.kind,
    required this.revision,
    required this.shifa,
    required this.versions,
  });

  factory ConsentKindTexts.fromJson(Map<String, Object?> json) =>
      _$ConsentKindTextsFromJson(json);

  final ConsentKind kind;
  final int revision;
  @JsonKey(includeIfNull: true)
  final ConsentWords? shifa;
  final List<ClinicConsentText> versions;

  Map<String, Object?> toJson() => _$ConsentKindTextsToJson(this);
}
