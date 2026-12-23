// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'confirm_history_item_request.g.dart';

@JsonSerializable()
class ConfirmHistoryItemRequest {
  const ConfirmHistoryItemRequest({required this.expectVersion});

  factory ConfirmHistoryItemRequest.fromJson(Map<String, Object?> json) =>
      _$ConfirmHistoryItemRequestFromJson(json);

  final int expectVersion;

  Map<String, Object?> toJson() => _$ConfirmHistoryItemRequestToJson(this);
}
