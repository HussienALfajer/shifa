// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'addendum_reason.dart';
import 'unsigned_patient.dart';

part 'addendum_notice.g.dart';

@JsonSerializable()
class AddendumNotice {
  const AddendumNotice({
    required this.addendumId,
    required this.at,
    required this.authorName,
    required this.patient,
    required this.reason,
    required this.visitId,
  });

  factory AddendumNotice.fromJson(Map<String, Object?> json) =>
      _$AddendumNoticeFromJson(json);

  final String addendumId;
  final DateTime at;
  final String authorName;
  final UnsignedPatient patient;
  final AddendumReason reason;
  final String visitId;

  Map<String, Object?> toJson() => _$AddendumNoticeToJson(this);
}
