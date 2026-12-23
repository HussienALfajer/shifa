// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'note_section_input.g.dart';

@JsonSerializable()
class NoteSectionInput {
  const NoteSectionInput({
    required this.baseVersion,
    required this.linkId,
    required this.text,
    this.copiedFrom,
  });

  factory NoteSectionInput.fromJson(Map<String, Object?> json) =>
      _$NoteSectionInputFromJson(json);

  final int baseVersion;
  @JsonKey(includeIfNull: false)
  final String? copiedFrom;
  final String linkId;
  final String text;

  Map<String, Object?> toJson() => _$NoteSectionInputToJson(this);
}
