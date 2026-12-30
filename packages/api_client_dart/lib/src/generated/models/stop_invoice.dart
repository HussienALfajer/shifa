// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_invoice.g.dart';

@JsonSerializable()
class StopInvoice {
  const StopInvoice({required this.id, required this.version});

  factory StopInvoice.fromJson(Map<String, Object?> json) =>
      _$StopInvoiceFromJson(json);

  final String id;
  final int version;

  Map<String, Object?> toJson() => _$StopInvoiceToJson(this);
}
