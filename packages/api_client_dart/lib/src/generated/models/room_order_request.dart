// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'room_order_request.g.dart';

@JsonSerializable()
class RoomOrderRequest {
  const RoomOrderRequest({required this.branchId, required this.ids});

  factory RoomOrderRequest.fromJson(Map<String, Object?> json) =>
      _$RoomOrderRequestFromJson(json);

  final String branchId;
  final List<String> ids;

  Map<String, Object?> toJson() => _$RoomOrderRequestToJson(this);
}
