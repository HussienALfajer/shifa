// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueList _$QueueListFromJson(Map<String, dynamic> json) => QueueList(
  doctor: QueueDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  entries: (json['entries'] as List<dynamic>)
      .map((e) => QueueEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
  occurrence: QueueOccurrenceInfo.fromJson(
    json['occurrence'] as Map<String, dynamic>,
  ),
  queueId: json['queueId'] as String,
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$QueueListToJson(QueueList instance) => <String, dynamic>{
  'doctor': instance.doctor,
  'entries': instance.entries,
  'occurrence': instance.occurrence,
  'queueId': instance.queueId,
  'timeZone': instance.timeZone,
};
