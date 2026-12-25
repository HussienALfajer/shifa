// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_home.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientHome _$PatientHomeFromJson(Map<String, dynamic> json) => PatientHome(
  consentNeeded: (json['consentNeeded'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  newPapers: (json['newPapers'] as List<dynamic>)
      .map((e) => HomeNewPapers.fromJson(e as Map<String, dynamic>))
      .toList(),
  total: (json['total'] as num).toInt(),
  turns: (json['turns'] as List<dynamic>)
      .map((e) => HomeTurn.fromJson(e as Map<String, dynamic>))
      .toList(),
  unavailable: (json['unavailable'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  unread: (json['unread'] as num).toInt(),
  upcoming: (json['upcoming'] as List<dynamic>)
      .map((e) => MyAppointment.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PatientHomeToJson(PatientHome instance) =>
    <String, dynamic>{
      'consentNeeded': instance.consentNeeded,
      'newPapers': instance.newPapers,
      'total': instance.total,
      'turns': instance.turns,
      'unavailable': instance.unavailable,
      'unread': instance.unread,
      'upcoming': instance.upcoming,
    };
