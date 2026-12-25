// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirm_booking_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConfirmBookingRequest _$ConfirmBookingRequestFromJson(
  Map<String, dynamic> json,
) => ConfirmBookingRequest(
  booker: json['booker'] as String?,
  holdId: json['holdId'] as String,
  id: json['id'] as String,
  privacyVersion: (json['privacyVersion'] as num).toInt(),
  person: json['person'] == null
      ? null
      : NewPerson.fromJson(json['person'] as Map<String, dynamic>),
  personId: json['personId'] as String?,
  shareHealth: json['shareHealth'] as bool?,
);

Map<String, dynamic> _$ConfirmBookingRequestToJson(
  ConfirmBookingRequest instance,
) => <String, dynamic>{
  'booker': instance.booker,
  'holdId': instance.holdId,
  'id': instance.id,
  'person': ?instance.person,
  'personId': ?instance.personId,
  'privacyVersion': instance.privacyVersion,
  'shareHealth': ?instance.shareHealth,
};
