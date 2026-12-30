// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stop_invoice.dart';

part 'stop_versions.g.dart';

@JsonSerializable()
class StopVersions {
  const StopVersions({required this.invoices, required this.plan});

  factory StopVersions.fromJson(Map<String, Object?> json) =>
      _$StopVersionsFromJson(json);

  final List<StopInvoice> invoices;
  final int plan;

  Map<String, Object?> toJson() => _$StopVersionsToJson(this);
}
