// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'room_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoomList _$RoomListFromJson(Map<String, dynamic> json) => RoomList(
  countsByBranch: (json['countsByBranch'] as List<dynamic>)
      .map((e) => RoomBranchCount.fromJson(e as Map<String, dynamic>))
      .toList(),
  items: (json['items'] as List<dynamic>)
      .map((e) => Room.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$RoomListToJson(RoomList instance) => <String, dynamic>{
  'countsByBranch': instance.countsByBranch,
  'items': instance.items,
};
