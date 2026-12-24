// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'notice_subject.g.dart';

@JsonSerializable()
class NoticeSubject {
  const NoticeSubject({
    required this.appointmentId,
    required this.doctorName,
    required this.patientName,
    required this.startsAt,
  });

  factory NoticeSubject.fromJson(Map<String, Object?> json) =>
      _$NoticeSubjectFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? appointmentId;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final String? patientName;
  @JsonKey(includeIfNull: true)
  final DateTime? startsAt;

  Map<String, Object?> toJson() => _$NoticeSubjectToJson(this);
}
