// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'count_currency_input.dart';

part 'count_request.g.dart';

@JsonSerializable()
class CountRequest {
  const CountRequest({required this.commandId, required this.counts});

  factory CountRequest.fromJson(Map<String, Object?> json) =>
      _$CountRequestFromJson(json);

  final String commandId;
  final List<CountCurrencyInput> counts;

  Map<String, Object?> toJson() => _$CountRequestToJson(this);
}
