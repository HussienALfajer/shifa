// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'invoice_plan_ref.g.dart';

@JsonSerializable()
class InvoicePlanRef {
  const InvoicePlanRef({required this.id});

  factory InvoicePlanRef.fromJson(Map<String, Object?> json) =>
      _$InvoicePlanRefFromJson(json);

  final String id;

  Map<String, Object?> toJson() => _$InvoicePlanRefToJson(this);
}
