// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stop_invoice_input.dart';

part 'stop_versions_input.g.dart';

@JsonSerializable()
class StopVersionsInput {
  const StopVersionsInput({required this.invoices, required this.plan});

  factory StopVersionsInput.fromJson(Map<String, Object?> json) =>
      _$StopVersionsInputFromJson(json);

  final List<StopInvoiceInput> invoices;
  final int plan;

  Map<String, Object?> toJson() => _$StopVersionsInputToJson(this);
}
