// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_treatment.dart';
import 'consent_words.dart';

part 'consent_page_content.g.dart';

@JsonSerializable()
class ConsentPageContent {
  const ConsentPageContent({
    required this.dentistName,
    required this.items,
    required this.line,
    required this.minor,
    required this.patientName,
    required this.text,
  });

  factory ConsentPageContent.fromJson(Map<String, Object?> json) =>
      _$ConsentPageContentFromJson(json);

  final String dentistName;
  final List<ConsentTreatment> items;
  @JsonKey(includeIfNull: true)
  final String? line;
  final bool minor;
  final String patientName;
  final ConsentWords text;

  Map<String, Object?> toJson() => _$ConsentPageContentToJson(this);
}
