// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'end_history_item_request.g.dart';

@JsonSerializable()
class EndHistoryItemRequest {
  const EndHistoryItemRequest({
    required this.expectVersion,
    required this.onValue,
    required this.reason,
  });

  factory EndHistoryItemRequest.fromJson(Map<String, Object?> json) =>
      _$EndHistoryItemRequestFromJson(json);

  final int expectVersion;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  final String reason;

  Map<String, Object?> toJson() => _$EndHistoryItemRequestToJson(this);
}
