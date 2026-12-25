// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_online.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentOnline _$AppointmentOnlineFromJson(Map<String, dynamic> json) =>
    AppointmentOnline(
      bookedFor: $enumDecode(_$BookedForEnumMap, json['bookedFor']),
      bookerName: json['bookerName'] as String?,
      phoneVerified: json['phoneVerified'] as bool,
      shownFee: Fee.fromJson(json['shownFee'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AppointmentOnlineToJson(AppointmentOnline instance) =>
    <String, dynamic>{
      'bookedFor': instance.bookedFor,
      'bookerName': instance.bookerName,
      'phoneVerified': instance.phoneVerified,
      'shownFee': instance.shownFee,
    };

const _$BookedForEnumMap = {BookedFor.self: 'self', BookedFor.family: 'family'};
