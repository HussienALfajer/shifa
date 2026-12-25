// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'inbox_subject.g.dart';

@JsonSerializable()
class InboxSubject {
  const InboxSubject({
    required this.ahead,
    required this.delayMinutes,
    required this.destination,
    required this.expectedAt,
    required this.number,
    required this.startsAt,
  });

  factory InboxSubject.fromJson(Map<String, Object?> json) =>
      _$InboxSubjectFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final String? destination;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  @JsonKey(includeIfNull: true)
  final int? number;
  @JsonKey(includeIfNull: true)
  final DateTime? startsAt;

  Map<String, Object?> toJson() => _$InboxSubjectToJson(this);
}
