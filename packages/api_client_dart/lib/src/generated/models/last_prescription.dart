// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_line_content.dart';

part 'last_prescription.g.dart';

@JsonSerializable()
class LastPrescription {
  const LastPrescription({
    required this.doctorName,
    required this.documentId,
    required this.issuedAt,
    required this.lines,
  });

  factory LastPrescription.fromJson(Map<String, Object?> json) =>
      _$LastPrescriptionFromJson(json);

  final String doctorName;
  final String documentId;
  final DateTime issuedAt;
  final List<RxLineContent> lines;

  Map<String, Object?> toJson() => _$LastPrescriptionToJson(this);
}
