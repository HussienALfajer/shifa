// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'check_in_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CheckInResult _$CheckInResultFromJson(Map<String, dynamic> json) =>
    CheckInResult(
      arrived: (json['arrived'] as List<dynamic>)
          .map((e) => CheckedIn.fromJson(e as Map<String, dynamic>))
          .toList(),
      choose: (json['choose'] as List<dynamic>)
          .map((e) => MyAppointment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$CheckInResultToJson(CheckInResult instance) =>
    <String, dynamic>{'arrived': instance.arrived, 'choose': instance.choose};
