// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_invoice_input.g.dart';

@JsonSerializable()
class StopInvoiceInput {
  const StopInvoiceInput({required this.id, required this.version});

  factory StopInvoiceInput.fromJson(Map<String, Object?> json) =>
      _$StopInvoiceInputFromJson(json);

  final String id;
  final int version;

  Map<String, Object?> toJson() => _$StopInvoiceInputToJson(this);
}
