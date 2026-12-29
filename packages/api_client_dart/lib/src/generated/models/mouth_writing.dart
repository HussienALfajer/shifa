// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_writer.dart';

part 'mouth_writing.g.dart';

@JsonSerializable()
class MouthWriting {
  const MouthWriting({
    required this.by,
    required this.day,
    required this.visitId,
  });

  factory MouthWriting.fromJson(Map<String, Object?> json) =>
      _$MouthWritingFromJson(json);

  final ToothWriter by;
  final String day;
  final String visitId;

  Map<String, Object?> toJson() => _$MouthWritingToJson(this);
}
