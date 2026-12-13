// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';

part 'allocation_input.g.dart';

@JsonSerializable()
class AllocationInput {
  const AllocationInput({
    required this.amount,
    required this.invoiceId,
    required this.lineId,
  });

  factory AllocationInput.fromJson(Map<String, Object?> json) =>
      _$AllocationInputFromJson(json);

  final AmountMinor amount;
  final String invoiceId;
  final String lineId;

  Map<String, Object?> toJson() => _$AllocationInputToJson(this);
}
