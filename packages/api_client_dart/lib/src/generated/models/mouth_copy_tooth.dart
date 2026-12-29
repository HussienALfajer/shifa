// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_kind.dart';
import 'mouth_copy_kinds.dart';
import 'tooth_marks.dart';
import 'tooth_number.dart';

part 'mouth_copy_tooth.g.dart';

@JsonSerializable()
class MouthCopyTooth {
  const MouthCopyTooth({
    required this.beside,
    required this.dot,
    required this.found,
    required this.has,
    required this.kinds,
    required this.marks,
    required this.place,
    required this.plan,
    required this.tooth,
    required this.words,
  });

  factory MouthCopyTooth.fromJson(Map<String, Object?> json) =>
      _$MouthCopyToothFromJson(json);

  final bool beside;
  @JsonKey(includeIfNull: true)
  final FoundKind? dot;
  final List<String> found;
  final List<String> has;
  final MouthCopyKinds kinds;
  final ToothMarks marks;
  final String place;
  final List<String> plan;
  final ToothNumber tooth;
  final String words;

  Map<String, Object?> toJson() => _$MouthCopyToothToJson(this);
}
