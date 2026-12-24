// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'notice_kind.dart';
import 'notice_subject.dart';

part 'notice.g.dart';

@JsonSerializable()
class Notice {
  const Notice({
    required this.at,
    required this.branchId,
    required this.count,
    required this.handledBy,
    required this.id,
    required this.kind,
    required this.readAt,
    required this.subject,
  });

  factory Notice.fromJson(Map<String, Object?> json) => _$NoticeFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? branchId;
  final int count;
  @JsonKey(includeIfNull: true)
  final String? handledBy;
  final String id;
  final NoticeKind kind;
  @JsonKey(includeIfNull: true)
  final DateTime? readAt;
  @JsonKey(includeIfNull: true)
  final NoticeSubject? subject;

  Map<String, Object?> toJson() => _$NoticeToJson(this);
}
