// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRequest _$OnlineRequestFromJson(
  Map<String, dynamic> json,
) => OnlineRequest(
  appointmentId: json['appointmentId'] as String,
  at: DateTime.parse(json['at'] as String),
  decideBy: DateTime.parse(json['decideBy'] as String),
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  from: json['from'] == null ? null : DateTime.parse(json['from'] as String),
  kind: $enumDecode(_$OnlineRequestKindEnumMap, json['kind']),
  noShows: (json['noShows'] as num?)?.toInt(),
  number: (json['number'] as num?)?.toInt(),
  person: OnlineRequestPerson.fromJson(json['person'] as Map<String, dynamic>),
  similar: json['similar'] == null
      ? null
      : SimilarChart.fromJson(json['similar'] as Map<String, dynamic>),
  source: $enumDecode(_$OnlineSourceEnumMap, json['source']),
  startsAt: DateTime.parse(json['startsAt'] as String),
  type: OnlineRequestType.fromJson(json['type'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$OnlineRequestToJson(OnlineRequest instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'at': instance.at.toIso8601String(),
      'decideBy': instance.decideBy.toIso8601String(),
      'doctor': instance.doctor,
      'from': instance.from?.toIso8601String(),
      'kind': instance.kind,
      'noShows': instance.noShows,
      'number': instance.number,
      'person': instance.person,
      'similar': instance.similar,
      'source': instance.source,
      'startsAt': instance.startsAt.toIso8601String(),
      'type': instance.type,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$OnlineRequestKindEnumMap = {
  OnlineRequestKind.valueNew: 'new',
  OnlineRequestKind.move: 'move',
};

const _$OnlineSourceEnumMap = {
  OnlineSource.web: 'web',
  OnlineSource.app: 'app',
};
