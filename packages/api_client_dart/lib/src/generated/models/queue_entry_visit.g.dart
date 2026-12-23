// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_entry_visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueEntryVisit _$QueueEntryVisitFromJson(Map<String, dynamic> json) =>
    QueueEntryVisit(
      hasVitals: json['hasVitals'] as bool,
      id: json['id'] as String,
      state: $enumDecode(_$VisitStateEnumMap, json['state']),
    );

Map<String, dynamic> _$QueueEntryVisitToJson(QueueEntryVisit instance) =>
    <String, dynamic>{
      'hasVitals': instance.hasVitals,
      'id': instance.id,
      'state': instance.state,
    };

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
