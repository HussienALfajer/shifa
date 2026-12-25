// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'inbox_subject.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InboxSubject _$InboxSubjectFromJson(Map<String, dynamic> json) => InboxSubject(
  ahead: (json['ahead'] as num?)?.toInt(),
  delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
  destination: json['destination'] as String?,
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  number: (json['number'] as num?)?.toInt(),
  startsAt: json['startsAt'] == null
      ? null
      : DateTime.parse(json['startsAt'] as String),
);

Map<String, dynamic> _$InboxSubjectToJson(InboxSubject instance) =>
    <String, dynamic>{
      'ahead': instance.ahead,
      'delayMinutes': instance.delayMinutes,
      'destination': instance.destination,
      'expectedAt': instance.expectedAt?.toIso8601String(),
      'number': instance.number,
      'startsAt': instance.startsAt?.toIso8601String(),
    };
