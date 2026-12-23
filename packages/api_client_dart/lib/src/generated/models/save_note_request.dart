// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'note_section_input.dart';

part 'save_note_request.g.dart';

@JsonSerializable()
class SaveNoteRequest {
  const SaveNoteRequest({
    required this.commandId,
    required this.deviceTime,
    required this.sections,
  });

  factory SaveNoteRequest.fromJson(Map<String, Object?> json) =>
      _$SaveNoteRequestFromJson(json);

  final String commandId;
  final DateTime deviceTime;
  final List<NoteSectionInput> sections;

  Map<String, Object?> toJson() => _$SaveNoteRequestToJson(this);
}
