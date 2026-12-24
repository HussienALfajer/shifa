// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'installment_call.dart';

part 'report_installment.g.dart';

@JsonSerializable()
class ReportInstallment {
  const ReportInstallment({
    required this.id,
    required this.lastCall,
    required this.overdueDays,
    required this.phone,
  });

  factory ReportInstallment.fromJson(Map<String, Object?> json) =>
      _$ReportInstallmentFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final InstallmentCall? lastCall;
  final int overdueDays;
  final String phone;

  Map<String, Object?> toJson() => _$ReportInstallmentToJson(this);
}
