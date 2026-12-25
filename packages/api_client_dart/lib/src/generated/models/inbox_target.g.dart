// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'inbox_target.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InboxTarget _$InboxTargetFromJson(Map<String, dynamic> json) => InboxTarget(
  id: json['id'] as String?,
  kind: $enumDecode(_$InboxTargetKindEnumMap, json['kind']),
);

Map<String, dynamic> _$InboxTargetToJson(InboxTarget instance) =>
    <String, dynamic>{'id': instance.id, 'kind': instance.kind};

const _$InboxTargetKindEnumMap = {
  InboxTargetKind.appointment: 'appointment',
  InboxTargetKind.paper: 'paper',
  InboxTargetKind.person: 'person',
  InboxTargetKind.devices: 'devices',
};
