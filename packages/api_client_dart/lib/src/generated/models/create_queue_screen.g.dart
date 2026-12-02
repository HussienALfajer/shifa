// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_queue_screen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateQueueScreen _$CreateQueueScreenFromJson(Map<String, dynamic> json) =>
    CreateQueueScreen(
      branchId: json['branchId'] as String,
      name: json['name'] as String,
      showBy: $enumDecode(_$ScreenShowByEnumMap, json['showBy']),
      memberIds: (json['memberIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      roomIds: (json['roomIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$CreateQueueScreenToJson(CreateQueueScreen instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'memberIds': ?instance.memberIds,
      'name': instance.name,
      'roomIds': ?instance.roomIds,
      'showBy': instance.showBy,
    };

const _$ScreenShowByEnumMap = {
  ScreenShowBy.doctor: 'doctor',
  ScreenShowBy.room: 'room',
};
