// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_queue_screen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateQueueScreen _$UpdateQueueScreenFromJson(Map<String, dynamic> json) =>
    UpdateQueueScreen(
      expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
      name: json['name'] as String,
      showBy: $enumDecode(_$ScreenShowByEnumMap, json['showBy']),
      memberIds: (json['memberIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      roomIds: (json['roomIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$UpdateQueueScreenToJson(UpdateQueueScreen instance) =>
    <String, dynamic>{
      'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
      'memberIds': ?instance.memberIds,
      'name': instance.name,
      'roomIds': ?instance.roomIds,
      'showBy': instance.showBy,
    };

const _$ScreenShowByEnumMap = {
  ScreenShowBy.doctor: 'doctor',
  ScreenShowBy.room: 'room',
};
