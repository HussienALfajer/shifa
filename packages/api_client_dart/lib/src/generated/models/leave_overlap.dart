// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';

part 'leave_overlap.g.dart';

@JsonSerializable()
class LeaveOverlap {
  const LeaveOverlap({
    required this.doctorName,
    required this.documentId,
    required this.from,
    required this.number,
    required this.to,
  });

  factory LeaveOverlap.fromJson(Map<String, Object?> json) =>
      _$LeaveOverlapFromJson(json);

  final String doctorName;
  final String documentId;
  final String from;
  final DocumentNumber number;
  final String to;

  Map<String, Object?> toJson() => _$LeaveOverlapToJson(this);
}
