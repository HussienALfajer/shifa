// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'visit_service.g.dart';

@JsonSerializable()
class VisitService {
  const VisitService({
    required this.addedByName,
    required this.invoiceId,
    required this.invoiceLineId,
    required this.name,
    required this.quantity,
    required this.removable,
    required this.serviceId,
    this.price,
  });

  factory VisitService.fromJson(Map<String, Object?> json) =>
      _$VisitServiceFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? addedByName;
  final String invoiceId;
  final String invoiceLineId;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? price;
  final int quantity;
  final bool removable;
  final String serviceId;

  Map<String, Object?> toJson() => _$VisitServiceToJson(this);
}
