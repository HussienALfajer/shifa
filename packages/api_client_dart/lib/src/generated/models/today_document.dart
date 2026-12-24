// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_kind.dart';
import 'document_number.dart';
import 'today_patient.dart';

part 'today_document.g.dart';

@JsonSerializable()
class TodayDocument {
  const TodayDocument({
    required this.cancelledAfterPrint,
    required this.cancelledAt,
    required this.doctorName,
    required this.id,
    required this.issuedAt,
    required this.kind,
    required this.number,
    required this.patient,
    required this.printed,
    required this.recoveredAt,
  });

  factory TodayDocument.fromJson(Map<String, Object?> json) =>
      _$TodayDocumentFromJson(json);

  final bool cancelledAfterPrint;
  @JsonKey(includeIfNull: true)
  final DateTime? cancelledAt;
  final String doctorName;
  final String id;
  final DateTime issuedAt;
  final DocumentKind kind;
  final DocumentNumber number;
  final TodayPatient patient;
  final bool printed;
  @JsonKey(includeIfNull: true)
  final DateTime? recoveredAt;

  Map<String, Object?> toJson() => _$TodayDocumentToJson(this);
}
