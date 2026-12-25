// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_booking_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewBookingRequest _$ReviewBookingRequestFromJson(
  Map<String, dynamic> json,
) => ReviewBookingRequest(
  holdId: json['holdId'] as String,
  person: json['person'] == null
      ? null
      : NewPerson.fromJson(json['person'] as Map<String, dynamic>),
  personId: json['personId'] as String?,
);

Map<String, dynamic> _$ReviewBookingRequestToJson(
  ReviewBookingRequest instance,
) => <String, dynamic>{
  'holdId': instance.holdId,
  'person': ?instance.person,
  'personId': ?instance.personId,
};
