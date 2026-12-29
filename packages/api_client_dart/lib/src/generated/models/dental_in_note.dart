// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'dental_in_note.g.dart';

@JsonSerializable()
class DentalInNote {
  const DentalInNote({
    required this.linkId,
    required this.recordId,
    required this.version,
  });

  factory DentalInNote.fromJson(Map<String, Object?> json) =>
      _$DentalInNoteFromJson(json);

  final String linkId;
  final String recordId;
  final int version;

  Map<String, Object?> toJson() => _$DentalInNoteToJson(this);
}
