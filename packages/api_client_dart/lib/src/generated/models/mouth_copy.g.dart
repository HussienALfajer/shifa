// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_copy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthCopy _$MouthCopyFromJson(Map<String, dynamic> json) => MouthCopy(
  clinicName: json['clinicName'] as String,
  doctorName: json['doctorName'] as String,
  takenOn: json['takenOn'] as String,
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => MouthCopyTooth.fromJson(e as Map<String, dynamic>))
      .toList(),
  to: $enumDecode(_$MouthListenerEnumMap, json['to']),
  whole: (json['whole'] as List<dynamic>)
      .map((e) => MouthCopyWide.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$MouthCopyToJson(MouthCopy instance) => <String, dynamic>{
  'clinicName': instance.clinicName,
  'doctorName': instance.doctorName,
  'takenOn': instance.takenOn,
  'teeth': instance.teeth,
  'to': instance.to,
  'whole': instance.whole,
};

const _$MouthListenerEnumMap = {
  MouthListener.self: 'self',
  MouthListener.son: 'son',
  MouthListener.daughter: 'daughter',
};
