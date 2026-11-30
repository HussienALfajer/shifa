// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'room_kind.dart';

part 'create_room_request.g.dart';

@JsonSerializable()
class CreateRoomRequest {
  const CreateRoomRequest({
    required this.branchId,
    required this.kind,
    required this.name,
  });

  factory CreateRoomRequest.fromJson(Map<String, Object?> json) =>
      _$CreateRoomRequestFromJson(json);

  final String branchId;
  final RoomKind kind;
  final String name;

  Map<String, Object?> toJson() => _$CreateRoomRequestToJson(this);
}
