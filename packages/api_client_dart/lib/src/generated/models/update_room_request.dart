// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'room_kind.dart';

part 'update_room_request.g.dart';

@JsonSerializable()
class UpdateRoomRequest {
  const UpdateRoomRequest({
    required this.expectedUpdatedAt,
    this.kind,
    this.name,
  });

  factory UpdateRoomRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateRoomRequestFromJson(json);

  final DateTime expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final RoomKind? kind;
  @JsonKey(includeIfNull: false)
  final String? name;

  Map<String, Object?> toJson() => _$UpdateRoomRequestToJson(this);
}
