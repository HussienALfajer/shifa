// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'checked_in.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CheckedIn _$CheckedInFromJson(Map<String, dynamic> json) => CheckedIn(
  appointmentId: json['appointmentId'] as String,
  at: DateTime.parse(json['at'] as String),
  number: (json['number'] as num?)?.toInt(),
);

Map<String, dynamic> _$CheckedInToJson(CheckedIn instance) => <String, dynamic>{
  'appointmentId': instance.appointmentId,
  'at': instance.at.toIso8601String(),
  'number': instance.number,
};
