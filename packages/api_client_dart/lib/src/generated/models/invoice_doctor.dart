// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'invoice_doctor.g.dart';

@JsonSerializable()
class InvoiceDoctor {
  const InvoiceDoctor({required this.memberId, required this.name});

  factory InvoiceDoctor.fromJson(Map<String, Object?> json) =>
      _$InvoiceDoctorFromJson(json);

  final String memberId;
  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$InvoiceDoctorToJson(this);
}
