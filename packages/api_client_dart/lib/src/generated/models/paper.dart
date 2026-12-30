// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_paper_kind.dart';
import 'my_paper_state.dart';
import 'paper_mark.dart';

part 'paper.g.dart';

@JsonSerializable()
class Paper {
  const Paper({
    required this.clinicName,
    required this.date,
    required this.doctorName,
    required this.editedAt,
    required this.id,
    required this.isNew,
    required this.kind,
    required this.linkId,
    required this.mark,
    required this.personId,
    required this.replacedBy,
    required this.state,
    required this.title,
  });

  factory Paper.fromJson(Map<String, Object?> json) => _$PaperFromJson(json);

  final String clinicName;
  final String date;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final DateTime? editedAt;
  final String id;
  final bool isNew;
  final MyPaperKind kind;
  final String linkId;
  @JsonKey(includeIfNull: true)
  final PaperMark? mark;
  final String personId;
  @JsonKey(includeIfNull: true)
  final String? replacedBy;
  final MyPaperState state;
  @JsonKey(includeIfNull: true)
  final String? title;

  Map<String, Object?> toJson() => _$PaperToJson(this);
}
