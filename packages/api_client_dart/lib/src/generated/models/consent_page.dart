// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_page_content.dart';
import 'consent_page_state.dart';
import 'document_number.dart';
import 'print_image_url.dart';

part 'consent_page.g.dart';

@JsonSerializable()
class ConsentPage {
  const ConsentPage({
    required this.clinicName,
    required this.content,
    required this.logo,
    required this.memberName,
    required this.number,
    required this.signedAt,
    required this.state,
  });

  factory ConsentPage.fromJson(Map<String, Object?> json) =>
      _$ConsentPageFromJson(json);

  final String clinicName;
  @JsonKey(includeIfNull: true)
  final ConsentPageContent? content;
  @JsonKey(includeIfNull: true)
  final PrintImageUrl? logo;
  final String memberName;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? number;
  @JsonKey(includeIfNull: true)
  final DateTime? signedAt;
  final ConsentPageState state;

  Map<String, Object?> toJson() => _$ConsentPageToJson(this);
}
