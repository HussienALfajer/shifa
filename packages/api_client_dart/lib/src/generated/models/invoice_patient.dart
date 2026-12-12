// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'invoice_patient.g.dart';

@JsonSerializable()
class InvoicePatient {
  const InvoicePatient({
    required this.displayName,
    required this.fileNumber,
    required this.id,
  });

  factory InvoicePatient.fromJson(Map<String, Object?> json) =>
      _$InvoicePatientFromJson(json);

  final String displayName;
  final int fileNumber;
  final String id;

  Map<String, Object?> toJson() => _$InvoicePatientToJson(this);
}
