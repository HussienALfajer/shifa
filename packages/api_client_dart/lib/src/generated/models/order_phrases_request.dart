// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'order_phrases_request.g.dart';

@JsonSerializable()
class OrderPhrasesRequest {
  const OrderPhrasesRequest({required this.ids, required this.linkId});

  factory OrderPhrasesRequest.fromJson(Map<String, Object?> json) =>
      _$OrderPhrasesRequestFromJson(json);

  final List<String> ids;
  final String linkId;

  Map<String, Object?> toJson() => _$OrderPhrasesRequestToJson(this);
}
