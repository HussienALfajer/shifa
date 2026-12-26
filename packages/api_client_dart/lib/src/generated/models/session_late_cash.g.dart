// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_late_cash.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionLateCash _$SessionLateCashFromJson(Map<String, dynamic> json) =>
    SessionLateCash(
      given: Money.fromJson(json['given'] as Map<String, dynamic>),
      taken: Money.fromJson(json['taken'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SessionLateCashToJson(SessionLateCash instance) =>
    <String, dynamic>{'given': instance.given, 'taken': instance.taken};
