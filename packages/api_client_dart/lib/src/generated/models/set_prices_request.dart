// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'service_price_row.dart';

part 'set_prices_request.g.dart';

@JsonSerializable()
class SetPricesRequest {
  const SetPricesRequest({required this.commandId, required this.rows});

  factory SetPricesRequest.fromJson(Map<String, Object?> json) =>
      _$SetPricesRequestFromJson(json);

  final String commandId;
  final List<ServicePriceRow> rows;

  Map<String, Object?> toJson() => _$SetPricesRequestToJson(this);
}
