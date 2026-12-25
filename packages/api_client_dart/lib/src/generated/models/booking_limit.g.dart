// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_limit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingLimit _$BookingLimitFromJson(Map<String, dynamic> json) => BookingLimit(
  kind: $enumDecode(_$BookingLimitKindEnumMap, json['kind']),
  own: json['own'] == null
      ? null
      : BookingLimitOwn.fromJson(json['own'] as Map<String, dynamic>),
);

Map<String, dynamic> _$BookingLimitToJson(BookingLimit instance) =>
    <String, dynamic>{'kind': instance.kind, 'own': instance.own};

const _$BookingLimitKindEnumMap = {
  BookingLimitKind.sameDay: 'same_day',
  BookingLimitKind.clinic: 'clinic',
  BookingLimitKind.account: 'account',
};
